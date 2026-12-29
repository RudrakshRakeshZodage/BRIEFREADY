"""Groq API client with strict JSON structured outputs, timeouts, 429 handling, and follow-up resolution."""

from dataclasses import dataclass
import json
import re
import time
from typing import Any, Dict, List, Optional, Type, TypeVar

from groq import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    AuthenticationError,
    BadRequestError,
    Groq,
    RateLimitError,
)
from pydantic import BaseModel, ValidationError

from app.config import Settings
from app.models import (
    AIAnalysisPayload,
    AIReplyResolutionPayload,
    ClarificationQuestion,
    ProjectBrief,
)


TModel = TypeVar("TModel", bound=BaseModel)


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
- In `clarification_questions`, generate actionable questions ordered by risk (CRITICAL, HIGH, MEDIUM) directly tied to the UNCLEAR and MISSING items.
- In `risk_alerts`, flag any genuine contradictions or unrealistic budget/timeline/scope mismatches backed by exact `evidence_quotes` (return [] if none)."""

FOLLOWUP_SYSTEM_PROMPT = """You are BriefReady Follow-Up Resolver.
Given an existing Project Brief, open client questions, and a new client reply message, extract ONLY the newly clarified facts from the client reply.

Rules:
- Every CONFIRMED or UNCLEAR item in `new_requirements` and every item in `new_deliverables` MUST cite an exact verbatim substring copied character-for-character from the NEW client reply in `evidence_quote`.
- Populate `updated_timeline` or `updated_budget` ONLY if the reply gives a concrete date/duration or concrete monetary figure; otherwise return "To be confirmed".
- Only populate `added_responsibilities`, `added_technical_constraints`, `added_acceptance_criteria` if explicitly confirmed in the reply (otherwise []).
- In `resolved_question_keywords`, return short lowercase keywords (e.g., ["deadline", "budget", "content"]) identifying which open questions this reply clearly answered.
- In `remaining_questions`, list only genuinely new follow-up questions raised by ambiguity in the reply (return [] if none)."""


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
GROQ_FOLLOWUP_JSON_SCHEMA = _inline_and_strictify_schema(
    AIReplyResolutionPayload.model_json_schema()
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


@dataclass
class GroqFollowUpExecutionResult:
    """Validated AI follow-up payload plus execution telemetry."""

    payload: AIReplyResolutionPayload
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
        """Analyze an initial client request using primary + fallback GPT-OSS models."""
        user_msg = (
            "Analyze the following raw client request and return JSON matching the schema.\n\n"
            "--- CLIENT REQUEST START ---\n"
            f"{sanitized_text}\n"
            "--- CLIENT REQUEST END ---"
        )
        json_hint = (
            "Return valid JSON ONLY with keys: project_title (string), "
            "requirements (array of {title, category, classification, evidence_quote, rationale, uncertainty_reason}), "
            "brief ({project_overview, confirmed_scope, features, deliverables, timeline, budget, responsibilities, technical_constraints, acceptance_criteria}), "
            "deliverables (array of {title, evidence_quote}), "
            "clarification_questions (array of {priority, question, linked_gap, why_it_matters}), "
            "risk_alerts (array of {severity, category, title, description, evidence_quotes, recommendation})."
        )
        payload, model_used, fallback_used, latency_ms = self._execute_structured_call(
            system_prompt=SYSTEM_PROMPT,
            user_prompt=user_msg,
            schema_name="briefready_scoping_analysis",
            json_schema=GROQ_ANALYSIS_JSON_SCHEMA,
            json_fallback_hint=json_hint,
            model_cls=AIAnalysisPayload,
        )
        return GroqExecutionResult(
            payload=payload,
            model_used=model_used,
            fallback_used=fallback_used,
            latency_ms=latency_ms,
        )

    def analyze_followup_reply(
        self,
        existing_brief: ProjectBrief,
        open_questions: List[ClarificationQuestion],
        reply_text: str,
    ) -> GroqFollowUpExecutionResult:
        """Extract newly confirmed scope and resolved gaps from a follow-up client reply."""
        q_lines = "\n".join(
            f"- [{q.priority}] {q.question} (Gap: {q.linked_gap})"
            for q in open_questions
            if not q.resolved
        ) or "- None"
        user_msg = (
            f"Existing Brief Summary:\n"
            f"- Overview: {existing_brief.project_overview}\n"
            f"- Timeline: {existing_brief.timeline}\n"
            f"- Budget: {existing_brief.budget}\n\n"
            f"Open Clarification Questions:\n{q_lines}\n\n"
            "--- CLIENT FOLLOW-UP REPLY START ---\n"
            f"{reply_text}\n"
            "--- CLIENT FOLLOW-UP REPLY END ---"
        )
        json_hint = (
            "Return valid JSON ONLY with keys: summary_note, new_requirements, updated_timeline, "
            "updated_budget, added_responsibilities, added_technical_constraints, "
            "added_acceptance_criteria, new_deliverables, resolved_question_keywords, remaining_questions."
        )
        payload, model_used, fallback_used, latency_ms = self._execute_structured_call(
            system_prompt=FOLLOWUP_SYSTEM_PROMPT,
            user_prompt=user_msg,
            schema_name="briefready_followup_resolution",
            json_schema=GROQ_FOLLOWUP_JSON_SCHEMA,
            json_fallback_hint=json_hint,
            model_cls=AIReplyResolutionPayload,
        )
        return GroqFollowUpExecutionResult(
            payload=payload,
            model_used=model_used,
            fallback_used=fallback_used,
            latency_ms=latency_ms,
        )

    def _execute_structured_call(
        self,
        *,
        system_prompt: str,
        user_prompt: str,
        schema_name: str,
        json_schema: Dict[str, Any],
        json_fallback_hint: str,
        model_cls: Type[TModel],
    ) -> tuple[TModel, str, bool, int]:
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
                raw_content = self._call_model(
                    client,
                    model_name,
                    system_prompt,
                    user_prompt,
                    schema_name,
                    json_schema,
                    json_fallback_hint,
                )
                payload = self._parse_payload(raw_content, model_cls)
                elapsed_ms = int((time.perf_counter() - started) * 1000)
                return payload, model_name, fallback_used, elapsed_ms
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

    def _call_model(
        self,
        client: Any,
        model_name: str,
        system_prompt: str,
        user_prompt: str,
        schema_name: str,
        json_schema: Dict[str, Any],
        json_fallback_hint: str,
    ) -> str:
        """
        Execute Groq chat completion with strict JSON schema, retrying stochastic
        json_validate_failed errors and falling back to json_object mode if needed.
        """
        attempts = [
            {
                "response_format": {
                    "type": "json_schema",
                    "json_schema": {
                        "name": schema_name,
                        "strict": True,
                        "schema": json_schema,
                    },
                },
                "extra_prompt": None,
            },
            {
                "response_format": {
                    "type": "json_schema",
                    "json_schema": {
                        "name": schema_name,
                        "strict": False,
                        "schema": json_schema,
                    },
                },
                "extra_prompt": None,
            },
            {
                "response_format": {"type": "json_object"},
                "extra_prompt": json_fallback_hint,
            },
        ]

        for attempt in attempts:
            sys_msg = (
                f"{system_prompt}\n\n{attempt['extra_prompt']}"
                if attempt["extra_prompt"]
                else system_prompt
            )
            messages = [
                {"role": "system", "content": sys_msg},
                {"role": "user", "content": user_prompt},
            ]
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
                if "json_validate_failed" in str(exc):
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
    def _parse_payload(raw_content: str, model_cls: Type[TModel]) -> TModel:
        cleaned = raw_content.strip()
        if cleaned.startswith("```"):
            cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
            cleaned = re.sub(r"\s*```$", "", cleaned)

        try:
            return model_cls.model_validate_json(cleaned)
        except ValidationError:
            start = cleaned.find("{")
            end = cleaned.rfind("}")
            if start != -1 and end > start:
                try:
                    data = json.loads(cleaned[start : end + 1])
                    # Back-fill optional risk_alerts if omitted in json_object fallback mode
                    if model_cls is AIAnalysisPayload and "risk_alerts" not in data:
                        data["risk_alerts"] = []
                    return model_cls.model_validate(data)
                except (json.JSONDecodeError, ValidationError) as inner_exc:
                    raise GroqServiceError(
                        "AI output did not conform to the required scoping schema.",
                        status_code=502,
                    ) from inner_exc
            raise GroqServiceError(
                "AI output could not be parsed as valid JSON.",
                status_code=502,
            )
