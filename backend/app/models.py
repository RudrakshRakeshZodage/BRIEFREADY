"""Pydantic v2 schemas for API requests, AI structured outputs, verification, risk radar, and SQLite records."""

import re
from typing import List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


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
RiskSeverity = Literal["CRITICAL", "HIGH", "MEDIUM"]
RiskCategory = Literal[
    "budget_mismatch",
    "timeline_mismatch",
    "contradiction",
    "feasibility",
    "compliance",
]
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


class AIScopeRiskAlert(BaseModel):
    """Potential scope contradiction or feasibility mismatch spotted by Groq."""

    model_config = ConfigDict(extra="forbid")

    severity: RiskSeverity
    category: RiskCategory
    title: str
    description: str
    evidence_quotes: List[str]
    recommendation: str


class AIAnalysisPayload(BaseModel):
    """Top-level structured output payload enforced via Groq strict JSON schema."""

    model_config = ConfigDict(extra="forbid")

    project_title: str
    requirements: List[AIExtractedRequirement]
    brief: AIProjectBrief
    deliverables: List[AIDeliverableItem]
    clarification_questions: List[AIClarificationQuestion]
    risk_alerts: List[AIScopeRiskAlert]


class AIReplyResolutionPayload(BaseModel):
    """Structured follow-up resolution payload extracted from a client's reply message."""

    model_config = ConfigDict(extra="forbid")

    summary_note: str
    new_requirements: List[AIExtractedRequirement]
    updated_timeline: str
    updated_budget: str
    added_responsibilities: List[str]
    added_technical_constraints: List[str]
    added_acceptance_criteria: List[str]
    new_deliverables: List[AIDeliverableItem]
    resolved_question_keywords: List[str]
    remaining_questions: List[AIClarificationQuestion]


# --- Public API Request / Response Models ---


class AnalyzeRequest(BaseModel):
    """Input payload for POST /api/analyze."""

    raw_text: str = Field(..., description="Raw informal client message or project request.")
    save_to_history: bool = Field(
        default=True,
        description="Whether to persist this scoping session in local SQLite storage.",
    )
    redact_pii: bool = Field(
        default=True,
        description="Mask emails, phone numbers, and secrets before transmitting text to Groq.",
    )
    bypass_cache: bool = Field(
        default=False,
        description="Skip SQLite hash cache and force a fresh Groq API analysis.",
    )


class FollowUpRequest(BaseModel):
    """Input payload for POST /api/analyses/{id}/follow-up."""

    reply_text: str = Field(..., description="Follow-up reply received from the client.")
    redact_pii: bool = Field(
        default=True,
        description="Mask emails, phone numbers, and secrets before transmitting reply to Groq.",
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
    source_version: int = 1


class ScopeRiskAlert(BaseModel):
    """Verified contradiction, budget/timeline mismatch, or feasibility alert."""

    id: str
    severity: RiskSeverity
    category: RiskCategory
    title: str
    description: str
    evidence_quotes: List[str] = Field(default_factory=list)
    recommendation: str
    source: Literal["deterministic", "ai_verified"] = "deterministic"


class RevisionSnapshot(BaseModel):
    """Tracks evolution from initial request (v1) through follow-up client replies (v2+)."""

    version: int
    created_at: str
    source_type: Literal["initial", "client_reply"]
    source_excerpt: str
    coverage_pct: int
    confirmed_count: int
    unclear_count: int
    missing_count: int
    summary_delta: str


class PIIRedactionSummary(BaseModel):
    """Summary of PII placeholders masked before calling Groq."""

    redacted_before_ai: bool = False
    items_masked: int = 0
    masked_types: List[str] = Field(default_factory=list)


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
    cached: bool = False
    pii_hints: List[str] = Field(default_factory=list)
    pii_redaction: PIIRedactionSummary = Field(default_factory=PIIRedactionSummary)
    disclosure: str = (
        "Client text was processed via the Groq API and is not stored permanently by BriefReady "
        "unless saved to your local SQLite workspace."
    )


class AnalysisResult(BaseModel):
    """Complete verified analysis returned by POST /api/analyze and GET /api/analyses/{id}."""

    id: str
    version: int = 1
    title: str
    raw_text: str
    created_at: str
    updated_at: str
    requirements: List[VerifiedRequirement]
    verification_summary: VerificationSummary
    risk_alerts: List[ScopeRiskAlert] = Field(default_factory=list)
    brief: ProjectBrief
    deliverables: List[DeliverableItem]
    clarification_questions: List[ClarificationQuestion]
    revisions: List[RevisionSnapshot] = Field(default_factory=list)
    meta: AnalysisMeta


class AnalysisListItem(BaseModel):
    """Lightweight summary row for saved SQLite scoping sessions."""

    id: str
    version: int = 1
    title: str
    snippet: str
    char_count: int
    confirmed_count: int
    unclear_count: int
    missing_count: int
    flagged_count: int
    risk_count: int = 0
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


class CreateDeliverableRequest(BaseModel):
    """Payload for POST /api/analyses/{id}/deliverables."""

    title: str = Field(..., min_length=1, max_length=300)
    notes: str = Field(default="", max_length=1000)


class UpdateDeliverableRequest(BaseModel):
    """Payload for PATCH /api/analyses/{id}/deliverables/{deliverable_id}."""

    title: Optional[str] = Field(default=None, min_length=1, max_length=300)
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


# --- Authentication & Private Session Models ---


class UserRegisterRequest(BaseModel):
    """Payload for POST /api/auth/register."""

    full_name: str = Field(default="", max_length=120)
    email: str = Field(..., min_length=5, max_length=254)
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_and_validate_email(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if not _EMAIL_RE.match(cleaned):
            raise ValueError("Please enter a valid email address.")
        return cleaned

    @field_validator("full_name")
    @classmethod
    def normalize_full_name(cls, value: str) -> str:
        return " ".join(value.split()).strip()


class UserLoginRequest(BaseModel):
    """Payload for POST /api/auth/login."""

    email: str = Field(..., min_length=5, max_length=254)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if not _EMAIL_RE.match(cleaned):
            raise ValueError("Please enter a valid email address.")
        return cleaned


class UserPublic(BaseModel):
    """Safe public representation of a registered user."""

    id: str
    email: str
    full_name: str = ""
    created_at: str


class AuthResponse(BaseModel):
    """Response returned on successful login or registration."""

    access_token: str
    token_type: Literal["bearer"] = "bearer"
    user: UserPublic


class LogoutResponse(BaseModel):
    """Response returned on POST /api/auth/logout."""

    logged_out: bool
