"""End-to-end scoping analysis orchestrator combining sanitization, Groq, verification, and SQLite."""

from datetime import datetime, timezone
import uuid

from app.config import Settings
from app.database import SQLiteRepository
from app.groq_client import GroqAnalyzerClient
from app.models import AnalysisMeta, AnalysisResult
from app.sanitizer import sanitize_client_request
from app.verifier import verify_and_build_outputs


def utc_now_iso() -> str:
    """Return an ISO-8601 UTC timestamp string."""
    return datetime.now(timezone.utc).isoformat()


class ScopingOrchestrator:
    """Coordinates the BriefReady analysis pipeline."""

    def __init__(
        self,
        settings: Settings,
        repository: SQLiteRepository,
        groq_client: GroqAnalyzerClient,
    ) -> None:
        self.settings = settings
        self.repository = repository
        self.groq_client = groq_client

    def run_analysis(self, raw_text: str, save_to_history: bool = True) -> AnalysisResult:
        """Validate/sanitize text, query Groq, verify quotes, enforce brief rules, and optionally save to SQLite."""
        cleaned_text, pii_hints = sanitize_client_request(
            raw_text,
            min_chars=self.settings.min_input_chars,
            max_chars=self.settings.max_input_chars,
        )

        ai_exec = self.groq_client.analyze_request(cleaned_text)
        analysis_id = str(uuid.uuid4())
        now = utc_now_iso()

        (
            title,
            requirements,
            summary,
            brief,
            deliverables,
            questions,
        ) = verify_and_build_outputs(analysis_id, cleaned_text, ai_exec.payload)

        result = AnalysisResult(
            id=analysis_id,
            title=title,
            raw_text=cleaned_text,
            created_at=now,
            updated_at=now,
            requirements=requirements,
            verification_summary=summary,
            brief=brief,
            deliverables=deliverables,
            clarification_questions=questions,
            meta=AnalysisMeta(
                model_used=ai_exec.model_used,
                fallback_used=ai_exec.fallback_used,
                latency_ms=ai_exec.latency_ms,
                char_count=len(cleaned_text),
                saved_to_db=save_to_history,
                pii_hints=pii_hints,
            ),
        )

        if save_to_history:
            self.repository.save_analysis(result)

        return result
