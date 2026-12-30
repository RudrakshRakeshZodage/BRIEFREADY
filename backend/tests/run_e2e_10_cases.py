"""
Live 10-case end-to-end test suite exercising the real FastAPI app, SQLite database,
Groq API (openai/gpt-oss-120b), and deterministic Python verifier.

Run from backend/:
    python tests/run_e2e_10_cases.py
"""

import json
from pathlib import Path
import sys
import tempfile
import time

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.config import Settings
from app.main import create_app


TEST_CASES = [
    {
        "id": 1,
        "category": "Complete project request",
        "raw_text": (
            "Hi! We need a marketing website for Verde Roasters launching by July 10, 2026 with a fixed budget of $3,200 USD. "
            "Required pages: Home page, Menu & Beans catalog page, Wholesale Inquiry form page, and Contact page with embedded map. "
            "We will supply all copy, logo files, and photography by June 15. "
            "Must be built with React and hosted on Vercel using HTTPS. "
            "Acceptance criteria: passes mobile Chrome and desktop Safari QA checks and achieves form email delivery confirmation."
        ),
    },
    {
        "id": 2,
        "category": "Extremely vague request",
        "raw_text": (
            "Hey, we need a cool digital presence for our startup so investors take us seriously. "
            "Make it look premium and handle whatever users expect nowadays. Let's talk soon."
        ),
    },
    {
        "id": 3,
        "category": "Request without a deadline",
        "raw_text": (
            "Looking to build an internal equipment checkout tracker for our 12-person studio. "
            "Budget is capped at $2,500. Needs staff login, item borrow/return log, and CSV export. "
            "We have a PostgreSQL instance ready on Railway."
        ),
    },
    {
        "id": 4,
        "category": "Request without a budget",
        "raw_text": (
            "We need a patient intake portal for our physiotherapy clinic ready by August 1, 2026. "
            "Deliverables: intake questionnaire form, appointment request calendar, and automated confirmation emails. "
            "Clinic staff will provide all form questions."
        ),
    },
    {
        "id": 5,
        "category": "Request with ambiguous language",
        "raw_text": (
            "Build a modern website for our restaurant. We need a menu and contact page. "
            "Make it super clean, Apple-like, mobile-friendly, and launch ASAP with room for extras later."
        ),
    },
    {
        "id": 6,
        "category": "Request with conflicting requirements",
        "raw_text": (
            "We want a completely custom-built multi-vendor marketplace with live Stripe Connect payouts, "
            "real-time inventory sync, and zero monthly hosting or maintenance fees. "
            "Total budget is $500 and we need full launch in 5 days, though maybe next quarter works if needed."
        ),
    },
    {
        "id": 7,
        "category": "Request with multiple deliverables",
        "raw_text": (
            "Need a full product launch package for FinPulse: "
            "1) Public landing page with pricing table, "
            "2) Interactive ROI calculator widget, "
            "3) Authenticated customer onboarding checklist portal, "
            "4) Admin CSV report exporter, and "
            "5) Documentation handoff guide. "
            "Target delivery: 6 weeks from kickoff."
        ),
    },
    {
        "id": 8,
        "category": "Request with technical constraints",
        "raw_text": (
            "Build a HIPAA-conscious clinic scheduling API and React dashboard. "
            "Backend must run on Python FastAPI with SQLite or PostgreSQL, no third-party analytics trackers, "
            "WCAG AA color contrast compliance, and deployment inside our private Docker Compose environment."
        ),
    },
    {
        "id": 9,
        "category": "Very short request",
        "raw_text": "Need an invoice generator web app for freelancers quickly.",
    },
    {
        "id": 10,
        "category": "Long project description",
        "raw_text": (
            "Hello team,\n\n"
            "We operate a regional boutique bookstore chain with four physical locations and are finally moving "
            "our community events and local pickup catalog online. Right now customers call each store separately "
            "to check stock or RSVP for author readings, which creates constant phone overload for our floor staff.\n\n"
            "For Phase 1, we want a unified web storefront and events hub. Confirmed pages we definitely need are: "
            "an Events Calendar page showing upcoming author talks by store branch, an RSVP registration form for each event "
            "that sends confirmation emails, a Featured Staff Picks catalog page organized by genre, a Store Locations & Hours page, "
            "and a simple Staff Admin view where managers can publish new events and update featured books without touching code.\n\n"
            "Our marketing coordinator will write all book blurbs and upload event banners. We already own our domain on Cloudflare "
            "and prefer hosting on Vercel or Render so costs stay predictable. We are targeting a soft launch before our autumn "
            "literary festival in October, though exact launch week depends on staff training availability.\n\n"
            "Budget has not been formally approved by the owners yet, so please give us clear options or highlight what drives cost. "
            "Also note we are not doing full online credit card shipping checkout in Phase 1 — only in-store pickup reservations.\n\n"
            "Before signing off, we want every form tested across desktop and mobile browsers and a 30-minute recorded training walkthrough "
            "for our four store managers. Let us know what else you need from us to finalize the scope!"
        ),
    },
]


def main() -> None:
    with tempfile.TemporaryDirectory() as tmp_dir:
        db_path = Path(tmp_dir) / "e2e_test.db"
        settings = Settings(
            SQLITE_DB_PATH=str(db_path),
            RATE_LIMIT_RPM=60,
        )
        if not settings.groq_api_key.strip():
            raise RuntimeError("GROQ_API_KEY is not set in environment; cannot run live E2E test.")

        app = create_app(settings_override=settings)
        client = TestClient(app)

        health = client.get("/api/health")
        assert health.status_code == 200, f"Health check failed: {health.text}"
        print("Health:", health.json())

        reg = client.post(
            "/api/auth/register",
            json={
                "email": "e2e-runner@briefready.test",
                "password": "E2ERunnerPassword123",
                "full_name": "E2E Suite",
            },
        )
        assert reg.status_code == 201, f"E2E user registration failed: {reg.text}"
        headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}

        results_log = []
        for idx, case in enumerate(TEST_CASES):
            if idx > 0:
                # Pace requests to stay safely under Groq's 10 RPM / 8,000 TPM free-tier limits
                time.sleep(12.0)

            print(f"\n[{case['id']}/10] Running: {case['category']}...")
            resp = client.post(
                "/api/analyze",
                headers=headers,
                json={"raw_text": case["raw_text"], "save_to_history": True},
            )
            if resp.status_code == 429:
                wait_s = int(resp.headers.get("retry-after", "15")) + 2
                print(f"  Rate limited; sleeping {wait_s}s and retrying...")
                time.sleep(wait_s)
                resp = client.post(
                    "/api/analyze",
                    headers=headers,
                    json={"raw_text": case["raw_text"], "save_to_history": True},
                )

            assert resp.status_code == 200, f"Case {case['id']} failed ({resp.status_code}): {resp.text}"
            data = resp.json()
            summary = data["verification_summary"]
            brief = data["brief"]

            # Verify quote integrity invariants
            for req in data["requirements"]:
                if req["classification"] == "CONFIRMED":
                    assert req["quote_verified"] is True, (
                        f"Case {case['id']} leaked unverified CONFIRMED requirement: {req['title']}"
                    )

            # Verify SQLite persistence round-trip
            fetched = client.get(f"/api/analyses/{data['id']}", headers=headers)
            assert fetched.status_code == 200

            record = {
                "id": case["id"],
                "category": case["category"],
                "char_count": data["meta"]["char_count"],
                "model_used": data["meta"]["model_used"],
                "fallback_used": data["meta"]["fallback_used"],
                "latency_ms": data["meta"]["latency_ms"],
                "confirmed_count": summary["confirmed_count"],
                "unclear_count": summary["unclear_count"],
                "missing_count": summary["missing_count"],
                "verified_quotes": f"{summary['verified_quotes_count']}/{summary['quoted_requirements_count']}",
                "quote_verification_rate": summary["quote_verification_rate"],
                "downgraded_count": summary["unverified_downgraded_count"],
                "flagged_for_review_count": summary["flagged_for_review_count"],
                "scoping_coverage_pct": summary["scoping_coverage_pct"],
                "deliverables_count": len(data["deliverables"]),
                "questions_count": len(data["clarification_questions"]),
                "brief_timeline": brief["timeline"],
                "brief_budget": brief["budget"],
                "sample_confirmed": [r["title"] for r in data["requirements"] if r["classification"] == "CONFIRMED"][:4],
                "sample_unclear": [r["title"] for r in data["requirements"] if r["classification"] == "UNCLEAR"][:3],
                "sample_missing": [r["title"] for r in data["requirements"] if r["classification"] == "MISSING"][:3],
                "top_question": data["clarification_questions"][0]["question"] if data["clarification_questions"] else "",
            }
            results_log.append(record)
            print(
                f"  Done in {record['latency_ms']}ms | model={record['model_used']} | "
                f"C={record['confirmed_count']} U={record['unclear_count']} M={record['missing_count']} | "
                f"QuoteRate={record['quote_verification_rate']}% | Downgraded={record['downgraded_count']}"
            )

        # Verify SQLite list count and edit mutation on Case 1
        listed = client.get("/api/analyses", headers=headers).json()
        assert len(listed) == 10, f"Expected 10 SQLite sessions, got {len(listed)}"

        out_path = Path(__file__).resolve().parent / "last_e2e_results.json"
        out_path.write_text(json.dumps(results_log, indent=2), encoding="utf-8")
        print(f"\nAll 10 live E2E cases passed and saved to {out_path}")


if __name__ == "__main__":
    main()
