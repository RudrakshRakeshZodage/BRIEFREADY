# BriefReady — Round 2 Hackathon Submission Summary

## 1. Product Overview

**BriefReady** is an **Evidence-Backed AI Project Scoping Assistant** built for solo freelancers and small development teams (1–5 developers) who receive informal, incomplete project requests via email, WhatsApp, or Slack.

- **Core Tagline:** *"Quote what's confirmed. Flag what's missing."*
- **Key Differentiator:** Pairs **3-way requirement classification** (`CONFIRMED` / `UNCLEAR` / `MISSING`) with a **deterministic Python quote verification layer**, **Scope Contradiction Radar**, **Pre-AI PII Redaction**, and **Closed-Loop `v1 → v2` Client Reply Resolution**, while strictly enforcing **`To be confirmed`** defaults so assumptions are never presented as facts.

---

## 2. Implemented Capabilities (End-to-End)

1. **Client Request Input + Reversible Privacy Shield (`RequestInputPanel.jsx` + `sanitizer.py`)**
   - Live character counter (`10–15,000` chars), inline validation, 5 sample requests, staged loading status, SQLite persistence toggle, and **Privacy Shield** that automatically masks emails, phone numbers, and secret tokens before sending text to Groq (and restores non-secret contact placeholders locally so verbatim quote matching still passes).
2. **Groq AI Structured Extraction + SQLite Hash Cache (`groq_client.py` + `database.py`)**
   - Single-pass extraction using `openai/gpt-oss-120b` (`json_schema` Strict Mode) with automatic failover to `openai/gpt-oss-20b`, `429 Retry-After` handling, `json_object` resilience, and SHA-256 SQLite hash caching (`<15ms` repeat lookup with optional `Re-run Fresh`).
3. **Deterministic Evidence Verification & Scope Conflict Radar (`verifier.py` + `ScopeRiskRadar.jsx`)**
   - Locates exact and whitespace/punctuation-normalized verbatim spans (`[start, end]` offsets) in the original text.
   - Automatically downgrades unquoted/unmatched `CONFIRMED` claims to `UNCLEAR` and flags subjective buzzwords or unstated tech/number overreach (`POSSIBLE_OVERREACH`, `QUESTIONABLE_INTERPRETATION`).
   - Detects critical budget/timeline/complexity mismatches and internal contradictions before quoting.
4. **Interactive Split-Pane Evidence Workspace (`SplitEvidenceWorkspace.jsx`)**
   - Left pane highlights exact source spans (`CONFIRMED` / `UNCLEAR` / Active Focus); clicking any requirement scrolls to and spotlights its verbatim quote.
   - Right pane supports category filtering, human reclassification, review notes, and 1-click **"Confirm & Push to Brief"**.
5. **Closed-Loop Client Reply Resolver (`FollowUpReplyPanel.jsx`)**
   - Paste a client's follow-up reply into any saved SQLite session to generate Revision `v2+`, upgrade `"To be confirmed"` fields using verified reply quotes, mark answered questions resolved, and display the Scope Readiness delta across versions.
6. **Editable Project Brief, Deliverables Checklist & Client Questions**
   - Editable brief with debounced SQLite auto-save, **`To be confirmed`** guards, **Copy Brief**, **Export `.md`**, and **Print / PDF** view.
   - Confirmed-only deliverables checklist with completion state and auto-saved delivery notes.
   - Prioritised `CRITICAL` / `HIGH` / `MEDIUM` clarification questions with **Copy Questions** and **Copy Polite Client Reply**.
7. **SQLite Scoping Workspace (`database.py` + `SavedSessionsPanel.jsx`)**
   - Persists sessions, revision history, edits, checklists, and review notes in `backend/data/briefready.db`, with safe additive schema migrations and session deletion.

---

## 3. Security & Privacy Practices Implemented

- `GROQ_API_KEY` kept strictly in backend environment variables (never exposed to browser).
- Optional **Privacy Shield** masking emails, phone numbers, and tokens before calling Groq.
- 64 KB HTTP body limit, 10–15,000 char bounds, control-character sanitization, strict CORS origins, and per-IP sliding-window rate limiting (`RATE_LIMIT_RPM`).
- Privacy-safe backend logging (raw client requests are never written to logs) and explicit UI disclosure that text is processed via Groq.

---

## 4. Known Gaps & Planned Round 3 Extensions

- **Pending:** Live public deployment to Render (backend) and Vercel (frontend) — configurations (`render.yaml`, `frontend/vercel.json`, [DEPLOYMENT.md](./DEPLOYMENT.md)) are prepared.
- **Planned Round 3:** Multi-stakeholder workspace authentication, cross-document NLI entailment verification beyond lexical/rule heuristics, and dedicated client share-link portal.
