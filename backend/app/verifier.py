"""Deterministic Python evidence verification, conflict radar, and closed-loop reply merger."""

import re
from typing import Dict, List, Set, Tuple

from app.models import (
    AIAnalysisPayload,
    AIExtractedRequirement,
    AIReplyResolutionPayload,
    AIScopeRiskAlert,
    ClarificationQuestion,
    DeliverableItem,
    MatchType,
    ProjectBrief,
    RevisionSnapshot,
    ScopeRiskAlert,
    TextSpan,
    VerificationStatus,
    VerificationSummary,
    VerifiedRequirement,
)
from app.sanitizer import restore_pii_in_text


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
    r"\b(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\s+\d{1,2}(?:,?\s*\d{4})?\b|"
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

_COMPLEX_SCOPE_KEYWORDS: Set[str] = {
    "marketplace",
    "multi-vendor",
    "stripe",
    "connect",
    "payout",
    "payouts",
    "erp",
    "real-time",
    "realtime",
    "inventory sync",
    "multi-currency",
    "hipaa",
    "oauth",
    "sso",
    "billing",
    "saas",
    "analytics",
    "mobile app",
}


def _build_normalized_index(text: str) -> Tuple[str, List[int]]:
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


def locate_quote_spans(
    raw_text: str, quote: str, min_offset: int = 0
) -> Tuple[bool, MatchType, List[TextSpan]]:
    """
    Locate verbatim occurrences of `quote` inside `raw_text` starting at `min_offset`.
    Tries exact match, case-insensitive match, stripped quote wrappers, and
    normalized whitespace/punctuation match mapped back to source character offsets.
    """
    if not quote or not quote.strip():
        return False, "not_found", []

    target_text = raw_text[min_offset:] if min_offset > 0 else raw_text
    candidates = [quote]
    stripped = quote.strip()
    if len(stripped) >= 2 and (
        (stripped[0] == '"' and stripped[-1] == '"')
        or (stripped[0] == "'" and stripped[-1] == "'")
    ):
        inner = stripped[1:-1].strip()
        if inner:
            candidates.append(inner)

    for idx, candidate in enumerate(candidates):
        matches = [
            TextSpan(start=m.start() + min_offset, end=m.end() + min_offset)
            for m in re.finditer(re.escape(candidate), target_text)
        ]
        if matches:
            return True, ("exact" if idx == 0 else "normalized"), matches

    for candidate in candidates:
        matches = [
            TextSpan(start=m.start() + min_offset, end=m.end() + min_offset)
            for m in re.finditer(re.escape(candidate), target_text, flags=re.IGNORECASE)
        ]
        if matches:
            return True, "normalized", matches

    norm_text, orig_indices = _build_normalized_index(target_text)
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
            orig_start = orig_indices[found] + min_offset
            orig_end = orig_indices[found + len(norm_quote) - 1] + 1 + min_offset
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
    title_lower = req.title.lower()
    quote_lower = req.evidence_quote.lower()
    raw_lower = raw_text.lower()

    title_tokens = _tokenize_content(req.title)
    quote_tokens = _tokenize_content(req.evidence_quote)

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

    vague_in_title = title_tokens & _VAGUE_TERMS
    non_vague_in_title = title_tokens - _VAGUE_TERMS
    if vague_in_title and (len(non_vague_in_title) <= 1 or _VAGUE_PHRASE_RE.search(title_lower)):
        return (
            True,
            "QUESTIONABLE_INTERPRETATION",
            f"Requirement relies on subjective qualifier ({', '.join(sorted(vague_in_title))}) — downgraded to UNCLEAR for clarification.",
        )

    title_techs = title_tokens & _SPECIFIC_TECH_OR_SCOPE_TERMS
    for tech in sorted(title_techs):
        if tech not in quote_lower and tech not in raw_lower:
            return (
                False,
                "POSSIBLE_OVERREACH",
                f"Requirement names specific technology/standard '{tech}' not stated verbatim in client request — review before confirming.",
            )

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


def restore_payload_pii(payload: AIAnalysisPayload, restore_map: Dict[str, str]) -> AIAnalysisPayload:
    """Restore reversible PII placeholders inside extracted payload before quote verification."""
    if not restore_map:
        return payload

    for req in payload.requirements:
        req.title = restore_pii_in_text(req.title, restore_map)
        req.evidence_quote = restore_pii_in_text(req.evidence_quote, restore_map)
        req.rationale = restore_pii_in_text(req.rationale, restore_map)
        req.uncertainty_reason = restore_pii_in_text(req.uncertainty_reason, restore_map)

    payload.brief.project_overview = restore_pii_in_text(payload.brief.project_overview, restore_map)
    payload.brief.timeline = restore_pii_in_text(payload.brief.timeline, restore_map)
    payload.brief.budget = restore_pii_in_text(payload.brief.budget, restore_map)
    payload.brief.confirmed_scope = [restore_pii_in_text(s, restore_map) for s in payload.brief.confirmed_scope]
    payload.brief.features = [restore_pii_in_text(s, restore_map) for s in payload.brief.features]
    payload.brief.deliverables = [restore_pii_in_text(s, restore_map) for s in payload.brief.deliverables]
    payload.brief.responsibilities = [restore_pii_in_text(s, restore_map) for s in payload.brief.responsibilities]
    payload.brief.technical_constraints = [restore_pii_in_text(s, restore_map) for s in payload.brief.technical_constraints]
    payload.brief.acceptance_criteria = [restore_pii_in_text(s, restore_map) for s in payload.brief.acceptance_criteria]

    for d in payload.deliverables:
        d.title = restore_pii_in_text(d.title, restore_map)
        d.evidence_quote = restore_pii_in_text(d.evidence_quote, restore_map)

    for alert in payload.risk_alerts:
        alert.evidence_quotes = [restore_pii_in_text(q, restore_map) for q in alert.evidence_quotes]

    return payload


def _parse_numeric_budget_usd(text: str) -> List[Tuple[float, str]]:
    """Extract simple numeric USD/EUR/GBP budget figures from text for deterministic mismatch checks."""
    results: List[Tuple[float, str]] = []
    for m in re.finditer(r"([$€£])\s?(\d[\d,]*(?:\.\d+)?)\s*([kK])?", text):
        val = float(m.group(2).replace(",", ""))
        if m.group(3):
            val *= 1000.0
        results.append((val, m.group(0)))
    return results


def detect_scope_risks(
    analysis_id: str,
    raw_text: str,
    verified_reqs: List[VerifiedRequirement],
    ai_alerts: List[AIScopeRiskAlert],
) -> List[ScopeRiskAlert]:
    """
    Combine deterministic contradiction/feasibility checks with quote-verified AI risk alerts.
    """
    alerts: List[ScopeRiskAlert] = []
    seen_keys: Set[str] = set()
    raw_lower = raw_text.lower()

    complex_hits = [kw for kw in sorted(_COMPLEX_SCOPE_KEYWORDS) if kw in raw_lower]

    # 1. Deterministic Check: Low Budget vs Complex Multi-System Scope
    budget_vals = _parse_numeric_budget_usd(raw_text)
    if budget_vals and len(complex_hits) >= 2:
        min_val, budget_quote = min(budget_vals, key=lambda x: x[0])
        if min_val <= 1000:
            key = "budget_mismatch_low_budget"
            seen_keys.add(key)
            alerts.append(
                ScopeRiskAlert(
                    id=f"{analysis_id}_risk_{len(alerts) + 1}",
                    severity="CRITICAL",
                    category="budget_mismatch",
                    title="Budget vs. Technical Complexity Mismatch",
                    description=(
                        f"Client states a budget of {budget_quote} while requesting high-complexity capabilities "
                        f"({', '.join(complex_hits[:4])})."
                    ),
                    evidence_quotes=[budget_quote] + complex_hits[:3],
                    recommendation="Present a phased MVP option or clarify budget expectations before quoting.",
                    source="deterministic",
                )
            )

    # 2. Deterministic Check: Zero Ongoing Cost vs Live Cloud/Payment/Sync Requirements
    zero_cost_match = re.search(
        r"\b(?:zero|no)\s+(?:ongoing\s+)?(?:monthly\s+)?(?:server\s+|hosting\s+|maintenance\s+)*(?:fees?|costs?)\b",
        raw_text,
        re.IGNORECASE,
    )
    if zero_cost_match and any(
        k in raw_lower for k in ("stripe", "real-time", "realtime", "erp", "sync", "database", "confirmation email", "marketplace")
    ):
        seen_keys.add("contradiction_zero_cost")
        alerts.append(
            ScopeRiskAlert(
                id=f"{analysis_id}_risk_{len(alerts) + 1}",
                severity="HIGH",
                category="contradiction",
                title="Zero Maintenance/Hosting Cost Contradicts Live Infrastructure",
                description=(
                    f"Request asks for '{zero_cost_match.group(0)}' alongside dynamic backend integrations "
                    "that inherently incur transaction fees, database hosting, or API upkeep."
                ),
                evidence_quotes=[zero_cost_match.group(0)],
                recommendation="Clarify third-party SaaS/hosting billing ownership and ongoing maintenance SLA.",
                source="deterministic",
            )
        )

    # 3. Deterministic Check: Extremely Short Timeline vs Multi-Feature Scope
    short_days = re.search(r"\b([1-7])\s*(?:days?|hrs?|hours)\b", raw_text, re.IGNORECASE)
    if short_days and (len(complex_hits) >= 1 or len([r for r in verified_reqs if r.classification == "CONFIRMED"]) >= 4):
        seen_keys.add("timeline_mismatch_short")
        alerts.append(
            ScopeRiskAlert(
                id=f"{analysis_id}_risk_{len(alerts) + 1}",
                severity="CRITICAL",
                category="timeline_mismatch",
                title="Aggressive Delivery Window vs. Requested Scope",
                description=(
                    f"Message references '{short_days.group(0)}' alongside multiple functional deliverables or integrations."
                ),
                evidence_quotes=[short_days.group(0)],
                recommendation="Confirm hard launch date vs. phased milestone delivery before committing.",
                source="deterministic",
            )
        )

    # 4. Deterministic Check: Conflicting / Hedged Timeline in Same Request
    hedge_timeline = re.search(
        r"\b(?:or\s+maybe\s+next\s+\w+|depends\s+on|if\s+\w+\s+takes\s+longer)\b",
        raw_text,
        re.IGNORECASE,
    )
    if hedge_timeline and short_days:
        seen_keys.add("contradiction_timeline_hedge")
        alerts.append(
            ScopeRiskAlert(
                id=f"{analysis_id}_risk_{len(alerts) + 1}",
                severity="HIGH",
                category="contradiction",
                title="Conflicting Timeline Expectations in Request",
                description=(
                    f"Client mixes a short window ('{short_days.group(0)}') with a fallback hedge ('{hedge_timeline.group(0)}')."
                ),
                evidence_quotes=[short_days.group(0), hedge_timeline.group(0)],
                recommendation="Lock down a single target kickoff and launch date before contract sign-off.",
                source="deterministic",
            )
        )

    # 5. Merge quote-verified AI risk alerts (avoid duplicating deterministic categories)
    for ai_alert in ai_alerts:
        verified_quotes = [
            q for q in ai_alert.evidence_quotes if q.strip() and locate_quote_spans(raw_text, q)[0]
        ]
        if not verified_quotes:
            continue
        dedupe_key = f"{ai_alert.category}_{ai_alert.title[:24].lower()}"
        if dedupe_key in seen_keys:
            continue
        # Skip redundant AI alert if deterministic already covered exact category unless distinct
        if ai_alert.category == "budget_mismatch" and "budget_mismatch_low_budget" in seen_keys:
            continue
        if ai_alert.category == "timeline_mismatch" and "timeline_mismatch_short" in seen_keys:
            continue
        seen_keys.add(dedupe_key)
        alerts.append(
            ScopeRiskAlert(
                id=f"{analysis_id}_risk_{len(alerts) + 1}",
                severity=ai_alert.severity,
                category=ai_alert.category,
                title=ai_alert.title.strip(),
                description=ai_alert.description.strip(),
                evidence_quotes=verified_quotes,
                recommendation=ai_alert.recommendation.strip(),
                source="ai_verified",
            )
        )

    severity_rank = {"CRITICAL": 0, "HIGH": 1, "MEDIUM": 2}
    alerts.sort(key=lambda a: severity_rank.get(a.severity, 3))
    return alerts


def _verify_requirement_list(
    analysis_id: str,
    raw_text: str,
    raw_reqs: List[AIExtractedRequirement],
    *,
    start_index: int = 1,
    min_offset: int = 0,
    source_version: int = 1,
) -> Tuple[List[VerifiedRequirement], Set[str]]:
    verified_reqs: List[VerifiedRequirement] = []
    unclear_or_downgraded_titles: Set[str] = set()

    for offset_idx, req in enumerate(raw_reqs):
        idx = start_index + offset_idx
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
                    source_version=source_version,
                )
            )
            continue

        found, match_type, spans = locate_quote_spans(raw_text, quote, min_offset=min_offset)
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
                req, raw_text[min_offset:]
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
                source_version=source_version,
            )
        )

    return verified_reqs, unclear_or_downgraded_titles


def verify_and_build_outputs(
    analysis_id: str,
    raw_text: str,
    ai_payload: AIAnalysisPayload,
) -> Tuple[
    str,
    List[VerifiedRequirement],
    VerificationSummary,
    List[ScopeRiskAlert],
    ProjectBrief,
    List[DeliverableItem],
    List[ClarificationQuestion],
]:
    """
    Run deterministic quote verification, downgrade unverified claims, flag questionable
    interpretations, enforce confirmed-only brief & deliverables, and detect scope risks.
    """
    verified_reqs, unclear_or_downgraded_titles = _verify_requirement_list(
        analysis_id, raw_text, ai_payload.requirements, start_index=1, min_offset=0, source_version=1
    )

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

    confirmed_reqs = [r for r in verified_reqs if r.classification == "CONFIRMED"]
    confirmed_by_cat: Dict[str, List[VerifiedRequirement]] = {}
    for r in confirmed_reqs:
        confirmed_by_cat.setdefault(r.category, []).append(r)

    ai_brief = ai_payload.brief

    # Case-1 Bug Fix: detect verified concrete timeline / budget across confirmed items even if
    # categorized slightly differently or left as "To be confirmed" in draft brief.
    concrete_timeline_reqs = [
        r
        for r in confirmed_reqs
        if (r.category == "timeline" or "launch" in r.title.lower() or "deadline" in r.title.lower())
        and _CONCRETE_TIMELINE_RE.search(f"{r.title} {r.evidence_quote}")
    ]
    timeline_text = ai_brief.timeline.strip() or "To be confirmed"
    if not concrete_timeline_reqs:
        timeline_text = "To be confirmed"
    elif timeline_text.lower() == "to be confirmed":
        match = _CONCRETE_TIMELINE_RE.search(
            f"{concrete_timeline_reqs[0].evidence_quote} {concrete_timeline_reqs[0].title}"
        )
        timeline_text = match.group(0) if match else concrete_timeline_reqs[0].evidence_quote
    elif not _CONCRETE_TIMELINE_RE.search(timeline_text) and (
        _VAGUE_PHRASE_RE.search(timeline_text) or (_tokenize_content(timeline_text) & _VAGUE_TERMS)
    ):
        timeline_text = "To be confirmed"

    concrete_budget_reqs = [
        r
        for r in confirmed_reqs
        if (r.category == "budget" or "budget" in r.title.lower())
        and _CONCRETE_BUDGET_RE.search(f"{r.title} {r.evidence_quote}")
    ]
    budget_text = ai_brief.budget.strip() or "To be confirmed"
    if not concrete_budget_reqs:
        budget_text = "To be confirmed"
    elif budget_text.lower() == "to be confirmed":
        match = _CONCRETE_BUDGET_RE.search(
            f"{concrete_budget_reqs[0].evidence_quote} {concrete_budget_reqs[0].title}"
        )
        budget_text = match.group(0) if match else concrete_budget_reqs[0].evidence_quote
    elif not _CONCRETE_BUDGET_RE.search(budget_text):
        budget_text = "To be confirmed"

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
    risk_alerts = detect_scope_risks(
        analysis_id, raw_text, verified_reqs, ai_payload.risk_alerts
    )

    project_title = ai_payload.project_title.strip() or "Untitled Project Scope"
    if len(project_title) > 90:
        project_title = project_title[:87].rstrip() + "..."

    return (
        project_title,
        verified_reqs,
        summary,
        risk_alerts,
        brief,
        verified_deliverables,
        questions,
    )


def merge_followup_resolution(
    existing_raw_text: str,
    existing_reqs: List[VerifiedRequirement],
    existing_brief: ProjectBrief,
    existing_deliverables: List[DeliverableItem],
    existing_questions: List[ClarificationQuestion],
    existing_revisions: List[RevisionSnapshot],
    analysis_id: str,
    next_version: int,
    reply_text: str,
    ai_reply: AIReplyResolutionPayload,
    restore_map: Dict[str, str],
    now_iso: str,
) -> Tuple[
    str,
    List[VerifiedRequirement],
    VerificationSummary,
    List[ScopeRiskAlert],
    ProjectBrief,
    List[DeliverableItem],
    List[ClarificationQuestion],
    List[RevisionSnapshot],
]:
    """
    Merge a verified follow-up client reply (v2+) into an existing scoping session,
    preserving quote spans in combined source text and tracking readiness improvement.
    """
    if restore_map:
        for req in ai_reply.new_requirements:
            req.title = restore_pii_in_text(req.title, restore_map)
            req.evidence_quote = restore_pii_in_text(req.evidence_quote, restore_map)
            req.rationale = restore_pii_in_text(req.rationale, restore_map)
        ai_reply.updated_timeline = restore_pii_in_text(ai_reply.updated_timeline, restore_map)
        ai_reply.updated_budget = restore_pii_in_text(ai_reply.updated_budget, restore_map)
        for d in ai_reply.new_deliverables:
            d.title = restore_pii_in_text(d.title, restore_map)
            d.evidence_quote = restore_pii_in_text(d.evidence_quote, restore_map)

    separator = f"\n\n--- Client Follow-Up (v{next_version}) ---\n"
    reply_offset = len(existing_raw_text) + len(separator)
    combined_text = f"{existing_raw_text}{separator}{reply_text}"

    start_idx = max((r.sort_order for r in existing_reqs), default=0) + 1
    new_verified_reqs, unclear_titles = _verify_requirement_list(
        analysis_id,
        combined_text,
        ai_reply.new_requirements,
        start_index=start_idx,
        min_offset=reply_offset,
        source_version=next_version,
    )

    # Upgrade previously UNCLEAR/MISSING requirements if newly confirmed in reply
    newly_confirmed_cats = {
        r.category for r in new_verified_reqs if r.classification == "CONFIRMED"
    }
    merged_reqs: List[VerifiedRequirement] = []
    for old_req in existing_reqs:
        if old_req.classification in ("UNCLEAR", "MISSING") and old_req.category in newly_confirmed_cats:
            matching_new = next(
                (r for r in new_verified_reqs if r.classification == "CONFIRMED" and r.category == old_req.category),
                None,
            )
            if matching_new:
                merged_reqs.append(
                    old_req.model_copy(
                        update={
                            "human_reviewed": True,
                            "review_note": f"Clarified in v{next_version}: {matching_new.title}",
                        }
                    )
                )
                continue
        merged_reqs.append(old_req)

    # Avoid duplicating existing requirement titles
    existing_titles = {r.title.strip().lower() for r in merged_reqs}
    for r in new_verified_reqs:
        if r.title.strip().lower() not in existing_titles:
            merged_reqs.append(r)
            existing_titles.add(r.title.strip().lower())

    # Merge newly verified deliverables
    merged_deliverables = list(existing_deliverables)
    seen_del = {d.title.strip().lower() for d in merged_deliverables}
    next_del_order = max((d.sort_order for d in merged_deliverables), default=0) + 1
    for d in ai_reply.new_deliverables:
        d_title = d.title.strip()
        d_quote = d.evidence_quote.strip()
        if not d_title or d_title.lower() in seen_del or d_title.lower() in unclear_titles:
            continue
        if not locate_quote_spans(combined_text, d_quote, min_offset=reply_offset)[0]:
            continue
        seen_del.add(d_title.lower())
        merged_deliverables.append(
            DeliverableItem(
                id=f"{analysis_id}_del_{next_del_order}",
                sort_order=next_del_order,
                title=d_title,
                evidence_quote=d_quote,
                quote_verified=True,
                completed=False,
                notes=f"Added in v{next_version}",
            )
        )
        next_del_order += 1

    # Update brief deterministically using verified reply items
    confirmed_new = [r for r in new_verified_reqs if r.classification == "CONFIRMED"]
    new_scope_items = [
        r.title for r in confirmed_new if r.category in ("project_description", "page_or_module", "deliverable")
    ]
    new_features = [r.title for r in confirmed_new if r.category == "feature"]

    updated_timeline = existing_brief.timeline
    if updated_timeline.lower() == "to be confirmed":
        tl_candidate = ai_reply.updated_timeline.strip()
        if (
            tl_candidate
            and tl_candidate.lower() != "to be confirmed"
            and _CONCRETE_TIMELINE_RE.search(tl_candidate)
            and any(r.category == "timeline" for r in confirmed_new)
        ):
            updated_timeline = tl_candidate
        else:
            tl_req = next(
                (r for r in confirmed_new if r.category == "timeline" and _CONCRETE_TIMELINE_RE.search(r.evidence_quote)),
                None,
            )
            if tl_req:
                m = _CONCRETE_TIMELINE_RE.search(tl_req.evidence_quote)
                updated_timeline = m.group(0) if m else tl_req.evidence_quote

    updated_budget = existing_brief.budget
    if updated_budget.lower() == "to be confirmed":
        bg_candidate = ai_reply.updated_budget.strip()
        if (
            bg_candidate
            and bg_candidate.lower() != "to be confirmed"
            and _CONCRETE_BUDGET_RE.search(bg_candidate)
            and any(r.category == "budget" for r in confirmed_new)
        ):
            updated_budget = bg_candidate
        else:
            bg_req = next(
                (r for r in confirmed_new if r.category == "budget" and _CONCRETE_BUDGET_RE.search(r.evidence_quote)),
                None,
            )
            if bg_req:
                m = _CONCRETE_BUDGET_RE.search(bg_req.evidence_quote)
                updated_budget = m.group(0) if m else bg_req.evidence_quote

    def _merge_list(existing: List[str], additions: List[str], allow: bool = True) -> List[str]:
        base = [x for x in existing if x.strip().lower() != "to be confirmed"]
        if allow:
            for item in additions:
                cleaned = item.strip()
                if cleaned and cleaned.lower() != "to be confirmed" and cleaned.lower() not in {b.lower() for b in base}:
                    base.append(cleaned)
        return base if base else ["To be confirmed"]

    updated_brief = ProjectBrief(
        project_overview=existing_brief.project_overview,
        confirmed_scope=_merge_list(existing_brief.confirmed_scope, new_scope_items),
        features=_merge_list(existing_brief.features, new_features),
        deliverables=[d.title for d in merged_deliverables] if merged_deliverables else ["To be confirmed"],
        timeline=updated_timeline,
        budget=updated_budget,
        responsibilities=_merge_list(
            existing_brief.responsibilities,
            ai_reply.added_responsibilities,
            allow=any(r.category == "responsibility" for r in confirmed_new),
        ),
        technical_constraints=_merge_list(
            existing_brief.technical_constraints,
            ai_reply.added_technical_constraints,
            allow=any(r.category == "technical_constraint" for r in confirmed_new),
        ),
        acceptance_criteria=_merge_list(
            existing_brief.acceptance_criteria,
            ai_reply.added_acceptance_criteria,
            allow=any(r.category == "acceptance_criteria" for r in confirmed_new),
        ),
    )

    # Mark answered questions as resolved based on keywords + newly confirmed categories
    kw_tokens = {k.strip().lower() for k in ai_reply.resolved_question_keywords if k.strip()}
    cat_keywords: Dict[str, Set[str]] = {
        "timeline": {"deadline", "launch", "date", "timeline", "when"},
        "budget": {"budget", "price", "cost", "pricing"},
        "responsibility": {"content", "copy", "photos", "assets", "responsibility", "provide"},
        "technical_constraint": {"hosting", "stack", "platform", "cms", "tech"},
        "acceptance_criteria": {"acceptance", "sign-off", "criteria", "done", "testing"},
        "page_or_module": {"pages", "modules", "menu", "contact"},
    }
    active_cat_words: Set[str] = set()
    for cat in newly_confirmed_cats:
        active_cat_words |= cat_keywords.get(cat, set())

    merged_questions: List[ClarificationQuestion] = []
    resolved_count_now = 0
    for q in existing_questions:
        q_blob = f"{q.question} {q.linked_gap}".lower()
        is_answered = q.resolved or any(kw in q_blob for kw in kw_tokens) or any(
            cw in q_blob for cw in active_cat_words
        )
        if is_answered and not q.resolved:
            resolved_count_now += 1
        merged_questions.append(q.model_copy(update={"resolved": is_answered}))

    existing_q_texts = {q.question.strip().lower() for q in merged_questions}
    next_q_order = max((q.sort_order for q in merged_questions), default=0) + 1
    for nq in ai_reply.remaining_questions:
        qt = nq.question.strip()
        if qt and qt.lower() not in existing_q_texts:
            merged_questions.append(
                ClarificationQuestion(
                    id=f"{analysis_id}_q_{next_q_order}",
                    sort_order=next_q_order,
                    priority=nq.priority,
                    question=qt,
                    linked_gap=nq.linked_gap.strip(),
                    why_it_matters=nq.why_it_matters.strip(),
                    resolved=False,
                )
            )
            existing_q_texts.add(qt.lower())
            next_q_order += 1

    prev_summary = compute_verification_summary(existing_reqs)
    new_summary = compute_verification_summary(merged_reqs)
    new_risks = detect_scope_risks(analysis_id, combined_text, merged_reqs, [])

    delta_pct = new_summary.scoping_coverage_pct - prev_summary.scoping_coverage_pct
    delta_label = f"+{delta_pct}%" if delta_pct >= 0 else f"{delta_pct}%"
    excerpt = reply_text[:110].replace("\n", " ").strip()
    if len(reply_text) > 110:
        excerpt += "..."

    new_revisions = list(existing_revisions) + [
        RevisionSnapshot(
            version=next_version,
            created_at=now_iso,
            source_type="client_reply",
            source_excerpt=excerpt,
            coverage_pct=new_summary.scoping_coverage_pct,
            confirmed_count=new_summary.confirmed_count,
            unclear_count=new_summary.unclear_count,
            missing_count=new_summary.missing_count,
            summary_delta=(
                f"{ai_reply.summary_note.strip()} "
                f"(+{len(confirmed_new)} confirmed, {resolved_count_now} question(s) answered, Readiness {delta_label})"
            ).strip(),
        )
    ]

    return (
        combined_text,
        merged_reqs,
        new_summary,
        new_risks,
        updated_brief,
        merged_deliverables,
        merged_questions,
        new_revisions,
    )
