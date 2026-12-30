# BriefReady — Evidence-Backed AI Project Scoping Assistant

> **Quote what's confirmed. Flag what's missing.**

BriefReady turns informal, ambiguous client emails, WhatsApp chats, and Slack messages into structured, editable project briefs—where every confirmed requirement is verified against an exact verbatim quote in the original request, and unresolved fields are deterministically marked **`To be confirmed`**.

---

## Core Architecture

- **Frontend:** React + Vite + Tailwind CSS (`frontend/`) — ready for Vercel
- **Backend:** Python + FastAPI + Pydantic v2 (`backend/`) — ready for Render
- **Persistence:** SQLite (`backend/data/briefready.db`) storing saved scoping sessions, brief edits, deliverables checklists, human requirement reviews, and clarification question status
- **AI Inference:** Groq Cloud API (`openai/gpt-oss-120b` primary with strict `json_schema` Structured Outputs; `openai/gpt-oss-20b` fallback)
- **Deterministic Verification Layer (`backend/app/verifier.py`):**
  - Verifies exact & whitespace/punctuation-normalized quote spans (`[start, end]` offsets)
  - Automatically downgrades unverified `CONFIRMED` claims to `UNCLEAR`
  - Flags questionable interpretations (subjective buzzwords like `ASAP`/`modern` or injected technologies/numbers absent from the source quote)
  - Enforces confirmed-only Project Brief sections & Deliverables Checklist (`To be confirmed` fallback)

---

## Project Structure

```
BRIEFREADY/
├── backend/
│   ├── app/
│   │   ├── analyzer.py        # End-to-end scoping pipeline
│   │   ├── config.py          # Typed settings from environment variables
│   │   ├── database.py        # SQLite schema & CRUD repository
│   │   ├── groq_client.py     # Groq strict json_schema client + 429/fallback handling
│   │   ├── main.py            # FastAPI app, CORS, rate limiter, REST endpoints
│   │   ├── models.py          # Pydantic v2 schemas
│   │   ├── rate_limiter.py    # Sliding-window IP rate limiter
│   │   ├── sanitizer.py       # Input validation, control-char stripping, privacy hints
│   │   └── verifier.py        # Deterministic quote & interpretation verifier
│   ├── tests/
│   │   ├── test_verifier.py   # Deterministic verification unit tests
│   │   ├── test_api.py        # FastAPI + SQLite integration tests
│   │   └── run_e2e_10_cases.py# 10-case live Groq + SQLite E2E test harness
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/client.js
│   │   ├── components/        # LandingHero, RequestInputPanel, SplitEvidenceWorkspace, ProjectBriefEditor, DeliverablesChecklist, ClarificationQuestions, SavedSessionsPanel
│   │   ├── data/sampleRequests.js
│   │   └── utils/formatters.js
│   ├── .env.example
│   ├── package.json
│   └── vercel.json
├── docs/
│   ├── DEPLOYMENT.md
│   ├── ROUND2_SUBMISSION.md
│   └── TESTING_REPORT.md
├── render.yaml
└── README.md
```

---

## Quick Start (Local Development)

### Prerequisites
- Python 3.11+
- Node.js 20+ & npm
- A Groq API key (`GROQ_API_KEY`)

### 1. Backend Setup (FastAPI + SQLite)

```powershell
cd backend
copy .env.example .env
# Edit backend/.env and set GROQ_API_KEY=your_actual_key
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Verify the API health check:
- `GET http://localhost:8000/api/health`
- Interactive OpenAPI docs: `http://localhost:8000/docs`

### 2. Frontend Setup (React + Vite + Tailwind)

```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests to `http://127.0.0.1:8000` during local development.

---

## API Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Health status, Groq configuration check, and SQLite connection count |
| `POST` | `/api/analyze` | Validate input, call Groq strict JSON extraction, run deterministic verifier, save to SQLite |
| `GET` | `/api/analyses` | List saved scoping sessions from SQLite |
| `GET` | `/api/analyses/{id}` | Retrieve a full saved scoping session |
| `PATCH` | `/api/analyses/{id}/brief` | Save user edits to the structured Project Brief |
| `PATCH` | `/api/analyses/{id}/deliverables/{deliverable_id}` | Toggle deliverable completion and save notes |
| `PATCH` | `/api/analyses/{id}/requirements/{requirement_id}` | Reclassify requirement or mark human-reviewed |
| `PATCH` | `/api/analyses/{id}/questions/{question_id}` | Mark clarification question answered/open |
| `DELETE` | `/api/analyses/{id}` | Delete a saved scoping session from SQLite |

---

## Security & Privacy Disclosure

- **External AI Processing:** Client request text is transmitted over HTTPS to the **Groq API** (`openai/gpt-oss-120b` / `openai/gpt-oss-20b`) for analysis. Users are advised to redact passwords, API tokens, and sensitive personal details before submitting.
- **API Key Isolation:** `GROQ_API_KEY` stays strictly in backend environment variables and is never bundled or sent to the browser.
- **Local Workspace Control:** Scoping sessions are saved in local SQLite (`SQLITE_DB_PATH`) so brief edits and checklists persist, and users can uncheck saving (transient mode) or delete any session at any time.
- **Input & Abuse Guards:** Enforces 10–15,000 character bounds, 64 KB body size cap, control-character sanitization, strict CORS origins, and per-IP sliding-window rate limiting.



cd d:\Rudraksh\College\app\BRIEFREADY\frontend
npm run dev -- --host 127.0.0.1 --port 5173

cd d:\Rudraksh\College\app\BRIEFREADY\backend
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
