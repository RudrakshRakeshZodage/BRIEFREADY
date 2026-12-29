"""Pydantic v2 schemas for API requests, AI structured outputs, verification, and SQLite records."""

from typing import List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


Classification = Literal["CONFIRMED", "UNCLEAR", "MISSING"]
RequirementCategory = Literal[
    "project_description",
    "feature",
    "deliverable",
    "page_or_module",
    "timeline",
    "budget",
    "responsibility",
    "technical_constraint",
    "acceptance_criteria",
    "other",
]
QuestionPriority = Literal["CRITICAL", "HIGH", "MEDIUM"]
MatchType = Literal["exact", "normalized", "not_found", "not_applicable"]
VerificationStatus = Literal[
    "VERIFIED",
    "UNVERIFIED_QUOTE",
    "NO_QUOTE",
    "QUESTIONABLE_INTERPRETATION",
    "POSSIBLE_OVERREACH",
    "HUMAN_REVIEWED",
    "NOT_APPLICABLE",
]


class TextSpan(BaseModel):
    """Character range [start, end) inside the sanitized client request."""

    start: int = Field(ge=0)
    end: int = Field(ge=0)


# --- AI Strict Structured Output Schemas (Sent to Groq json_schema strict mode) ---


class AIExtractedRequirement(BaseModel):
    """Single requirement item returned by Groq structured extraction."""

    model_config = ConfigDict(extra="forbid")

    title: str
    category: RequirementCategory
    classification: Classification
    evidence_quote: str
    rationale: str
    uncertainty_reason: str


class AIProjectBrief(BaseModel):
    """Draft project brief returned by Groq prior to deterministic verification."""

    model_config = ConfigDict(extra="forbid")

    project_overview: str
    confirmed_scope: List[str]
    features: List[str]
    deliverables: List[str]
    timeline: str
    budget: str
    responsibilities: List[str]
    technical_constraints: List[str]
    acceptance_criteria: List[str]


class AIDeliverableItem(BaseModel):
    """Confirmed deliverable extracted by Groq."""

    model_config = ConfigDict(extra="forbid")

    title: str
    evidence_quote: str


class AIClarificationQuestion(BaseModel):
    """Prioritised clarification question returned by Groq."""

    model_config = ConfigDict(extra="forbid")

    priority: QuestionPriority
    question: str
    linked_gap: str
    why_it_matters: str


class AIAnalysisPayload(BaseModel):
    """Top-level structured output payload enforced via Groq strict JSON schema."""

    model_config = ConfigDict(extra="forbid")

    project_title: str
    requirements: List[AIExtractedRequirement]
    brief: AIProjectBrief
    deliverables: List[AIDeliverableItem]
    clarification_questions: List[AIClarificationQuestion]


# --- Public API Request / Response Models ---


class AnalyzeRequest(BaseModel):
    """Input payload for POST /api/analyze."""

    raw_text: str = Field(..., description="Raw informal client message or project request.")
    save_to_history: bool = Field(
        default=True,
        description="Whether to persist this scoping session in local SQLite storage.",
    )


class VerifiedRequirement(BaseModel):
    """Verified requirement item with deterministic quote spans and review flags."""

    id: str
    sort_order: int
    title: str
    category: RequirementCategory
    classification: Classification
    ai_classification: Classification
    evidence_quote: str
    spans: List[TextSpan] = Field(default_factory=list)
    match_type: MatchType
    quote_verified: bool
    verification_status: VerificationStatus
    verification_flag: str = ""
    needs_review: bool = False
    human_reviewed: bool = False
    rationale: str
    uncertainty_reason: str = ""
    review_note: str = ""


class ProjectBrief(BaseModel):
    """Confirmed-only editable project brief with deterministic 'To be confirmed' guards."""

    project_overview: str
    confirmed_scope: List[str]
    features: List[str]
    deliverables: List[str]
    timeline: str = "To be confirmed"
    budget: str = "To be confirmed"
    responsibilities: List[str]
    technical_constraints: List[str]
    acceptance_criteria: List[str]


class DeliverableItem(BaseModel):
    """Confirmed deliverable item for the interactive checklist."""

    id: str
    sort_order: int
    title: str
    evidence_quote: str
    quote_verified: bool
    completed: bool = False
    notes: str = ""


class ClarificationQuestion(BaseModel):
    """Prioritised question item for client follow-up."""

    id: str
    sort_order: int
    priority: QuestionPriority
    question: str
    linked_gap: str
    why_it_matters: str
    resolved: bool = False


class VerificationSummary(BaseModel):
    """Deterministic audit metrics for the analyzed request."""

    total_requirements: int
    confirmed_count: int
    unclear_count: int
    missing_count: int
    verified_quotes_count: int
    quoted_requirements_count: int
    unverified_downgraded_count: int
    flagged_for_review_count: int
    quote_verification_rate: float
    scoping_coverage_pct: int
    covered_dimensions: List[str] = Field(default_factory=list)
    missing_dimensions: List[str] = Field(default_factory=list)


class AnalysisMeta(BaseModel):
    """Execution metadata for transparency and troubleshooting."""

    model_used: str
    fallback_used: bool = False
    latency_ms: int
    char_count: int
    saved_to_db: bool = True
    pii_hints: List[str] = Field(default_factory=list)
    disclosure: str = (
        "Client text was processed via the Groq API and is not stored permanently by BriefReady "
        "unless saved to your local SQLite workspace."
    )


class AnalysisResult(BaseModel):
    """Complete verified analysis returned by POST /api/analyze and GET /api/analyses/{id}."""

    id: str
    title: str
    raw_text: str
    created_at: str
    updated_at: str
    requirements: List[VerifiedRequirement]
    verification_summary: VerificationSummary
    brief: ProjectBrief
    deliverables: List[DeliverableItem]
    clarification_questions: List[ClarificationQuestion]
    meta: AnalysisMeta


class AnalysisListItem(BaseModel):
    """Lightweight summary row for saved SQLite scoping sessions."""

    id: str
    title: str
    snippet: str
    char_count: int
    confirmed_count: int
    unclear_count: int
    missing_count: int
    flagged_count: int
    model_used: str
    created_at: str
    updated_at: str


class UpdateBriefRequest(BaseModel):
    """Payload for PATCH /api/analyses/{id}/brief."""

    project_overview: str
    confirmed_scope: List[str]
    features: List[str]
    deliverables: List[str]
    timeline: str
    budget: str
    responsibilities: List[str]
    technical_constraints: List[str]
    acceptance_criteria: List[str]


class UpdateDeliverableRequest(BaseModel):
    """Payload for PATCH /api/analyses/{id}/deliverables/{deliverable_id}."""

    completed: Optional[bool] = None
    notes: Optional[str] = Field(default=None, max_length=1000)


class UpdateRequirementRequest(BaseModel):
    """Payload for PATCH /api/analyses/{id}/requirements/{requirement_id}."""

    classification: Optional[Classification] = None
    human_reviewed: Optional[bool] = None
    review_note: Optional[str] = Field(default=None, max_length=1000)


class UpdateQuestionRequest(BaseModel):
    """Payload for PATCH /api/analyses/{id}/questions/{question_id}."""

    resolved: bool


class HealthResponse(BaseModel):
    """Response schema for GET /api/health."""

    status: str
    service: str
    version: str
    groq_configured: bool
    primary_model: str
    fallback_model: str
    database_connected: bool
    saved_analyses_count: int
