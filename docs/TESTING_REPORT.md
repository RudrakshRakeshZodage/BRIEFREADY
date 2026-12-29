# BriefReady — Testing & Reliability Report

All results documented below reflect actual test executions observed against the final codebase.

---

## 1. Automated Unit & API Integration Tests (`pytest`)

Command executed in `backend/`:
```powershell
python -m pytest -v
```

**Observed Result:** `8 passed in 1.82s`

| Test Suite | Test Case | Scope Verified | Status |
| --- | --- | --- | --- |
| `tests/test_verifier.py` | `test_locate_quote_spans_exact_and_normalized` | Exact substring matching, smart-quote/whitespace normalization, source `[start, end]` span alignment | PASSED |
| `tests/test_verifier.py` | `test_unverified_confirmed_claim_is_downgraded_and_flagged` | Automatic downgrade of unquoted/hallucinated `CONFIRMED` items to `UNCLEAR`, vague timeline downgrade, confirmed-only deliverables filter, deterministic `"To be confirmed"` brief enforcement | PASSED |
| `tests/test_verifier.py` | `test_overreach_flags_invented_tech_even_when_quote_exists` | Flags `POSSIBLE_OVERREACH` when a `CONFIRMED` title injects specific tech (e.g. `Shopify`) absent from the client request | PASSED |
| `tests/test_verifier.py` | `test_conflict_radar_and_concrete_brief_propagation` | Deterministic budget/timeline/contradiction alerts + concrete currency propagation even when categorized under `other` | PASSED |
| `tests/test_verifier.py` | `test_pii_redaction_masks_before_ai_and_restores_quotes` | Pre-AI masking of emails, phone numbers, and API tokens (`[SECRET_1]` kept masked; `[EMAIL_1]`/`[PHONE_1]` restored locally for exact verbatim quote verification) | PASSED |
| `tests/test_api.py` | `test_health_and_validation` | `GET /api/health` SQLite + Groq checks; `422` for empty/under-10-char requests; `413` for `>15,000` char input | PASSED |
| `tests/test_api.py` | `test_end_to_end_sqlite_cache_edits_and_followup_v2` | `POST /api/analyze`, SQLite hash cache hit + `bypass_cache`, `POST /api/analyses/{id}/follow-up` (`v1 -> v2`), `PATCH` deliverables/brief, SQLite reload, and `DELETE` | PASSED |
| `tests/test_api.py` | `test_fallback_model_and_rate_limit_error_handling` | Automatic failover from `openai/gpt-oss-120b` to `openai/gpt-oss-20b` on `429`; graceful `429` + `Retry-After` propagation when all models are rate-limited | PASSED |

---

## 2. Frontend Production Build Check

Command executed in `frontend/`:
```powershell
npm run build
```

**Observed Result:**
- `vite v6.4.6 building for production...`
- `1590 modules transformed`
- `dist/index.html 0.87 kB | gzip: 0.50 kB`
- `dist/assets/index--zzFCEc4.css 27.01 kB | gzip: 5.17 kB`
- `dist/assets/index-yCSOVMJI.js 232.36 kB | gzip: 66.32 kB`
- `✓ built in 9.39s`

---

## 3. Live 10-Case End-to-End Evaluation (FastAPI + SQLite + Groq API)

Executed via `backend/tests/run_e2e_10_cases.py` against live FastAPI `TestClient`, live SQLite, deterministic Python verifier, and live Groq Cloud API (`openai/gpt-oss-120b` primary with automatic `openai/gpt-oss-20b` failover on 429 rate limits). Raw machine log saved in `backend/tests/last_e2e_results.json`.

| # | Scenario | Chars | Model Used | Fallback | Latency (ms) | Confirmed / Unclear / Missing | Verified Quotes | Downgraded / Flagged | Deliverables | Questions |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Complete project request | 473 | `openai/gpt-oss-120b` | No | 3,655 | 12 / 1 / 5 | 12/13 (92.3%) | 1 / 1 | 4 | 5 |
| 2 | Extremely vague request | 165 | `openai/gpt-oss-120b` | No | 2,279 | 0 / 3 / 7 | 3/3 (100.0%) | 0 / 0 | 0 | 9 |
| 3 | Request without a deadline | 216 | `openai/gpt-oss-20b` | Yes (on 429) | 4,732 | 7 / 0 / 3 | 7/7 (100.0%) | 0 / 0 | 1 | 6 |
| 4 | Request without a budget | 237 | `openai/gpt-oss-120b` | No | 1,763 | 6 / 0 / 3 | 6/6 (100.0%) | 0 / 0 | 3 | 3 |
| 5 | Request with ambiguous language | 169 | `openai/gpt-oss-120b` | No | 2,597 | 1 / 5 / 4 | 6/6 (100.0%) | 0 / 0 | 2 | 8 |
| 6 | Request with conflicting requirements | 263 | `openai/gpt-oss-120b` | No | 2,591 | 5 / 1 / 4 | 6/6 (100.0%) | 0 / 0 | 1 | 5 |
| 7 | Request with multiple deliverables | 289 | `openai/gpt-oss-20b` | Yes (on 429) | 5,040 | 7 / 0 / 4 | 7/7 (100.0%) | 0 / 0 | 6 | 5 |
| 8 | Request with technical constraints | 260 | `openai/gpt-oss-120b` | No | 2,267 | 7 / 0 / 5 | 7/7 (100.0%) | 0 / 0 | 2 | 5 |
| 9 | Very short request | 58 | `openai/gpt-oss-120b` | No | 2,630 | 2 / 1 / 6 | 3/3 (100.0%) | 0 / 0 | 0 | 7 |
| 10 | Long project description | 1,554 | `openai/gpt-oss-120b` | No | 13,332 | 9 / 1 / 5 | 10/10 (100.0%) | 0 / 0 | 7 | 6 |

---

## 4. Live Groq Verification of Post-Upgrade Capabilities

Verified against the upgraded pipeline (`openai/gpt-oss-120b` + SQLite + `verifier.py`):

1. **Case 1 Brief Propagation Fix:** Input with `"launching by July 10, 2026"` and `"fixed budget of $3,200 USD"` verified `quote_rate = 100.0%` (`2,007 ms`) and propagated `timeline = "July 10, 2026"` and `budget = "$3,200 USD"` cleanly into `ProjectBrief`.
2. **Scope Risk & Contradiction Radar:** Conflicting e-commerce input (`$500`, `5 days, or maybe next quarter`, `Stripe Connect`, `ERP`, `zero ongoing server maintenance fees`) surfaced 5 verified alerts across `timeline_mismatch`, `contradiction`, and `budget_mismatch` (`2,940 ms`).
3. **Reversible PII Shield + SQLite Hash Cache:** Request containing `EMAIL` + `PHONE` masked `2` items before calling Groq (`masked_types=['EMAIL', 'PHONE']`, `2,520 ms`), and the repeat submission returned a verified SQLite cache hit in `12 ms` (`cached=True`).
4. **Closed-Loop Client Reply (`v1 -> v2`):** Submitting a client follow-up reply (`"We want to launch by June 20, 2026 and budget is $1,800 USD..."`) updated the SQLite session to `version = 2` (`1,433 ms`), flipped `timeline` to `"June 20, 2026"` and `budget` to `"$1,800 USD"`, and recorded 2 revision snapshots.

---

## 5. Bugs Discovered & Fixed During Development

1. **Schema Builder Stripping `"title"` Property Keys (`groq_client.py`):** Fixed `_inline_and_strictify_schema` to preserve property keys inside `"properties"` dicts.
2. **`openai/gpt-oss-20b` `json_validate_failed` Resilience (`groq_client.py`):** Added 3-tier schema fallback (`strict: True` → `strict: False` → `json_object` + Pydantic validation).
3. **LLM Quote Splicing Across Conjoined Lists (`groq_client.py`):** Added explicit non-splicing prompt rule for multi-item clauses (`"menu and contact page"`).
4. **SQLite Migration Order (`database.py`):** Moved `CREATE INDEX IF NOT EXISTS idx_analyses_hash` after `_migrate_columns` so existing SQLite databases upgrade cleanly without `OperationalError`.
5. **Tailwind v3 Backdrop Class (`SavedSessionsPanel.jsx`):** Replaced `backdrop-blur-xs` with `backdrop-blur-sm`.

---

## 6. Verification Scope & Limitations

- Automated backend tests (`pytest`: 8/8), frontend production build (`vite build`), and live Groq integration checks passed after all code changes.
- Both live development servers (`uvicorn` on `127.0.0.1:8000` and `vite` on `127.0.0.1:5173`) were started outside the sandbox.
- Interactive browser UI click-through could not be executed automatically in this session because Chrome DevTools remote debugging was not enabled on the host and unsandboxed Playwright automation was declined.
