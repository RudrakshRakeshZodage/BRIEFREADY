"""FastAPI integration tests covering validation, SQLite persistence, human review, and error handling."""

import json
from pathlib import Path
from types import SimpleNamespace

from fastapi.testclient import TestClient
from groq import RateLimitError
import httpx

from app.config import Settings
from app.main import create_app


class _StubCompletions:
    def __init__(self, mode: str = "ok") -> None:
        self.mode = mode
        self.calls = 0

    def create(self, **kwargs):
        self.calls += 1
        if self.mode == "rate_limit":
            req = httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")
            resp = httpx.Response(429, headers={"retry-after": "7"}, request=req)
            raise RateLimitError("Rate limit exceeded", response=resp, body=None)

        if self.mode == "fallback_after_first" and self.calls == 1:
            req = httpx.Request("POST", "https://api.groq.com/openai/v1/chat/completions")
            resp = httpx.Response(429, headers={"retry-after": "5"}, request=req)
            raise RateLimitError("Primary limit reached", response=resp, body=None)

        payload = {
            "project_title": "Restaurant Website",
            "requirements": [
                {
                    "title": "Restaurant website",
                    "category": "project_description",
                    "classification": "CONFIRMED",
                    "evidence_quote": "website for our restaurant",
                    "rationale": "Explicitly requested.",
                    "uncertainty_reason": "",
                },
                {
                    "title": "Menu page",
                    "category": "page_or_module",
                    "classification": "CONFIRMED",
                    "evidence_quote": "menu",
                    "rationale": "Explicitly listed.",
                    "uncertainty_reason": "",
                },
                {
                    "title": "Contact page",
                    "category": "page_or_module",
                    "classification": "CONFIRMED",
                    "evidence_quote": "contact page",
                    "rationale": "Explicitly listed.",
                    "uncertainty_reason": "",
                },
                {
                    "title": "Modern design",
                    "category": "other",
                    "classification": "UNCLEAR",
                    "evidence_quote": "modern website",
                    "rationale": "Subjective visual aesthetic.",
                    "uncertainty_reason": "No brand guidelines or references provided.",
                },
                {
                    "title": "ASAP launch",
                    "category": "timeline",
                    "classification": "UNCLEAR",
                    "evidence_quote": "Launch ASAP",
                    "rationale": "Urgent but lacks target date.",
                    "uncertainty_reason": "No specific launch date or deadline.",
                },
                {
                    "title": "Budget",
                    "category": "budget",
                    "classification": "MISSING",
                    "evidence_quote": "",
                    "rationale": "Not mentioned.",
                    "uncertainty_reason": "No budget or pricing expectation stated.",
                },
            ],
            "brief": {
                "project_overview": "Website for a restaurant featuring menu and contact pages.",
                "confirmed_scope": ["Restaurant website", "Menu page", "Contact page"],
                "features": ["Menu display", "Contact information"],
                "deliverables": ["Menu page", "Contact page"],
                "timeline": "To be confirmed",
                "budget": "To be confirmed",
                "responsibilities": ["To be confirmed"],
                "technical_constraints": ["To be confirmed"],
                "acceptance_criteria": ["To be confirmed"],
            },
            "deliverables": [
                {"title": "Menu page", "evidence_quote": "menu"},
                {"title": "Contact page", "evidence_quote": "contact page"},
            ],
            "clarification_questions": [
                {
                    "priority": "CRITICAL",
                    "question": "What exact launch date are you targeting?",
                    "linked_gap": "ASAP launch",
                    "why_it_matters": "Determines delivery schedule and feasibility.",
                },
                {
                    "priority": "HIGH",
                    "question": "What is your allocated budget range?",
                    "linked_gap": "Budget",
                    "why_it_matters": "Aligns scope with cost.",
                },
            ],
        }
        return SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps(payload)))]
        )


class _StubGroqSDK:
    def __init__(self, mode: str = "ok") -> None:
        self.chat = SimpleNamespace(completions=_StubCompletions(mode=mode))


def _make_client(tmp_path: Path, mode: str = "ok", rate_limit_rpm: int = 20) -> TestClient:
    settings = Settings(
        GROQ_API_KEY="gsk_test_dummy",
        SQLITE_DB_PATH=str(tmp_path / "test.db"),
        RATE_LIMIT_RPM=rate_limit_rpm,
    )
    app = create_app(settings_override=settings, groq_sdk_override=_StubGroqSDK(mode=mode))
    return TestClient(app)


def test_health_and_validation(tmp_path: Path):
    client = _make_client(tmp_path)
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["database_connected"] is True
    assert data["groq_configured"] is True

    empty_resp = client.post("/api/analyze", json={"raw_text": "   "})
    assert empty_resp.status_code == 422

    short_resp = client.post("/api/analyze", json={"raw_text": "hi"})
    assert short_resp.status_code == 422

    long_resp = client.post("/api/analyze", json={"raw_text": "a" * 15001})
    assert long_resp.status_code == 413


def test_end_to_end_sqlite_persistence_and_edits(tmp_path: Path):
    client = _make_client(tmp_path)
    sample = "Build a modern website for our restaurant. We need a menu and contact page. Launch ASAP."

    res = client.post("/api/analyze", json={"raw_text": sample})
    assert res.status_code == 200
    body = res.json()
    analysis_id = body["id"]
    assert body["verification_summary"]["confirmed_count"] == 3
    assert body["verification_summary"]["unclear_count"] == 2
    assert body["verification_summary"]["missing_count"] == 1
    assert body["brief"]["timeline"] == "To be confirmed"
    assert body["brief"]["budget"] == "To be confirmed"
    assert len(body["deliverables"]) == 2

    # Listed in SQLite history
    listed = client.get("/api/analyses").json()
    assert len(listed) == 1
    assert listed[0]["id"] == analysis_id

    # Update deliverable checkbox + note in SQLite
    del_id = body["deliverables"][0]["id"]
    patch_del = client.patch(
        f"/api/analyses/{analysis_id}/deliverables/{del_id}",
        json={"completed": True, "notes": "Waiting on final PDF menu"},
    )
    assert patch_del.status_code == 200
    assert patch_del.json()["completed"] is True
    assert patch_del.json()["notes"] == "Waiting on final PDF menu"

    # Update brief in SQLite
    updated_brief = body["brief"]
    updated_brief["timeline"] = "Target launch May 20 after menu review"
    patch_brief = client.patch(f"/api/analyses/{analysis_id}/brief", json=updated_brief)
    assert patch_brief.status_code == 200
    assert patch_brief.json()["timeline"] == "Target launch May 20 after menu review"

    # Reclassify a requirement in SQLite and verify summary updates
    unclear_req = next(r for r in body["requirements"] if r["classification"] == "UNCLEAR")
    patch_req = client.patch(
        f"/api/analyses/{analysis_id}/requirements/{unclear_req['id']}",
        json={"classification": "CONFIRMED", "human_reviewed": True, "review_note": "Client confirmed via call"},
    )
    assert patch_req.status_code == 200
    assert patch_req.json()["requirement"]["human_reviewed"] is True
    assert patch_req.json()["verification_summary"]["confirmed_count"] == 4

    # Reload full analysis from SQLite and verify all mutations persisted
    reloaded = client.get(f"/api/analyses/{analysis_id}").json()
    assert reloaded["brief"]["timeline"] == "Target launch May 20 after menu review"
    assert reloaded["deliverables"][0]["completed"] is True
    assert reloaded["verification_summary"]["confirmed_count"] == 4

    # Delete session
    del_res = client.delete(f"/api/analyses/{analysis_id}")
    assert del_res.status_code == 200
    assert client.get(f"/api/analyses/{analysis_id}").status_code == 404


def test_fallback_model_and_rate_limit_error_handling(tmp_path: Path):
    fallback_client = _make_client(tmp_path, mode="fallback_after_first")
    res = fallback_client.post(
        "/api/analyze",
        json={"raw_text": "Build a modern website for our restaurant. We need a menu and contact page. Launch ASAP."},
    )
    assert res.status_code == 200
    assert res.json()["meta"]["fallback_used"] is True
    assert res.json()["meta"]["model_used"] == "openai/gpt-oss-20b"

    rl_client = _make_client(tmp_path, mode="rate_limit")
    rl_res = rl_client.post(
        "/api/analyze",
        json={"raw_text": "Build a modern website for our restaurant. We need a menu and contact page."},
    )
    assert rl_res.status_code == 429
    assert rl_res.headers.get("retry-after") == "7"
