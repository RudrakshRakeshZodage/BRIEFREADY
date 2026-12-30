"""FastAPI application entrypoint for BriefReady."""

from contextlib import asynccontextmanager
import logging
from typing import List

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from app.analyzer import ScopingOrchestrator, utc_now_iso
from app.config import Settings, get_settings
from app.database import SQLiteRepository
from app.groq_client import (
    GroqAnalyzerClient,
    GroqConfigError,
    GroqRateLimitError,
    GroqServiceError,
)
from app.models import (
    AnalysisListItem,
    AnalysisResult,
    AnalyzeRequest,
    ClarificationQuestion,
    DeliverableItem,
    FollowUpRequest,
    HealthResponse,
    ProjectBrief,
    UpdateBriefRequest,
    CreateDeliverableRequest,
    UpdateDeliverableRequest,
    UpdateQuestionRequest,
    UpdateRequirementRequest,
    VerificationSummary,
    VerifiedRequirement,
)
from app.rate_limiter import SlidingWindowRateLimiter
from app.sanitizer import InputValidationError
from app.verifier import compute_verification_summary


logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("briefready")


class RequirementUpdateResponse(BaseModel):
    """Typed response returned when a requirement classification or review state changes."""

    requirement: VerifiedRequirement
    verification_summary: VerificationSummary


class DeleteResponse(BaseModel):
    """Typed response returned when a saved session is deleted."""

    deleted: bool
    id: str


def create_app(
    settings_override: Settings | None = None,
    groq_sdk_override: object | None = None,
) -> FastAPI:
    """Create and configure a FastAPI instance (supports clean dependency overrides for tests)."""
    settings = settings_override or get_settings()
    repository = SQLiteRepository(settings.resolved_db_path)
    groq_client = GroqAnalyzerClient(settings, sdk_client=groq_sdk_override)
    orchestrator = ScopingOrchestrator(settings, repository, groq_client)
    rate_limiter = SlidingWindowRateLimiter(max_requests=settings.rate_limit_rpm, window_seconds=60)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        repository.init_db()
        logger.info("BriefReady API initialized (env=%s)", settings.app_env)
        yield

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Evidence-Backed AI Project Scoping Assistant API",
        lifespan=lifespan,
    )

    app.state.settings = settings
    app.state.repository = repository
    app.state.orchestrator = orchestrator
    app.state.rate_limiter = rate_limiter

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_origin_regex=settings.cors_origin_regex or None,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Accept"],
    )

    @app.middleware("http")
    async def payload_size_guard(request: Request, call_next):
        if request.method in ("POST", "PATCH"):
            content_length = request.headers.get("content-length")
            if content_length:
                try:
                    if int(content_length) > 65536:
                        return JSONResponse(
                            status_code=413,
                            content={"detail": "Request payload exceeds the 64 KB safety limit."},
                        )
                except ValueError:
                    pass
        return await call_next(request)

    def get_repo(request: Request) -> SQLiteRepository:
        return request.app.state.repository

    def get_orchestrator(request: Request) -> ScopingOrchestrator:
        return request.app.state.orchestrator

    def enforce_rate_limit(request: Request) -> None:
        forwarded_for = request.headers.get("x-forwarded-for", "")
        client_ip = (
            forwarded_for.split(",")[0].strip()
            if forwarded_for
            else (request.client.host if request.client else "unknown")
        )
        allowed, retry_after = request.app.state.rate_limiter.check(client_ip)
        if not allowed:
            raise HTTPException(
                status_code=429,
                detail=f"Too many analysis requests. Please wait {retry_after} seconds and try again.",
                headers={"Retry-After": str(retry_after)},
            )

    @app.api_route("/", methods=["GET", "HEAD"], include_in_schema=False)
    def root_status() -> JSONResponse:
        return JSONResponse(
            content={
                "service": settings.app_name,
                "version": settings.app_version,
                "status": "ok",
                "health": "/api/health",
                "docs": "/docs",
            }
        )

    @app.api_route("/api/health", methods=["GET", "HEAD"], response_model=HealthResponse, tags=["System"])
    def health_check(
        request: Request,
        repo: SQLiteRepository = Depends(get_repo),
    ) -> HealthResponse:
        app_settings: Settings = request.app.state.settings
        db_ok, count = repo.health_check()
        return HealthResponse(
            status="ok" if db_ok else "degraded",
            service=app_settings.app_name,
            version=app_settings.app_version,
            groq_configured=bool(app_settings.groq_api_key.strip()),
            primary_model=app_settings.groq_primary_model,
            fallback_model=app_settings.groq_fallback_model,
            database_connected=db_ok,
            saved_analyses_count=count,
        )

    @app.post(
        "/api/analyze",
        response_model=AnalysisResult,
        tags=["Scoping Analysis"],
        dependencies=[Depends(enforce_rate_limit)],
    )
    def analyze_client_request(
        payload: AnalyzeRequest,
        orch: ScopingOrchestrator = Depends(get_orchestrator),
    ) -> AnalysisResult:
        try:
            result = orch.run_analysis(
                raw_text=payload.raw_text,
                save_to_history=payload.save_to_history,
                redact_pii=payload.redact_pii,
                bypass_cache=payload.bypass_cache,
            )
            logger.info(
                "Analysis completed: id=%s v=%s model=%s cached=%s latency_ms=%s chars=%s",
                result.id,
                result.version,
                result.meta.model_used,
                result.meta.cached,
                result.meta.latency_ms,
                result.meta.char_count,
            )
            return result
        except InputValidationError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
        except GroqConfigError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
        except GroqRateLimitError as exc:
            raise HTTPException(
                status_code=429,
                detail=exc.message,
                headers={"Retry-After": str(exc.retry_after)},
            ) from exc
        except GroqServiceError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    @app.post(
        "/api/analyses/{analysis_id}/follow-up",
        response_model=AnalysisResult,
        tags=["Scoping Analysis"],
        dependencies=[Depends(enforce_rate_limit)],
    )
    def analyze_followup_reply(
        analysis_id: str,
        payload: FollowUpRequest,
        orch: ScopingOrchestrator = Depends(get_orchestrator),
    ) -> AnalysisResult:
        try:
            result = orch.run_followup(
                analysis_id=analysis_id,
                reply_text=payload.reply_text,
                redact_pii=payload.redact_pii,
            )
            if result is None:
                raise HTTPException(status_code=404, detail="Scoping session not found.")
            logger.info(
                "Follow-up resolved: id=%s v=%s model=%s latency_ms=%s",
                result.id,
                result.version,
                result.meta.model_used,
                result.meta.latency_ms,
            )
            return result
        except InputValidationError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
        except GroqConfigError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
        except GroqRateLimitError as exc:
            raise HTTPException(
                status_code=429,
                detail=exc.message,
                headers={"Retry-After": str(exc.retry_after)},
            ) from exc
        except GroqServiceError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    @app.get("/api/analyses", response_model=List[AnalysisListItem], tags=["SQLite Workspace"])
    def list_saved_analyses(
        limit: int = Query(default=50, ge=1, le=200),
        repo: SQLiteRepository = Depends(get_repo),
    ) -> List[AnalysisListItem]:
        return repo.list_analyses(limit=limit)

    @app.get("/api/analyses/{analysis_id}", response_model=AnalysisResult, tags=["SQLite Workspace"])
    def get_saved_analysis(
        analysis_id: str,
        repo: SQLiteRepository = Depends(get_repo),
    ) -> AnalysisResult:
        result = repo.get_analysis(analysis_id)
        if result is None:
            raise HTTPException(status_code=404, detail="Scoping session not found.")
        return result

    @app.patch("/api/analyses/{analysis_id}/brief", response_model=ProjectBrief, tags=["SQLite Workspace"])
    def update_saved_brief(
        analysis_id: str,
        payload: UpdateBriefRequest,
        repo: SQLiteRepository = Depends(get_repo),
    ) -> ProjectBrief:
        updated = repo.update_brief(analysis_id, payload, updated_at=utc_now_iso())
        if updated is None:
            raise HTTPException(status_code=404, detail="Scoping session not found.")
        return updated

    @app.post(
        "/api/analyses/{analysis_id}/deliverables",
        response_model=DeliverableItem,
        tags=["SQLite Workspace"],
    )
    def create_saved_deliverable(
        analysis_id: str,
        payload: CreateDeliverableRequest,
        repo: SQLiteRepository = Depends(get_repo),
    ) -> DeliverableItem:
        import uuid
        created = repo.create_deliverable(
            analysis_id,
            deliverable_id=f"del_{uuid.uuid4().hex[:10]}",
            title=payload.title,
            notes=payload.notes,
            updated_at=utc_now_iso(),
        )
        if created is None:
            raise HTTPException(status_code=404, detail="Scoping session not found.")
        return created

    @app.patch(
        "/api/analyses/{analysis_id}/deliverables/{deliverable_id}",
        response_model=DeliverableItem,
        tags=["SQLite Workspace"],
    )
    def update_saved_deliverable(
        analysis_id: str,
        deliverable_id: str,
        payload: UpdateDeliverableRequest,
        repo: SQLiteRepository = Depends(get_repo),
    ) -> DeliverableItem:
        updated = repo.update_deliverable(
            analysis_id,
            deliverable_id,
            title=payload.title,
            completed=payload.completed,
            notes=payload.notes,
            updated_at=utc_now_iso(),
        )
        if updated is None:
            raise HTTPException(status_code=404, detail="Deliverable or scoping session not found.")
        return updated

    @app.delete(
        "/api/analyses/{analysis_id}/deliverables/{deliverable_id}",
        response_model=DeleteResponse,
        tags=["SQLite Workspace"],
    )
    def delete_saved_deliverable(
        analysis_id: str,
        deliverable_id: str,
        repo: SQLiteRepository = Depends(get_repo),
    ) -> DeleteResponse:
        deleted = repo.delete_deliverable(
            analysis_id,
            deliverable_id,
            updated_at=utc_now_iso(),
        )
        if not deleted:
            raise HTTPException(status_code=404, detail="Deliverable or scoping session not found.")
        return DeleteResponse(deleted=True, id=deliverable_id)

    @app.patch(
        "/api/analyses/{analysis_id}/requirements/{requirement_id}",
        response_model=RequirementUpdateResponse,
        tags=["SQLite Workspace"],
    )
    def update_saved_requirement(
        analysis_id: str,
        requirement_id: str,
        payload: UpdateRequirementRequest,
        repo: SQLiteRepository = Depends(get_repo),
    ) -> RequirementUpdateResponse:
        updated = repo.update_requirement(
            analysis_id,
            requirement_id,
            classification=payload.classification,
            human_reviewed=payload.human_reviewed,
            review_note=payload.review_note,
            updated_at=utc_now_iso(),
            summary_recalculator=compute_verification_summary,
        )
        if updated is None:
            raise HTTPException(status_code=404, detail="Requirement or scoping session not found.")
        req_obj, summary_obj = updated
        return RequirementUpdateResponse(
            requirement=req_obj,
            verification_summary=summary_obj,
        )

    @app.patch(
        "/api/analyses/{analysis_id}/questions/{question_id}",
        response_model=ClarificationQuestion,
        tags=["SQLite Workspace"],
    )
    def update_saved_question(
        analysis_id: str,
        question_id: str,
        payload: UpdateQuestionRequest,
        repo: SQLiteRepository = Depends(get_repo),
    ) -> ClarificationQuestion:
        updated = repo.update_question(
            analysis_id,
            question_id,
            resolved=payload.resolved,
            updated_at=utc_now_iso(),
        )
        if updated is None:
            raise HTTPException(status_code=404, detail="Question or scoping session not found.")
        return updated

    @app.delete("/api/analyses/{analysis_id}", response_model=DeleteResponse, tags=["SQLite Workspace"])
    def delete_saved_analysis(
        analysis_id: str,
        repo: SQLiteRepository = Depends(get_repo),
    ) -> DeleteResponse:
        deleted = repo.delete_analysis(analysis_id)
        if not deleted:
            raise HTTPException(status_code=404, detail="Scoping session not found.")
        return DeleteResponse(deleted=True, id=analysis_id)

    return app


app = create_app()
