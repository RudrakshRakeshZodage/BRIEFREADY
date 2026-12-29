"""Unit tests for deterministic verification, conflict radar, PII shield, and brief enforcement."""

from app.models import (
    AIAnalysisPayload,
    AIClarificationQuestion,
    AIDeliverableItem,
    AIExtractedRequirement,
    AIProjectBrief,
    AIScopeRiskAlert,
)
from app.sanitizer import redact_pii_for_ai
from app.verifier import (
    locate_quote_spans,
    restore_payload_pii,
    verify_and_build_outputs,
)


def test_locate_quote_spans_exact_and_normalized():
    raw = "We need a   “Menu page”\nand a Contact page — launch by May 15."
    found_exact, match_exact, spans_exact = locate_quote_spans(raw, "Contact page")
    assert found_exact is True
    assert match_exact == "exact"
    assert raw[spans_exact[0].start : spans_exact[0].end] == "Contact page"

    found_norm, match_norm, spans_norm = locate_quote_spans(raw, '"Menu page" and a Contact')
    assert found_norm is True
    assert match_norm == "normalized"
    assert "Menu page" in raw[spans_norm[0].start : spans_norm[0].end]


def test_unverified_confirmed_claim_is_downgraded_and_flagged():
    raw = "Build a website for our bakery with an online order form."
    payload = AIAnalysisPayload(
        project_title="Bakery Website",
        requirements=[
            AIExtractedRequirement(
                title="Online order form",
                category="feature",
                classification="CONFIRMED",
                evidence_quote="online order form",
                rationale="Explicitly requested.",
                uncertainty_reason="",
            ),
            AIExtractedRequirement(
                title="Stripe payment integration",
                category="feature",
                classification="CONFIRMED",
                evidence_quote="checkout with Stripe",
                rationale="Inferred from order form.",
                uncertainty_reason="",
            ),
            AIExtractedRequirement(
                title="Launch ASAP",
                category="timeline",
                classification="CONFIRMED",
                evidence_quote="Build a website",
                rationale="Implied urgency.",
                uncertainty_reason="",
            ),
        ],
        brief=AIProjectBrief(
            project_overview="Website for a bakery with an online order form.",
            confirmed_scope=["Online order form", "Stripe payment integration"],
            features=["Online order form"],
            deliverables=["Online order form"],
            timeline="ASAP",
            budget="$2,000",
            responsibilities=["Client provides text"],
            technical_constraints=["React"],
            acceptance_criteria=["Approved by owner"],
        ),
        deliverables=[
            AIDeliverableItem(title="Online order form", evidence_quote="online order form"),
            AIDeliverableItem(title="Stripe payment integration", evidence_quote="checkout with Stripe"),
        ],
        clarification_questions=[
            AIClarificationQuestion(
                priority="CRITICAL",
                question="What is your target launch date?",
                linked_gap="Exact deadline",
                why_it_matters="Sets sprint schedule.",
            )
        ],
        risk_alerts=[],
    )

    _, reqs, summary, _, brief, deliverables, questions = verify_and_build_outputs(
        "test-id", raw, payload
    )

    assert reqs[0].classification == "CONFIRMED"
    assert reqs[0].quote_verified is True
    assert reqs[0].verification_status == "VERIFIED"

    assert reqs[1].ai_classification == "CONFIRMED"
    assert reqs[1].classification == "UNCLEAR"
    assert reqs[1].quote_verified is False
    assert reqs[1].verification_status == "UNVERIFIED_QUOTE"
    assert reqs[1].needs_review is True

    assert reqs[2].classification == "UNCLEAR"
    assert reqs[2].verification_status == "QUESTIONABLE_INTERPRETATION"
    assert reqs[2].needs_review is True

    assert [d.title for d in deliverables] == ["Online order form"]
    assert brief.timeline == "To be confirmed"
    assert brief.budget == "To be confirmed"
    assert brief.responsibilities == ["To be confirmed"]
    assert brief.technical_constraints == ["To be confirmed"]
    assert brief.acceptance_criteria == ["To be confirmed"]
    assert "Stripe payment integration" not in brief.confirmed_scope
    assert summary.unverified_downgraded_count == 2
    assert summary.flagged_for_review_count == 2
    assert len(questions) == 1


def test_overreach_flags_invented_tech_even_when_quote_exists():
    raw = "Need an e-commerce store to sell handmade ceramics."
    payload = AIAnalysisPayload(
        project_title="Ceramics Store",
        requirements=[
            AIExtractedRequirement(
                title="Shopify e-commerce store",
                category="technical_constraint",
                classification="CONFIRMED",
                evidence_quote="e-commerce store",
                rationale="Requested e-commerce.",
                uncertainty_reason="",
            )
        ],
        brief=AIProjectBrief(
            project_overview="E-commerce store for ceramics.",
            confirmed_scope=["E-commerce store"],
            features=["Product catalog"],
            deliverables=["E-commerce store"],
            timeline="To be confirmed",
            budget="To be confirmed",
            responsibilities=["To be confirmed"],
            technical_constraints=["Shopify"],
            acceptance_criteria=["To be confirmed"],
        ),
        deliverables=[
            AIDeliverableItem(title="E-commerce store", evidence_quote="e-commerce store")
        ],
        clarification_questions=[],
        risk_alerts=[],
    )

    _, reqs, summary, _, _, _, _ = verify_and_build_outputs("id-2", raw, payload)
    assert reqs[0].quote_verified is True
    assert reqs[0].verification_status == "POSSIBLE_OVERREACH"
    assert reqs[0].needs_review is True
    assert "shopify" in reqs[0].verification_flag.lower()
    assert summary.flagged_for_review_count == 1


def test_conflict_radar_and_concrete_brief_propagation():
    raw = (
        "Build a custom multi-vendor marketplace with live Stripe Connect payouts, "
        "real-time inventory sync, and zero monthly hosting fees. "
        "Budget is $500 and launch in 5 days, or maybe next quarter if needed."
    )
    payload = AIAnalysisPayload(
        project_title="Multi-Vendor Marketplace",
        requirements=[
            AIExtractedRequirement(
                title="Budget $500",
                category="other",  # Even if mis-categorized, concrete budget should propagate!
                classification="CONFIRMED",
                evidence_quote="Budget is $500",
                rationale="Explicit budget stated.",
                uncertainty_reason="",
            ),
            AIExtractedRequirement(
                title="Multi-vendor marketplace",
                category="project_description",
                classification="CONFIRMED",
                evidence_quote="custom multi-vendor marketplace",
                rationale="Explicit project.",
                uncertainty_reason="",
            ),
        ],
        brief=AIProjectBrief(
            project_overview="Custom multi-vendor marketplace.",
            confirmed_scope=["Multi-vendor marketplace"],
            features=["Stripe Connect payouts"],
            deliverables=["Multi-vendor marketplace"],
            timeline="To be confirmed",
            budget="To be confirmed",  # Should propagate from verified CONFIRMED requirement!
            responsibilities=["To be confirmed"],
            technical_constraints=["To be confirmed"],
            acceptance_criteria=["To be confirmed"],
        ),
        deliverables=[
            AIDeliverableItem(title="Multi-vendor marketplace", evidence_quote="custom multi-vendor marketplace")
        ],
        clarification_questions=[],
        risk_alerts=[
            AIScopeRiskAlert(
                severity="HIGH",
                category="feasibility",
                title="Custom ERP sync risk",
                description="Live inventory sync adds backend effort.",
                evidence_quotes=["real-time inventory sync"],
                recommendation="Clarify warehouse API.",
            )
        ],
    )

    _, _, _, risk_alerts, brief, _, _ = verify_and_build_outputs("id-3", raw, payload)
    assert brief.budget == "$500"
    categories = {a.category for a in risk_alerts}
    assert "budget_mismatch" in categories
    assert "timeline_mismatch" in categories
    assert "contradiction" in categories


def test_pii_redaction_masks_before_ai_and_restores_quotes():
    raw = "Contact jane@bakery.com or 555-234-5678 for menu PDF. Key is sk-test1234567890."
    masked, restore_map, summary = redact_pii_for_ai(raw)
    assert "jane@bakery.com" not in masked
    assert "555-234-5678" not in masked
    assert "sk-test1234567890" not in masked
    assert "[EMAIL_1]" in masked
    assert "[PHONE_1]" in masked
    assert "[SECRET_1]" in masked
    assert summary.items_masked == 3

    payload = AIAnalysisPayload(
        project_title="Bakery Menu",
        requirements=[
            AIExtractedRequirement(
                title="Contact email jane@bakery.com",
                category="responsibility",
                classification="CONFIRMED",
                evidence_quote="Contact [EMAIL_1]",
                rationale="Contact provided.",
                uncertainty_reason="",
            )
        ],
        brief=AIProjectBrief(
            project_overview="Menu site.",
            confirmed_scope=["Menu PDF"],
            features=["To be confirmed"],
            deliverables=["Menu PDF"],
            timeline="To be confirmed",
            budget="To be confirmed",
            responsibilities=["Coordinate with [EMAIL_1]"],
            technical_constraints=["To be confirmed"],
            acceptance_criteria=["To be confirmed"],
        ),
        deliverables=[],
        clarification_questions=[],
        risk_alerts=[],
    )
    restore_payload_pii(payload, restore_map)
    assert payload.requirements[0].evidence_quote == "Contact jane@bakery.com"
    assert locate_quote_spans(raw, payload.requirements[0].evidence_quote)[0] is True
