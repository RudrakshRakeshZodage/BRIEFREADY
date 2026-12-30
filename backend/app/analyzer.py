"""End-to-end scoping orchestrator with SQLite hash caching, PII redaction, and follow-up merging."""

from datetime import datetime, timezone
import time
from typing import Optional
import uuid

from app.config import Settings
from app.database import SQLiteRepository, compute_text_hash
from app.groq_client import GroqAnalyzerClient
from app.models import (
    AnalysisMeta,
    AnalysisResult,
    PIIRedactionSummary,
    RevisionSnapshot,
)
from app.sanitizer import redact_pii_for_ai, sanitize_client_request
from app.verifier import (
    merge_followup_resolution,
    restore_payload_pii,
    verify_and_build_outputs,
)


def utc_now_iso() -> str:
    """Return an ISO-8601 UTC timestamp string."""
    return datetime.now(timezone.utc).isoformat()


class ScopingOrchestrator:
    """Coordinates initial analysis, hash caching, PII redaction, and client follow-ups."""

    def __init__(
        self,
        settings: Settings,
        repository: SQLiteRepository,
        groq_client: GroqAnalyzerClient,
    ) -> None:
        self.settings = settings
        self.repository = repository
        self.groq_client = groq_client

    def run_analysis(
        self,
        raw_text: str,
        *,
        user_id: str,
        save_to_history: bool = True,
        redact_pii: bool = True,
        bypass_cache: bool = False,
    ) -> AnalysisResult:
        """Validate/sanitize text, check user-scoped SQLite cache, redact PII if enabled, query Groq, verify, and persist."""
        started = time.perf_counter()
        cleaned_text, pii_hints = sanitize_client_request(
            raw_text,
            min_chars=self.settings.min_input_chars,
            max_chars=self.settings.max_input_chars,
        )
        text_hash = compute_text_hash(cleaned_text)

        if not bypass_cache:
            cached = self.repository.find_cached_analysis_by_hash(text_hash, user_id=user_id)
            if cached is not None:
                elapsed_ms = max(1, int((time.perf_counter() - started) * 1000))
                cached.meta.cached = True
                cached.meta.latency_ms = elapsed_ms
                return cached

        text_for_ai = cleaned_text
        restore_map = {}
        redaction_summary = PIIRedactionSummary(redacted_before_ai=False, items_masked=0, masked_types=[])
        if redact_pii:
            text_for_ai, restore_map, redaction_summary = redact_pii_for_ai(cleaned_text)

        ai_exec = self.groq_client.analyze_request(text_for_ai)
        if restore_map:
            restore_payload_pii(ai_exec.payload, restore_map)

        analysis_id = str(uuid.uuid4())
        now = utc_now_iso()

        (
            title,
            requirements,
            summary,
            risk_alerts,
            brief,
            deliverables,
            questions,
        ) = verify_and_build_outputs(analysis_id, cleaned_text, ai_exec.payload)

        excerpt = cleaned_text[:110].replace("\n", " ").strip()
        if len(cleaned_text) > 110:
            excerpt += "..."

        revisions = [
            RevisionSnapshot(
                version=1,
                created_at=now,
                source_type="initial",
                source_excerpt=excerpt,
                coverage_pct=summary.scoping_coverage_pct,
                confirmed_count=summary.confirmed_count,
                unclear_count=summary.unclear_count,
                missing_count=summary.missing_count,
                summary_delta=(
                    f"Initial intake: {summary.confirmed_count} confirmed, "
                    f"{summary.unclear_count} unclear, {summary.missing_count} missing."
                ),
            )
        ]

        result = AnalysisResult(
            id=analysis_id,
            version=1,
            title=title,
            raw_text=cleaned_text,
            created_at=now,
            updated_at=now,
            requirements=requirements,
            verification_summary=summary,
            risk_alerts=risk_alerts,
            brief=brief,
            deliverables=deliverables,
            clarification_questions=questions,
            revisions=revisions,
            meta=AnalysisMeta(
                model_used=ai_exec.model_used,
                fallback_used=ai_exec.fallback_used,
                latency_ms=ai_exec.latency_ms,
                char_count=len(cleaned_text),
                saved_to_db=save_to_history,
                cached=False,
                pii_hints=pii_hints,
                pii_redaction=redaction_summary,
            ),
        )

        if save_to_history:
            self.repository.save_analysis(result, raw_text_hash=text_hash, user_id=user_id)

        return result

    def run_followup(
        self,
        analysis_id: str,
        reply_text: str,
        *,
        user_id: str,
        redact_pii: bool = True,
    ) -> Optional[AnalysisResult]:
        """Process a follow-up client reply against an existing user-owned SQLite scoping session."""
        existing = self.repository.get_analysis(analysis_id, user_id=user_id)
        if existing is None:
            return None

        cleaned_reply, reply_pii_hints = sanitize_client_request(
            reply_text,
            min_chars=self.settings.min_input_chars,
            max_chars=min(self.settings.max_input_chars, max(500, self.settings.max_input_chars - len(existing.raw_text))),
        )

        reply_for_ai = cleaned_reply
        restore_map = {}
        redaction_summary = existing.meta.pii_redaction
        if redact_pii:
            reply_for_ai, restore_map, new_redaction = redact_pii_for_ai(cleaned_reply)
            combined_types = list(dict.fromkeys(redaction_summary.masked_types + new_redaction.masked_types))
            redaction_summary = PIIRedactionSummary(
                redacted_before_ai=True,
                items_masked=redaction_summary.items_masked + new_redaction.items_masked,
                masked_types=combined_types,
            )

        ai_reply = self.groq_client.analyze_followup_reply(
            existing.brief,
            existing.clarification_questions,
            reply_for_ai,
        )

        next_version = existing.version + 1
        now = utc_now_iso()

        (
            combined_text,
            merged_reqs,
            new_summary,
            new_risks,
            updated_brief,
            merged_deliverables,
            merged_questions,
            new_revisions,
        ) = merge_followup_resolution(
            existing_raw_text=existing.raw_text,
            existing_reqs=existing.requirements,
            existing_brief=existing.brief,
            existing_deliverables=existing.deliverables,
            existing_questions=existing.clarification_questions,
            existing_revisions=existing.revisions,
            analysis_id=existing.id,
            next_version=next_version,
            reply_text=cleaned_reply,
            ai_reply=ai_reply.payload,
            restore_map=restore_map,
            now_iso=now,
        )

        merged_hints = list(dict.fromkeys(existing.meta.pii_hints + reply_pii_hints))

        updated_result = AnalysisResult(
            id=existing.id,
            version=next_version,
            title=existing.title,
            raw_text=combined_text,
            created_at=existing.created_at,
            updated_at=now,
            requirements=merged_reqs,
            verification_summary=new_summary,
            risk_alerts=new_risks,
            brief=updated_brief,
            deliverables=merged_deliverables,
            clarification_questions=merged_questions,
            revisions=new_revisions,
            meta=AnalysisMeta(
                model_used=ai_reply.model_used,
                fallback_used=ai_reply.fallback_used,
                latency_ms=ai_reply.latency_ms,
                char_count=len(combined_text),
                saved_to_db=True,
                cached=False,
                pii_hints=merged_hints,
                pii_redaction=redaction_summary,
            ),
        )

        self.repository.save_followup_update(updated_result, user_id=user_id)
        return updated_result
