"""Unit tests for deterministic Python evidence verification and brief enforcement."""

from app.models import (
    AIAnalysisPayload,
    AIClarificationQuestion,
    AIDeliverableItem,
    AIExtractedRequirement,
    AIProjectBrief,
)
from app.verifier import locate_quote_spans, verify_and_build_outputs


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
                evidence_quote="checkout with Stripe",  # Not in raw_text!
                rationale="Inferred from order form.",
                uncertainty_reason="",
            ),
            AIExtractedRequirement(
                title="Launch ASAP",
                category="timeline",
                classification="CONFIRMED",
                evidence_quote="Build a website",  # No concrete date!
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
            budget="$2,000",  # Not confirmed!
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
    )

    _, reqs, summary, brief, deliverables, questions = verify_and_build_outputs(
        "test-id", raw, payload
    )

    # First item remains CONFIRMED
    assert reqs[0].classification == "CONFIRMED"
    assert reqs[0].quote_verified is True
    assert reqs[0].verification_status == "VERIFIED"

    # Unquoted/hallucinated quote item must be downgraded from CONFIRMED -> UNCLEAR
    assert reqs[1].ai_classification == "CONFIRMED"
    assert reqs[1].classification == "UNCLEAR"
    assert reqs[1].quote_verified is False
    assert reqs[1].verification_status == "UNVERIFIED_QUOTE"
    assert reqs[1].needs_review is True

    # Vague/non-concrete timeline item must be downgraded -> UNCLEAR
    assert reqs[2].classification == "UNCLEAR"
    assert reqs[2].verification_status == "QUESTIONABLE_INTERPRETATION"
    assert reqs[2].needs_review is True

    # Deliverables checklist ONLY keeps verified confirmed item
    assert [d.title for d in deliverables] == ["Online order form"]

    # Brief deterministically enforces "To be confirmed" on unconfirmed timeline/budget/sections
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
    )

    _, reqs, summary, _, _, _ = verify_and_build_outputs("id-2", raw, payload)
    assert reqs[0].quote_verified is True
    assert reqs[0].verification_status == "POSSIBLE_OVERREACH"
    assert reqs[0].needs_review is True
    assert "shopify" in reqs[0].verification_flag.lower()
    assert summary.flagged_for_review_count == 1
