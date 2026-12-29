"""Groq API client with strict JSON structured outputs, timeouts, 429 handling, and model fallback."""

from dataclasses import dataclass
import json
import re
import time
from typing import Any, Dict, Optional

from groq import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    AuthenticationError,
    BadRequestError,
    Groq,
    RateLimitError,
)
from pydantic import ValidationError

from app.config import Settings
from app.models import AIAnalysisPayload


SYSTEM_PROMPT = """You are BriefReady, an Evidence-Backed Project Scoping Extractor for freelancers and small dev teams.
Analyze the client's raw request strictly without inventing requirements, deadlines, budgets, tech stacks, or criteria.

Classification rules:
1. CONFIRMED: Explicitly and concretely stated in the client request. MUST include an exact verbatim substring copied character-for-character from the client request in `evidence_quote`. Never splice or combine non-adjacent words (if two items share a clause like "menu and contact page", quote the exact phrase "menu and contact page" or exact single word "menu" / "contact page").
2. UNCLEAR: Mentioned in the client request, but vague, subjective, ambiguous, or contradictory (e.g., "modern", "ASAP", "clean", "around 2 weeks", "simple", "etc.", conflicting statements). MUST include the exact verbatim substring in `evidence_quote`.
3. MISSING: Important scoping information not provided in the request (check: exact page/module count, exact deadline/dates, budget/pricing model, content & copy ownership, technical/hosting constraints, acceptance criteria / Definition of Done). Set `evidence_quote` to "" and leave `uncertainty_reason` explaining the gap.

Output rules:
- Produce 6 to 18 distinct, non-redundant requirements covering what IS stated AND key missing scoping gaps.
- Never copy vague items ("modern design", "ASAP launch") as CONFIRMED; classify them as UNCLEAR.
- In `brief`, use ONLY CONFIRMED facts. For `timeline` and `budget`, write "To be confirmed" unless an explicit confirmed value exists. For list fields (`confirmed_scope`, `features`, `deliverables`, `responsibilities`, `technical_constraints`, `acceptance_criteria`), return ["To be confirmed"] whenever no confirmed items exist in that category.
- In `deliverables`, include every concrete confirmed deliverable, page, or module explicitly requested in the text (each backed by its exact verbatim `evidence_quote`). Never convert UNCLEAR or MISSING items into deliverables.
- In `clarification_questions`, generate actionable questions ordered by risk (CRITICAL, HIGH, MEDIUM) directly tied to the UNCLEAR and MISSING items."""


def _inline_and_strictify_schema(schema: Dict[str, Any]) -> Dict[str, Any]:
    """
    Resolve Pydantic $defs/$ref inline and enforce Groq strict json_schema rules:
    every object has additionalProperties=False and all properties listed in required.
    Preserves property keys (such as 'title') inside 'properties' dictionaries.
    """
    defs = schema.get("$defs", {})

    def _walk(node: Any) -> Any:
        if isinstance(node, list):
            return [_walk(item) for item in node]
        if not isinstance(node, dict):
            return node

        if "$ref" in node:
            ref_name = node["$ref"].split("/")[-1]
            return _walk(defs[ref_name])

        out: Dict[str, Any] = {}
        for k, v in node.items():
            if k in ("$defs", "title", "default", "description"):
                continue
            if k == "properties" and isinstance(v, dict):
                out["properties"] = {
                    prop_name: _walk(prop_schema)
                    for prop_name, prop_schema in v.items()
                }
            else:
                out[k] = _walk(v)

        if out.get("type") == "object" and "properties" in out:
            out["additionalProperties"] = False
            out["required"] = list(out["properties"].keys())

        return out

    return _walk(schema)


GROQ_ANALYSIS_JSON_SCHEMA = _inline_and_strictify_schema(
    AIAnalysisPayload.model_json_schema()
)


class GroqServiceError(Exception):
    """Base user-safe upstream AI service error."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


class GroqConfigError(GroqServiceError):
    """Raised when GROQ_API_KEY is missing or rejected."""

    def __init__(self, message: str = "Groq API key is not configured on the server.") -> None:
        super().__init__(message, status_code=503)


class GroqRateLimitError(GroqServiceError):
    """Raised when Groq rate limits are reached."""

    def __init__(self, message: str, retry_after: int = 15) -> None:
        super().__init__(message, status_code=429)
        self.retry_after = retry_after


@dataclass
class GroqExecutionResult:
    """Validated AI payload plus execution telemetry."""

    payload: AIAnalysisPayload
    model_used: str
    fallback_used: bool
    latency_ms: int


class GroqAnalyzerClient:
    """Client calling Groq Chat Completions with strict json_schema and graceful fallback."""

    def __init__(self, settings: Settings, sdk_client: Optional[Any] = None) -> None:
        self.settings = settings
        self._sdk_client = sdk_client

    def _get_client(self) -> Any:
        if self._sdk_client is not None:
            return self._sdk_client
        if not self.settings.groq_api_key.strip():
            raise GroqConfigError()
        return Groq(
            api_key=self.settings.groq_api_key.strip(),
            timeout=self.settings.groq_timeout_seconds,
            max_retries=1,
        )

    def analyze_request(self, sanitized_text: str) -> GroqExecutionResult:
        """
        Call primary GPT-OSS model and fall back to secondary GPT-OSS model only if
        primary fails transiently, hits per-model rate limit, or returns malformed JSON.
        """
        client = self._get_client()
        models_to_try = [self.settings.groq_primary_model]
        if (
            self.settings.groq_fallback_model
            and self.settings.groq_fallback_model != self.settings.groq_primary_model
        ):
            models_to_try.append(self.settings.groq_fallback_model)

        last_error: Optional[GroqServiceError] = None
        started = time.perf_counter()

        for idx, model_name in enumerate(models_to_try):
            fallback_used = idx > 0
            try:
                raw_content = self._call_model(client, model_name, sanitized_text)
                payload = self._parse_payload(raw_content)
                elapsed_ms = int((time.perf_counter() - started) * 1000)
                return GroqExecutionResult(
                    payload=payload,
                    model_used=model_name,
                    fallback_used=fallback_used,
                    latency_ms=elapsed_ms,
                )
            except GroqConfigError:
                raise
            except GroqRateLimitError as exc:
                last_error = exc
                continue
            except GroqServiceError as exc:
                last_error = exc
                continue

        if last_error is not None:
            raise last_error
        raise GroqServiceError("AI analysis failed unexpectedly.", status_code=502)

    def _call_model(self, client: Any, model_name: str, sanitized_text: str) -> str:
        """
        Execute Groq chat completion with strict JSON schema, retrying stochastic
        json_validate_failed errors and falling back to json_object mode if needed.
        """
        base_messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {
                "role": "user",
                "content": (
                    "Analyze the following raw client request and return JSON matching the schema.\n\n"
                    "--- CLIENT REQUEST START ---\n"
                    f"{sanitized_text}\n"
                    "--- CLIENT REQUEST END ---"
                ),
            },
        ]

        attempts = [
            {
                "response_format": {
                    "type": "json_schema",
                    "json_schema": {
                        "name": "briefready_scoping_analysis",
                        "strict": True,
                        "schema": GROQ_ANALYSIS_JSON_SCHEMA,
                    },
                },
                "extra_prompt": None,
            },
            {
                "response_format": {
                    "type": "json_schema",
                    "json_schema": {
                        "name": "briefready_scoping_analysis",
                        "strict": False,
                        "schema": GROQ_ANALYSIS_JSON_SCHEMA,
                    },
                },
                "extra_prompt": None,
            },
            {
                "response_format": {"type": "json_object"},
                "extra_prompt": (
                    "Return valid JSON ONLY with keys: project_title (string), "
                    "requirements (array of {title, category, classification, evidence_quote, rationale, uncertainty_reason}), "
                    "brief ({project_overview, confirmed_scope, features, deliverables, timeline, budget, responsibilities, technical_constraints, acceptance_criteria}), "
                    "deliverables (array of {title, evidence_quote}), "
                    "clarification_questions (array of {priority, question, linked_gap, why_it_matters})."
                ),
            },
        ]

        for attempt in attempts:
            messages = list(base_messages)
            if attempt["extra_prompt"]:
                messages[0] = {
                    "role": "system",
                    "content": f"{SYSTEM_PROMPT}\n\n{attempt['extra_prompt']}",
                }
            try:
                completion = client.chat.completions.create(
                    model=model_name,
                    temperature=0.1,
                    max_completion_tokens=3200,
                    reasoning_effort="low",
                    include_reasoning=False,
                    messages=messages,
                    response_format=attempt["response_format"],
                )
                content = completion.choices[0].message.content
                if not content:
                    raise GroqServiceError(
                        f"Model {model_name} returned an empty response.",
                        status_code=502,
                    )
                return content
            except BadRequestError as exc:
                err_str = str(exc)
                if "json_validate_failed" in err_str:
                    continue
                raise GroqServiceError(
                    f"Upstream AI provider rejected the request schema ({model_name}).",
                    status_code=502,
                ) from exc
            except AuthenticationError as exc:
                raise GroqConfigError(
                    "Groq authentication failed. Please verify GROQ_API_KEY."
                ) from exc
            except RateLimitError as exc:
                retry_after = self._extract_retry_after(exc)
                raise GroqRateLimitError(
                    f"Groq rate limit reached for {model_name}. Please retry in ~{retry_after}s.",
                    retry_after=retry_after,
                ) from exc
            except APITimeoutError as exc:
                raise GroqServiceError(
                    f"AI request timed out while waiting for {model_name}. Please try again.",
                    status_code=504,
                ) from exc
            except APIConnectionError as exc:
                raise GroqServiceError(
                    "Unable to reach Groq API. Check network connectivity and try again.",
                    status_code=502,
                ) from exc
            except APIStatusError as exc:
                if getattr(exc, "status_code", None) == 429:
                    retry_after = self._extract_retry_after(exc)
                    raise GroqRateLimitError(
                        f"Groq rate limit reached. Please retry in ~{retry_after}s.",
                        retry_after=retry_after,
                    ) from exc
                raise GroqServiceError(
                    f"Upstream AI provider returned status {getattr(exc, 'status_code', 502)}.",
                    status_code=502,
                ) from exc

        raise GroqServiceError(f"Model {model_name} failed schema generation.", status_code=502)

    @staticmethod
    def _extract_retry_after(exc: Exception) -> int:
        response = getattr(exc, "response", None)
        headers = getattr(response, "headers", None) if response is not None else None
        if headers:
            raw_val = headers.get("retry-after") or headers.get("Retry-After")
            if raw_val:
                try:
                    return max(1, int(float(raw_val)))
                except (TypeError, ValueError):
                    pass
        return 15

    @staticmethod
    def _parse_payload(raw_content: str) -> AIAnalysisPayload:
        cleaned = raw_content.strip()
        if cleaned.startswith("```"):
            cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
            cleaned = re.sub(r"\s*```$", "", cleaned)

        try:
            return AIAnalysisPayload.model_validate_json(cleaned)
        except ValidationError:
            # Fallback: extract outermost JSON object if stray text surrounded it
            start = cleaned.find("{")
            end = cleaned.rfind("}")
            if start != -1 and end > start:
                try:
                    data = json.loads(cleaned[start : end + 1])
                    return AIAnalysisPayload.model_validate(data)
                except (json.JSONDecodeError, ValidationError) as inner_exc:
                    raise GroqServiceError(
                        "AI output did not conform to the required scoping schema.",
                        status_code=502,
                    ) from inner_exc
            raise GroqServiceError(
                "AI output could not be parsed as valid JSON.",
                status_code=502,
            )
