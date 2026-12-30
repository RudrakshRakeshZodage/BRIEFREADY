"""FastAPI integration tests covering validation, SQLite caching, follow-up v2 revisions, and error handling."""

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

        schema_name = kwargs.get("response_format", {}).get("json_schema", {}).get("name", "")
        if schema_name == "briefready_followup_resolution":
            followup_payload = {
                "summary_note": "Client confirmed June 20 launch, $1,800 budget, and photo ownership.",
                "new_requirements": [
                    {
                        "title": "Target launch June 20",
                        "category": "timeline",
                        "classification": "CONFIRMED",
                        "evidence_quote": "launch by June 20",
                        "rationale": "Explicit target date stated in follow-up reply.",
                        "uncertainty_reason": "",
                    },
                    {
                        "title": "Budget $1,800",
                        "category": "budget",
                        "classification": "CONFIRMED",
                        "evidence_quote": "budget is $1,800",
                        "rationale": "Explicit budget stated in follow-up reply.",
                        "uncertainty_reason": "",
                    },
                    {
                        "title": "Client supplies food photos",
                        "category": "responsibility",
                        "classification": "CONFIRMED",
                        "evidence_quote": "we will send all food photos",
                        "rationale": "Explicit content responsibility.",
                        "uncertainty_reason": "",
                    },
                ],
                "updated_timeline": "June 20",
                "updated_budget": "$1,800",
                "added_responsibilities": ["Client provides all food photos"],
                "added_technical_constraints": [],
                "added_acceptance_criteria": [],
                "new_deliverables": [],
                "resolved_question_keywords": ["launch", "deadline", "budget"],
                "remaining_questions": [],
            }
            return SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content=json.dumps(followup_payload)))]
            )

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
            "risk_alerts": [],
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


def _register_and_headers(
    client: TestClient,
    *,
    email: str = "alice@studio.com",
    password: str = "SecurePass123",
    full_name: str = "Alice Studio",
) -> dict:
    resp = client.post(
        "/api/auth/register",
        json={"email": email, "password": password, "full_name": full_name},
    )
    assert resp.status_code == 201, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_and_validation(tmp_path: Path):
    client = _make_client(tmp_path)
    root_resp = client.get("/")
    assert root_resp.status_code == 200
    assert root_resp.json()["status"] == "ok"

    head_resp = client.head("/api/health")
    assert head_resp.status_code == 200

    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["database_connected"] is True
    assert data["groq_configured"] is True

    # Unauthenticated calls to protected scoping routes must return 401
    assert client.get("/api/analyses").status_code == 401
    assert client.post("/api/analyze", json={"raw_text": "Build a website"}).status_code == 401

    headers = _register_and_headers(client)
    assert client.post("/api/analyze", headers=headers, json={"raw_text": "   "}).status_code == 422
    assert client.post("/api/analyze", headers=headers, json={"raw_text": "hi"}).status_code == 422
    assert client.post("/api/analyze", headers=headers, json={"raw_text": "a" * 15001}).status_code == 413


def test_end_to_end_sqlite_cache_edits_and_followup_v2(tmp_path: Path):
    client = _make_client(tmp_path)
    headers = _register_and_headers(client)
    sample = "Build a modern website for our restaurant. We need a menu and contact page. Launch ASAP."

    res = client.post("/api/analyze", headers=headers, json={"raw_text": sample})
    assert res.status_code == 200
    body = res.json()
    analysis_id = body["id"]
    assert body["version"] == 1
    assert body["meta"]["cached"] is False
    assert body["verification_summary"]["confirmed_count"] == 3
    assert body["brief"]["timeline"] == "To be confirmed"
    assert body["brief"]["budget"] == "To be confirmed"

    # Second identical request by the same user hits SQLite hash cache
    cached_res = client.post("/api/analyze", headers=headers, json={"raw_text": sample})
    assert cached_res.status_code == 200
    assert cached_res.json()["meta"]["cached"] is True
    assert cached_res.json()["id"] == analysis_id

    # Bypass cache creates a fresh analysis ID
    fresh_res = client.post("/api/analyze", headers=headers, json={"raw_text": sample, "bypass_cache": True})
    assert fresh_res.status_code == 200
    assert fresh_res.json()["meta"]["cached"] is False
    assert fresh_res.json()["id"] != analysis_id

    # Follow-up client reply advances original session from v1 -> v2
    followup = client.post(
        f"/api/analyses/{analysis_id}/follow-up",
        headers=headers,
        json={"reply_text": "We want to launch by June 20, budget is $1,800, and we will send all food photos."},
    )
    assert followup.status_code == 200
    v2 = followup.json()
    assert v2["version"] == 2
    assert v2["brief"]["timeline"] == "June 20"
    assert v2["brief"]["budget"] == "$1,800"
    assert "Client provides all food photos" in v2["brief"]["responsibilities"]
    assert len(v2["revisions"]) == 2
    assert all(q["resolved"] is True for q in v2["clarification_questions"])

    # Update deliverable checkbox + note in SQLite
    del_id = v2["deliverables"][0]["id"]
    patch_del = client.patch(
        f"/api/analyses/{analysis_id}/deliverables/{del_id}",
        headers=headers,
        json={"completed": True, "notes": "Waiting on final PDF menu"},
    )
    assert patch_del.status_code == 200
    assert patch_del.json()["completed"] is True

    # Reload from SQLite and verify v2 state persisted
    reloaded = client.get(f"/api/analyses/{analysis_id}", headers=headers).json()
    assert reloaded["version"] == 2
    assert reloaded["brief"]["budget"] == "$1,800"
    assert reloaded["deliverables"][0]["completed"] is True

    # Delete session
    assert client.delete(f"/api/analyses/{analysis_id}", headers=headers).status_code == 200
    assert client.get(f"/api/analyses/{analysis_id}", headers=headers).status_code == 404


def test_auth_lifecycle_and_private_session_isolation(tmp_path: Path):
    client = _make_client(tmp_path)

    # Validation & duplicate guards
    assert (
        client.post("/api/auth/register", json={"email": "bad-email", "password": "Password123"}).status_code
        == 422
    )
    assert (
        client.post("/api/auth/register", json={"email": "user@test.com", "password": "short"}).status_code
        == 422
    )

    alice_headers = _register_and_headers(
        client,
        email="Alice@Example.com",
        password="AliceSecret99",
        full_name="Alice Vance",
    )
    assert client.get("/api/auth/me", headers=alice_headers).json()["email"] == "alice@example.com"

    # Duplicate normalized email rejected
    dup = client.post(
        "/api/auth/register",
        json={"email": "alice@example.com", "password": "AnotherSecret99"},
    )
    assert dup.status_code == 409

    # Wrong password and unknown email rejected with 401
    assert (
        client.post("/api/auth/login", json={"email": "alice@example.com", "password": "wrong"}).status_code
        == 401
    )
    assert (
        client.post("/api/auth/login", json={"email": "nobody@example.com", "password": "wrong"}).status_code
        == 401
    )

    # Alice creates a scoping analysis
    sample = "Build a modern website for our restaurant. We need a menu and contact page. Launch ASAP."
    alice_res = client.post("/api/analyze", headers=alice_headers, json={"raw_text": sample})
    assert alice_res.status_code == 200
    alice_id = alice_res.json()["id"]
    assert len(client.get("/api/analyses", headers=alice_headers).json()) == 1

    # Bob signs up and must NEVER see, mutate, cache-hit, or delete Alice's session
    bob_headers = _register_and_headers(
        client,
        email="bob@example.com",
        password="BobSecret99",
        full_name="Bob Builder",
    )
    assert client.get("/api/analyses", headers=bob_headers).json() == []
    assert client.get(f"/api/analyses/{alice_id}", headers=bob_headers).status_code == 404
    assert (
        client.post(
            f"/api/analyses/{alice_id}/follow-up",
            headers=bob_headers,
            json={"reply_text": "Attempting cross-user follow-up update cleanly"},
        ).status_code
        == 404
    )
    assert (
        client.post(
            f"/api/analyses/{alice_id}/deliverables",
            headers=bob_headers,
            json={"title": "Unauthorized deliverable", "notes": ""},
        ).status_code
        == 404
    )
    assert client.delete(f"/api/analyses/{alice_id}", headers=bob_headers).status_code == 404

    # Identical request from Bob must NOT hit Alice's cached session
    bob_res = client.post("/api/analyze", headers=bob_headers, json={"raw_text": sample})
    assert bob_res.status_code == 200
    assert bob_res.json()["meta"]["cached"] is False
    assert bob_res.json()["id"] != alice_id

    # Alice logs out -> token is revoked in SQLite
    assert client.post("/api/auth/logout", headers=alice_headers).status_code == 200
    assert client.get("/api/auth/me", headers=alice_headers).status_code == 401
    assert client.get("/api/analyses", headers=alice_headers).status_code == 401

    # Alice logs back in -> still retains only Alice's private data
    login_resp = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "AliceSecret99"},
    )
    assert login_resp.status_code == 200
    new_alice_headers = {"Authorization": f"Bearer {login_resp.json()['access_token']}"}
    alice_list = client.get("/api/analyses", headers=new_alice_headers).json()
    assert [row["id"] for row in alice_list] == [alice_id]


def test_fallback_model_and_rate_limit_error_handling(tmp_path: Path):
    fallback_client = _make_client(tmp_path, mode="fallback_after_first")
    fb_headers = _register_and_headers(fallback_client, email="fb@test.com")
    res = fallback_client.post(
        "/api/analyze",
        headers=fb_headers,
        json={"raw_text": "Build a modern website for our restaurant. We need a menu and contact page. Launch ASAP."},
    )
    assert res.status_code == 200
    assert res.json()["meta"]["fallback_used"] is True
    assert res.json()["meta"]["model_used"] == "openai/gpt-oss-20b"

    rl_client = _make_client(tmp_path, mode="rate_limit")
    rl_headers = _register_and_headers(rl_client, email="rl@test.com")
    rl_res = rl_client.post(
        "/api/analyze",
        headers=rl_headers,
        json={"raw_text": "Build a modern website for our restaurant. We need a menu and contact page."},
    )
    assert rl_res.status_code == 429
    assert rl_res.headers.get("retry-after") == "7"
