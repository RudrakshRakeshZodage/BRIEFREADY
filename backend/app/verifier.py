"""Deterministic Python evidence verification and zero-assumption brief enforcement."""

import re
from typing import Dict, List, Set, Tuple

from app.models import (
    AIAnalysisPayload,
    AIExtractedRequirement,
    ClarificationQuestion,
    DeliverableItem,
    MatchType,
    ProjectBrief,
    TextSpan,
    VerificationStatus,
    VerificationSummary,
    VerifiedRequirement,
)


_SMART_TRANSLATION = str.maketrans(
    {
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2013": "-",
        "\u2014": "-",
        "\u00a0": " ",
    }
)

_VAGUE_TERMS: Set[str] = {
    "asap",
    "soon",
    "quickly",
    "quick",
    "fast",
    "modern",
    "clean",
    "sleek",
    "minimal",
    "minimalist",
    "nice",
    "good",
    "great",
    "simple",
    "basic",
    "easy",
    "intuitive",
    "user-friendly",
    "friendly",
    "flexible",
    "scalable",
    "professional",
    "attractive",
    "engaging",
    "impressive",
    "cutting-edge",
    "world-class",
    "tbd",
    "maybe",
    "probably",
    "around",
    "approx",
    "approximately",
    "roughly",
    "etc",
    "whatever",
    "affordable",
    "reasonable",
    "cheap",
    "budget-friendly",
}

_VAGUE_PHRASE_RE = re.compile(
    r"\b(?:as soon as possible|asap|right away|like apple|similar to|or something|and more|etc\.?|to be decided|tbd|at some point|as needed)\b",
    re.IGNORECASE,
)

# High-risk inferred technical/scope specifics that must NOT be claimed as CONFIRMED
# unless actually present in the quote or raw text.
_SPECIFIC_TECH_OR_SCOPE_TERMS: Set[str] = {
    "react",
    "nextjs",
    "next.js",
    "angular",
    "vue",
    "svelte",
    "wordpress",
    "shopify",
    "webflow",
    "wix",
    "stripe",
    "paypal",
    "razorpay",
    "postgres",
    "postgresql",
    "mysql",
    "mongodb",
    "sqlite",
    "redis",
    "firebase",
    "supabase",
    "aws",
    "gcp",
    "azure",
    "docker",
    "kubernetes",
    "oauth",
    "jwt",
    "sso",
    "graphql",
    "cms",
    "seo",
    "ssl",
    "https",
    "wcag",
    "gdpr",
    "ios",
    "android",
}

_STOPWORDS: Set[str] = {
    "a",
    "an",
    "and",
    "are",
    "as",
    "at",
    "be",
    "by",
    "for",
    "from",
    "has",
    "have",
    "in",
    "is",
    "it",
    "need",
    "needs",
    "of",
    "on",
    "or",
    "our",
    "required",
    "requires",
    "should",
    "that",
    "the",
    "their",
    "this",
    "to",
    "want",
    "wants",
    "we",
    "will",
    "with",
    "would",
    "project",
    "system",
    "application",
    "platform",
    "page",
    "pages",
    "feature",
    "features",
    "requirement",
    "support",
    "using",
}

_CONCRETE_TIMELINE_RE = re.compile(
    r"(?:\b\d+\s*(?:day|days|week|weeks|month|months|year|years|hrs?|hours)\b|"
    r"\b(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\b|"
    r"\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}/\d{1,2}(?:/\d{2,4})?\b|\bq[1-4]\s*\d{2,4}\b)",
    re.IGNORECASE,
)

_CONCRETE_BUDGET_RE = re.compile(
    r"(?:[$€£₹¥]\s?\d[\d,]*(?:\.\d+)?(?:\s?[kKmM])?|"
    r"\b\d[\d,]*(?:\.\d+)?\s?(?:k|K|usd|eur|gbp|inr|rs|dollars?|rupees?|euros?)\b|"
    r"\b(?:usd|eur|gbp|inr)\s?\d[\d,]*\b)",
    re.IGNORECASE,
)

_SCOPING_DIMENSIONS: List[Tuple[str, Set[str]]] = [
    ("Project Overview", {"project_description"}),
    ("Pages & Deliverables", {"deliverable", "page_or_module"}),
    ("Core Features", {"feature"}),
    ("Timeline", {"timeline"}),
    ("Budget", {"budget"}),
    ("Responsibilities", {"responsibility"}),
    ("Technical Constraints", {"technical_constraint"}),
    ("Acceptance Criteria", {"acceptance_criteria"}),
]


def _build_normalized_index(text: str) -> Tuple[str, List[int]]:
    """
    Build a whitespace-collapsed, punctuation-normalized, lowercased string alongside
    a mapping from each normalized character index back to its original character index in `text`.
    """
    norm_chars: List[str] = []
    orig_indices: List[int] = []
    prev_was_space = True

    for idx, ch in enumerate(text):
        mapped = ch.translate(_SMART_TRANSLATION)
        if mapped.isspace():
            if not prev_was_space:
                norm_chars.append(" ")
                orig_indices.append(idx)
                prev_was_space = True
        else:
            norm_chars.append(mapped.lower())
            orig_indices.append(idx)
            prev_was_space = False

    if norm_chars and norm_chars[-1] == " ":
        norm_chars.pop()
        orig_indices.pop()

    return "".join(norm_chars), orig_indices


def _normalize_quote_text(quote: str) -> str:
    norm, _ = _build_normalized_index(quote)
    return norm


def locate_quote_spans(raw_text: str, quote: str) -> Tuple[bool, MatchType, List[TextSpan]]:
    """
    Locate verbatim occurrences of `quote` inside `raw_text`.
    Tries exact match, case-insensitive exact match, stripped surrounding quotes,
    and normalized whitespace/punctuation matching mapped back to exact source offsets.
    """
    if not quote or not quote.strip():
        return False, "not_found", []

    candidates = [quote]
    stripped = quote.strip()
    if len(stripped) >= 2 and (
        (stripped[0] == '"' and stripped[-1] == '"')
        or (stripped[0] == "'" and stripped[-1] == "'")
    ):
        inner = stripped[1:-1].strip()
        if inner:
            candidates.append(inner)

    # 1. Exact substring match
    for idx, candidate in enumerate(candidates):
        matches = [
            TextSpan(start=m.start(), end=m.end())
            for m in re.finditer(re.escape(candidate), raw_text)
        ]
        if matches:
            return True, ("exact" if idx == 0 else "normalized"), matches

    # 2. Case-insensitive exact substring match
    for candidate in candidates:
        matches = [
            TextSpan(start=m.start(), end=m.end())
            for m in re.finditer(re.escape(candidate), raw_text, flags=re.IGNORECASE)
        ]
        if matches:
            return True, "normalized", matches

    # 3. Normalized whitespace + smart punctuation match with original span mapping
    norm_text, orig_indices = _build_normalized_index(raw_text)
    for candidate in candidates:
        norm_quote = _normalize_quote_text(candidate)
        if not norm_quote:
            continue
        spans: List[TextSpan] = []
        start_pos = 0
        while True:
            found = norm_text.find(norm_quote, start_pos)
            if found == -1:
                break
            orig_start = orig_indices[found]
            orig_end = orig_indices[found + len(norm_quote) - 1] + 1
            spans.append(TextSpan(start=orig_start, end=orig_end))
            start_pos = found + len(norm_quote)
        if spans:
            return True, "normalized", spans

    return False, "not_found", []


def _tokenize_content(text: str) -> Set[str]:
    tokens = set(re.findall(r"[a-z0-9][a-z0-9.+-]*", text.lower()))
    return {t for t in tokens if t not in _STOPWORDS and len(t) > 1}


def _check_interpretation_integrity(
    req: AIExtractedRequirement,
    raw_text: str,
) -> Tuple[bool, VerificationStatus, str]:
    """
    Deterministic interpretation checks on CONFIRMED items whose quote exists in `raw_text`.
    Returns (should_downgrade_to_unclear, status, warning_message).
    """
    title_lower = req.title.lower()
    quote_lower = req.evidence_quote.lower()
    raw_lower = raw_text.lower()

    title_tokens = _tokenize_content(req.title)
    quote_tokens = _tokenize_content(req.evidence_quote)

    # 1. Timeline ambiguity guard: e.g. "Launch ASAP" or "quickly" without concrete date/duration
    if req.category == "timeline":
        has_concrete = bool(_CONCRETE_TIMELINE_RE.search(req.evidence_quote))
        has_vague = bool(_VAGUE_PHRASE_RE.search(req.evidence_quote)) or bool(
            quote_tokens & {"asap", "soon", "quickly", "fast", "flexible", "tbd"}
        )
        if not has_concrete and has_vague:
            return (
                True,
                "QUESTIONABLE_INTERPRETATION",
                "Timeline uses subjective urgency ('ASAP'/'quickly') without a concrete date or duration — downgraded to UNCLEAR.",
            )
        if not has_concrete and not re.search(r"\d", req.evidence_quote):
            return (
                True,
                "QUESTIONABLE_INTERPRETATION",
                "No specific date or duration found in cited timeline quote — downgraded to UNCLEAR.",
            )

    # 2. Budget ambiguity guard: require numeric/currency figure or explicit budget model
    if req.category == "budget":
        has_concrete_budget = bool(_CONCRETE_BUDGET_RE.search(req.evidence_quote))
        has_uncertainty = bool(
            quote_tokens & {"approx", "approximately", "around", "roughly", "flexible", "tbd", "maybe", "cheap", "affordable"}
        )
        if not has_concrete_budget:
            return (
                True,
                "QUESTIONABLE_INTERPRETATION",
                "Cited budget phrase lacks an explicit monetary figure or pricing ceiling — downgraded to UNCLEAR.",
            )
        if has_uncertainty:
            return (
                False,
                "QUESTIONABLE_INTERPRETATION",
                "Cited budget contains approximate/flexible qualifier — review exact ceiling with client.",
            )

    # 3. Subjective requirement title guard (e.g. title="Modern design" from quote="modern website")
    vague_in_title = title_tokens & _VAGUE_TERMS
    non_vague_in_title = title_tokens - _VAGUE_TERMS
    if vague_in_title and (len(non_vague_in_title) <= 1 or _VAGUE_PHRASE_RE.search(title_lower)):
        return (
            True,
            "QUESTIONABLE_INTERPRETATION",
            f"Requirement relies on subjective qualifier ({', '.join(sorted(vague_in_title))}) — downgraded to UNCLEAR for clarification.",
        )

    # 4. Specific technology / standard injection check
    title_techs = title_tokens & _SPECIFIC_TECH_OR_SCOPE_TERMS
    for tech in sorted(title_techs):
        if tech not in quote_lower and tech not in raw_lower:
            return (
                False,
                "POSSIBLE_OVERREACH",
                f"Requirement names specific technology/standard '{tech}' not stated verbatim in client request — review before confirming.",
            )

    # 5. Numeric mismatch check (AI invented a count/number not present in the quote or raw text)
    title_numbers = set(re.findall(r"\b\d+\b", title_lower))
    quote_numbers = set(re.findall(r"\b\d+\b", quote_lower))
    raw_numbers = set(re.findall(r"\b\d+\b", raw_lower))
    invented_numbers = title_numbers - quote_numbers - raw_numbers
    if invented_numbers:
        return (
            False,
            "POSSIBLE_OVERREACH",
            f"Requirement introduces numeric value(s) ({', '.join(sorted(invented_numbers))}) absent from the source text.",
        )

    # 6. Low lexical grounding check between title and quote
    if len(title_tokens) >= 3 and len(quote_tokens) >= 1 and not (title_tokens & quote_tokens):
        return (
            False,
            "POSSIBLE_OVERREACH",
            "Requirement wording shares minimal direct terminology with the cited quote — inspect source alignment.",
        )

    return False, "VERIFIED", ""


def _clean_tbc_list(items: List[str], fallback_tbc: bool = True) -> List[str]:
    cleaned = [item.strip() for item in items if item and item.strip()]
    if not cleaned:
        return ["To be confirmed"] if fallback_tbc else []
    non_tbc = [item for item in cleaned if item.lower() != "to be confirmed"]
    if not non_tbc:
        return ["To be confirmed"] if fallback_tbc else []
    return non_tbc


def compute_verification_summary(requirements: List[VerifiedRequirement]) -> VerificationSummary:
    """Compute deterministic counts, quote verification rates, and scoping coverage."""
    total = len(requirements)
    confirmed = [r for r in requirements if r.classification == "CONFIRMED"]
    unclear = [r for r in requirements if r.classification == "UNCLEAR"]
    missing = [r for r in requirements if r.classification == "MISSING"]

    quoted_reqs = [r for r in requirements if r.classification in ("CONFIRMED", "UNCLEAR")]
    verified_quotes = sum(1 for r in quoted_reqs if r.quote_verified)
    downgraded = sum(
        1
        for r in requirements
        if r.ai_classification == "CONFIRMED" and r.classification != "CONFIRMED"
    )
    flagged = sum(1 for r in requirements if r.needs_review)

    quote_rate = (
        round((verified_quotes / len(quoted_reqs)) * 100.0, 1)
        if quoted_reqs
        else 100.0
    )

    confirmed_categories = {r.category for r in confirmed}
    covered_dims: List[str] = []
    missing_dims: List[str] = []
    for label, cats in _SCOPING_DIMENSIONS:
        if confirmed_categories & cats:
            covered_dims.append(label)
        else:
            missing_dims.append(label)

    coverage_pct = int(round((len(covered_dims) / len(_SCOPING_DIMENSIONS)) * 100))

    return VerificationSummary(
        total_requirements=total,
        confirmed_count=len(confirmed),
        unclear_count=len(unclear),
        missing_count=len(missing),
        verified_quotes_count=verified_quotes,
        quoted_requirements_count=len(quoted_reqs),
        unverified_downgraded_count=downgraded,
        flagged_for_review_count=flagged,
        quote_verification_rate=quote_rate,
        scoping_coverage_pct=coverage_pct,
        covered_dimensions=covered_dims,
        missing_dimensions=missing_dims,
    )


def verify_and_build_outputs(
    analysis_id: str,
    raw_text: str,
    ai_payload: AIAnalysisPayload,
) -> Tuple[
    str,
    List[VerifiedRequirement],
    VerificationSummary,
    ProjectBrief,
    List[DeliverableItem],
    List[ClarificationQuestion],
]:
    """
    Run deterministic quote verification, downgrade unverified claims, flag questionable
    interpretations, enforce confirmed-only brief & deliverables, and build output models.
    """
    verified_reqs: List[VerifiedRequirement] = []
    unclear_or_downgraded_titles: Set[str] = set()

    for idx, req in enumerate(ai_payload.requirements, start=1):
        req_id = f"{analysis_id}_req_{idx}"
        quote = req.evidence_quote.strip()

        if req.classification == "MISSING":
            verified_reqs.append(
                VerifiedRequirement(
                    id=req_id,
                    sort_order=idx,
                    title=req.title.strip(),
                    category=req.category,
                    classification="MISSING",
                    ai_classification="MISSING",
                    evidence_quote="",
                    spans=[],
                    match_type="not_applicable",
                    quote_verified=False,
                    verification_status="NOT_APPLICABLE",
                    verification_flag="",
                    needs_review=False,
                    human_reviewed=False,
                    rationale=req.rationale.strip(),
                    uncertainty_reason=req.uncertainty_reason.strip() or req.rationale.strip(),
                )
            )
            continue

        found, match_type, spans = locate_quote_spans(raw_text, quote)
        final_classification = req.classification
        verification_status: VerificationStatus = "VERIFIED"
        verification_flag = ""
        needs_review = False
        uncertainty_reason = req.uncertainty_reason.strip()

        if not quote:
            verification_status = "NO_QUOTE"
            needs_review = True
            if final_classification == "CONFIRMED":
                final_classification = "UNCLEAR"
                verification_flag = (
                    "AI marked this CONFIRMED without an exact quote — downgraded to UNCLEAR."
                )
            else:
                verification_flag = (
                    "Marked UNCLEAR without a verbatim quote — consider reclassifying as MISSING."
                )
        elif not found:
            verification_status = "UNVERIFIED_QUOTE"
            needs_review = True
            if final_classification == "CONFIRMED":
                final_classification = "UNCLEAR"
                verification_flag = (
                    "Cited quote was not found verbatim in the client request — downgraded from CONFIRMED."
                )
            else:
                verification_flag = (
                    "Cited quote could not be verified verbatim in the client request."
                )
        elif final_classification == "CONFIRMED":
            should_downgrade, interp_status, interp_msg = _check_interpretation_integrity(
                req, raw_text
            )
            verification_status = interp_status
            if interp_status != "VERIFIED":
                needs_review = True
                verification_flag = interp_msg
            if should_downgrade:
                final_classification = "UNCLEAR"
                if not uncertainty_reason:
                    uncertainty_reason = interp_msg

        if final_classification != "CONFIRMED":
            unclear_or_downgraded_titles.add(req.title.strip().lower())

        verified_reqs.append(
            VerifiedRequirement(
                id=req_id,
                sort_order=idx,
                title=req.title.strip(),
                category=req.category,
                classification=final_classification,
                ai_classification=req.classification,
                evidence_quote=quote,
                spans=spans,
                match_type=match_type,
                quote_verified=found,
                verification_status=verification_status,
                verification_flag=verification_flag,
                needs_review=needs_review,
                human_reviewed=False,
                rationale=req.rationale.strip(),
                uncertainty_reason=uncertainty_reason,
            )
        )

    # Enforce confirmed-only deliverables backed by verified, non-vague quotes
    verified_deliverables: List[DeliverableItem] = []
    seen_deliv_titles: Set[str] = set()
    for d in ai_payload.deliverables:
        d_title = d.title.strip()
        d_quote = d.evidence_quote.strip()
        if not d_title or d_title.lower() in seen_deliv_titles:
            continue
        if d_title.lower() in unclear_or_downgraded_titles:
            continue
        found, _, _ = locate_quote_spans(raw_text, d_quote)
        if not found:
            continue
        # Ensure deliverable is not purely subjective/vague wording
        d_tokens = _tokenize_content(d_title)
        if d_tokens and not (d_tokens - _VAGUE_TERMS):
            continue
        seen_deliv_titles.add(d_title.lower())
        verified_deliverables.append(
            DeliverableItem(
                id=f"{analysis_id}_del_{len(verified_deliverables) + 1}",
                sort_order=len(verified_deliverables) + 1,
                title=d_title,
                evidence_quote=d_quote,
                quote_verified=True,
                completed=False,
                notes="",
            )
        )

    # Enforce confirmed-only Project Brief with deterministic "To be confirmed" guards
    confirmed_by_cat: Dict[str, List[VerifiedRequirement]] = {}
    for r in verified_reqs:
        if r.classification == "CONFIRMED":
            confirmed_by_cat.setdefault(r.category, []).append(r)

    ai_brief = ai_payload.brief

    # Timeline guard
    timeline_text = ai_brief.timeline.strip() or "To be confirmed"
    if not confirmed_by_cat.get("timeline"):
        timeline_text = "To be confirmed"
    elif not _CONCRETE_TIMELINE_RE.search(timeline_text) and (
        _VAGUE_PHRASE_RE.search(timeline_text) or (_tokenize_content(timeline_text) & _VAGUE_TERMS)
    ):
        timeline_text = "To be confirmed"

    # Budget guard
    budget_text = ai_brief.budget.strip() or "To be confirmed"
    if not confirmed_by_cat.get("budget"):
        budget_text = "To be confirmed"
    elif not _CONCRETE_BUDGET_RE.search(budget_text):
        budget_text = "To be confirmed"

    # List section guards
    confirmed_scope = _clean_tbc_list(
        [
            item
            for item in ai_brief.confirmed_scope
            if item.strip().lower() not in unclear_or_downgraded_titles
        ]
    )
    features = _clean_tbc_list(
        [
            item
            for item in ai_brief.features
            if item.strip().lower() not in unclear_or_downgraded_titles
        ]
    )
    deliverable_titles = (
        [d.title for d in verified_deliverables]
        if verified_deliverables
        else ["To be confirmed"]
    )
    responsibilities = (
        _clean_tbc_list(ai_brief.responsibilities)
        if confirmed_by_cat.get("responsibility")
        else ["To be confirmed"]
    )
    technical_constraints = (
        _clean_tbc_list(ai_brief.technical_constraints)
        if confirmed_by_cat.get("technical_constraint")
        else ["To be confirmed"]
    )
    acceptance_criteria = (
        _clean_tbc_list(ai_brief.acceptance_criteria)
        if confirmed_by_cat.get("acceptance_criteria")
        else ["To be confirmed"]
    )

    brief = ProjectBrief(
        project_overview=ai_brief.project_overview.strip() or "To be confirmed",
        confirmed_scope=confirmed_scope,
        features=features,
        deliverables=deliverable_titles,
        timeline=timeline_text,
        budget=budget_text,
        responsibilities=responsibilities,
        technical_constraints=technical_constraints,
        acceptance_criteria=acceptance_criteria,
    )

    # Sort clarification questions strictly CRITICAL -> HIGH -> MEDIUM
    priority_rank = {"CRITICAL": 0, "HIGH": 1, "MEDIUM": 2}
    sorted_questions = sorted(
        ai_payload.clarification_questions,
        key=lambda q: priority_rank.get(q.priority, 3),
    )
    questions = [
        ClarificationQuestion(
            id=f"{analysis_id}_q_{idx}",
            sort_order=idx,
            priority=q.priority,
            question=q.question.strip(),
            linked_gap=q.linked_gap.strip(),
            why_it_matters=q.why_it_matters.strip(),
            resolved=False,
        )
        for idx, q in enumerate(sorted_questions, start=1)
        if q.question.strip()
    ]

    summary = compute_verification_summary(verified_reqs)
    project_title = ai_payload.project_title.strip() or "Untitled Project Scope"
    if len(project_title) > 90:
        project_title = project_title[:87].rstrip() + "..."

    return (
        project_title,
        verified_reqs,
        summary,
        brief,
        verified_deliverables,
        questions,
    )
