"""SQLite persistence layer with safe migrations, hash caching, and follow-up revision support."""

from contextlib import contextmanager
import hashlib
import json
from pathlib import Path
import sqlite3
from typing import Callable, Iterator, List, Optional, Tuple

from app.models import (
    AnalysisListItem,
    AnalysisMeta,
    AnalysisResult,
    ClarificationQuestion,
    Classification,
    DeliverableItem,
    PIIRedactionSummary,
    ProjectBrief,
    RevisionSnapshot,
    ScopeRiskAlert,
    TextSpan,
    UpdateBriefRequest,
    UserPublic,
    VerificationSummary,
    VerifiedRequirement,
)


SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS analyses (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL DEFAULT '',
    version INTEGER NOT NULL DEFAULT 1,
    title TEXT NOT NULL,
    raw_text TEXT NOT NULL,
    raw_text_hash TEXT NOT NULL DEFAULT '',
    char_count INTEGER NOT NULL,
    model_used TEXT NOT NULL,
    fallback_used INTEGER NOT NULL DEFAULT 0,
    latency_ms INTEGER NOT NULL,
    pii_hints_json TEXT NOT NULL DEFAULT '[]',
    pii_redaction_json TEXT NOT NULL DEFAULT '{}',
    verification_summary_json TEXT NOT NULL,
    risk_alerts_json TEXT NOT NULL DEFAULT '[]',
    brief_json TEXT NOT NULL,
    revisions_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS requirements (
    id TEXT PRIMARY KEY,
    analysis_id TEXT NOT NULL,
    sort_order INTEGER NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    classification TEXT NOT NULL,
    ai_classification TEXT NOT NULL,
    evidence_quote TEXT NOT NULL,
    spans_json TEXT NOT NULL,
    match_type TEXT NOT NULL,
    quote_verified INTEGER NOT NULL,
    verification_status TEXT NOT NULL,
    verification_flag TEXT NOT NULL DEFAULT '',
    needs_review INTEGER NOT NULL DEFAULT 0,
    human_reviewed INTEGER NOT NULL DEFAULT 0,
    rationale TEXT NOT NULL,
    uncertainty_reason TEXT NOT NULL DEFAULT '',
    review_note TEXT NOT NULL DEFAULT '',
    source_version INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (analysis_id) REFERENCES analyses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS deliverables (
    id TEXT PRIMARY KEY,
    analysis_id TEXT NOT NULL,
    sort_order INTEGER NOT NULL,
    title TEXT NOT NULL,
    evidence_quote TEXT NOT NULL,
    quote_verified INTEGER NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    FOREIGN KEY (analysis_id) REFERENCES analyses(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS clarification_questions (
    id TEXT PRIMARY KEY,
    analysis_id TEXT NOT NULL,
    sort_order INTEGER NOT NULL,
    priority TEXT NOT NULL,
    question TEXT NOT NULL,
    linked_gap TEXT NOT NULL,
    why_it_matters TEXT NOT NULL,
    resolved INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (analysis_id) REFERENCES analyses(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_analyses_updated_at ON analyses(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_req_analysis_id ON requirements(analysis_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_del_analysis_id ON deliverables(analysis_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_q_analysis_id ON clarification_questions(analysis_id, sort_order);
"""


def compute_text_hash(cleaned_text: str) -> str:
    """Compute normalized SHA-256 hash for fast SQLite cache lookup."""
    normalized = " ".join(cleaned_text.split()).strip().lower()
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


class SQLiteRepository:
    """Thread-safe SQLite repository storing BriefReady scoping analyses, revisions, and edits."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = Path(db_path)
        self.init_db()

    @contextmanager
    def _connect(self) -> Iterator[sqlite3.Connection]:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(str(self.db_path), timeout=10.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()

    def init_db(self) -> None:
        """Create database tables, enable WAL journaling, and apply additive column migrations."""
        with self._connect() as conn:
            conn.execute("PRAGMA journal_mode = WAL;")
            conn.executescript(SCHEMA_SQL)
            self._migrate_columns(conn)
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_analyses_hash ON analyses(raw_text_hash);"
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_analyses_user_updated ON analyses(user_id, updated_at DESC);"
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_analyses_user_hash ON analyses(user_id, raw_text_hash);"
            )

    @staticmethod
    def _migrate_columns(conn: sqlite3.Connection) -> None:
        analyses_cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(analyses)").fetchall()
        }
        migrations_analyses = {
            "user_id": "ALTER TABLE analyses ADD COLUMN user_id TEXT NOT NULL DEFAULT '';",
            "version": "ALTER TABLE analyses ADD COLUMN version INTEGER NOT NULL DEFAULT 1;",
            "raw_text_hash": "ALTER TABLE analyses ADD COLUMN raw_text_hash TEXT NOT NULL DEFAULT '';",
            "pii_redaction_json": "ALTER TABLE analyses ADD COLUMN pii_redaction_json TEXT NOT NULL DEFAULT '{}';",
            "risk_alerts_json": "ALTER TABLE analyses ADD COLUMN risk_alerts_json TEXT NOT NULL DEFAULT '[]';",
            "revisions_json": "ALTER TABLE analyses ADD COLUMN revisions_json TEXT NOT NULL DEFAULT '[]';",
        }
        for col, sql in migrations_analyses.items():
            if col not in analyses_cols:
                conn.execute(sql)

        req_cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(requirements)").fetchall()
        }
        if "source_version" not in req_cols:
            conn.execute(
                "ALTER TABLE requirements ADD COLUMN source_version INTEGER NOT NULL DEFAULT 1;"
            )

    def health_check(self) -> Tuple[bool, int]:
        try:
            with self._connect() as conn:
                row = conn.execute("SELECT COUNT(*) AS cnt FROM analyses").fetchone()
                return True, int(row["cnt"]) if row else 0
        except sqlite3.Error:
            return False, 0

    # --- User & Private Session Persistence ---

    def create_user(
        self,
        *,
        user_id: str,
        email: str,
        full_name: str,
        password_hash: str,
        created_at: str,
    ) -> Optional[UserPublic]:
        """Insert a new user; return None if email is already registered."""
        try:
            with self._connect() as conn:
                conn.execute(
                    """
                    INSERT INTO users (id, email, full_name, password_hash, created_at)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (user_id, email, full_name, password_hash, created_at),
                )
        except sqlite3.IntegrityError:
            return None
        return UserPublic(
            id=user_id,
            email=email,
            full_name=full_name,
            created_at=created_at,
        )

    def get_user_by_email(self, email: str) -> Optional[Tuple[UserPublic, str]]:
        """Look up user record and password_hash by normalized email."""
        with self._connect() as conn:
            row = conn.execute(
                "SELECT id, email, full_name, password_hash, created_at FROM users WHERE email = ?",
                (email,),
            ).fetchone()
        if row is None:
            return None
        return (
            UserPublic(
                id=row["id"],
                email=row["email"],
                full_name=row["full_name"],
                created_at=row["created_at"],
            ),
            row["password_hash"],
        )

    def create_session(
        self,
        *,
        token_hash: str,
        user_id: str,
        created_at: str,
        expires_at: str,
    ) -> None:
        """Persist a hashed session bearer token linked to a user."""
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO user_sessions (token_hash, user_id, created_at, expires_at)
                VALUES (?, ?, ?, ?)
                """,
                (token_hash, user_id, created_at, expires_at),
            )

    def get_user_by_session_token(
        self,
        token_hash: str,
        *,
        now_iso: str,
    ) -> Optional[UserPublic]:
        """Resolve an active, non-expired session token hash to its UserPublic."""
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT u.id, u.email, u.full_name, u.created_at, s.expires_at
                FROM user_sessions s
                JOIN users u ON u.id = s.user_id
                WHERE s.token_hash = ?
                """,
                (token_hash,),
            ).fetchone()
            if row is None:
                return None
            if row["expires_at"] <= now_iso:
                conn.execute("DELETE FROM user_sessions WHERE token_hash = ?", (token_hash,))
                return None
        return UserPublic(
            id=row["id"],
            email=row["email"],
            full_name=row["full_name"],
            created_at=row["created_at"],
        )

    def delete_session(self, token_hash: str) -> bool:
        """Revoke a bearer session token."""
        with self._connect() as conn:
            cur = conn.execute(
                "DELETE FROM user_sessions WHERE token_hash = ?",
                (token_hash,),
            )
            return cur.rowcount > 0

    # --- Per-User Private Scoping Analyses ---

    def find_cached_analysis_by_hash(
        self,
        raw_text_hash: str,
        *,
        user_id: str,
    ) -> Optional[AnalysisResult]:
        """Return this user's most recent initial (v1) analysis matching `raw_text_hash` if stored."""
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT id FROM analyses
                WHERE user_id = ? AND raw_text_hash = ? AND version = 1
                ORDER BY created_at DESC
                LIMIT 1
                """,
                (user_id, raw_text_hash),
            ).fetchone()
        if row is None:
            return None
        return self.get_analysis(row["id"], user_id=user_id)

    def save_analysis(
        self,
        result: AnalysisResult,
        raw_text_hash: str = "",
        *,
        user_id: str,
    ) -> None:
        """Persist a full AnalysisResult atomically scoped to `user_id`."""
        text_hash = raw_text_hash or compute_text_hash(result.raw_text)
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO analyses (
                    id, user_id, version, title, raw_text, raw_text_hash, char_count,
                    model_used, fallback_used, latency_ms, pii_hints_json,
                    pii_redaction_json, verification_summary_json, risk_alerts_json,
                    brief_json, revisions_json, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    result.id,
                    user_id,
                    result.version,
                    result.title,
                    result.raw_text,
                    text_hash,
                    result.meta.char_count,
                    result.meta.model_used,
                    1 if result.meta.fallback_used else 0,
                    result.meta.latency_ms,
                    json.dumps(result.meta.pii_hints),
                    result.meta.pii_redaction.model_dump_json(),
                    result.verification_summary.model_dump_json(),
                    json.dumps([r.model_dump() for r in result.risk_alerts]),
                    result.brief.model_dump_json(),
                    json.dumps([rev.model_dump() for rev in result.revisions]),
                    result.created_at,
                    result.updated_at,
                ),
            )
            self._insert_children(conn, result)

    def save_followup_update(self, result: AnalysisResult, *, user_id: str) -> bool:
        """Update an existing scoping session owned by `user_id` after a client follow-up reply."""
        with self._connect() as conn:
            cur = conn.execute(
                """
                UPDATE analyses
                SET version = ?, raw_text = ?, char_count = ?, model_used = ?,
                    fallback_used = ?, latency_ms = ?, pii_hints_json = ?,
                    pii_redaction_json = ?, verification_summary_json = ?,
                    risk_alerts_json = ?, brief_json = ?, revisions_json = ?,
                    updated_at = ?
                WHERE id = ? AND user_id = ?
                """,
                (
                    result.version,
                    result.raw_text,
                    result.meta.char_count,
                    result.meta.model_used,
                    1 if result.meta.fallback_used else 0,
                    result.meta.latency_ms,
                    json.dumps(result.meta.pii_hints),
                    result.meta.pii_redaction.model_dump_json(),
                    result.verification_summary.model_dump_json(),
                    json.dumps([r.model_dump() for r in result.risk_alerts]),
                    result.brief.model_dump_json(),
                    json.dumps([rev.model_dump() for rev in result.revisions]),
                    result.updated_at,
                    result.id,
                    user_id,
                ),
            )
            if cur.rowcount == 0:
                return False
            conn.execute("DELETE FROM requirements WHERE analysis_id = ?", (result.id,))
            conn.execute("DELETE FROM deliverables WHERE analysis_id = ?", (result.id,))
            conn.execute("DELETE FROM clarification_questions WHERE analysis_id = ?", (result.id,))
            self._insert_children(conn, result)
        return True

    @staticmethod
    def _insert_children(conn: sqlite3.Connection, result: AnalysisResult) -> None:
        for req in result.requirements:
            conn.execute(
                """
                INSERT INTO requirements (
                    id, analysis_id, sort_order, title, category,
                    classification, ai_classification, evidence_quote,
                    spans_json, match_type, quote_verified,
                    verification_status, verification_flag, needs_review,
                    human_reviewed, rationale, uncertainty_reason, review_note,
                    source_version
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    req.id,
                    result.id,
                    req.sort_order,
                    req.title,
                    req.category,
                    req.classification,
                    req.ai_classification,
                    req.evidence_quote,
                    json.dumps([s.model_dump() for s in req.spans]),
                    req.match_type,
                    1 if req.quote_verified else 0,
                    req.verification_status,
                    req.verification_flag,
                    1 if req.needs_review else 0,
                    1 if req.human_reviewed else 0,
                    req.rationale,
                    req.uncertainty_reason,
                    req.review_note,
                    req.source_version,
                ),
            )

        for d in result.deliverables:
            conn.execute(
                """
                INSERT INTO deliverables (
                    id, analysis_id, sort_order, title, evidence_quote,
                    quote_verified, completed, notes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    d.id,
                    result.id,
                    d.sort_order,
                    d.title,
                    d.evidence_quote,
                    1 if d.quote_verified else 0,
                    1 if d.completed else 0,
                    d.notes,
                ),
            )

        for q in result.clarification_questions:
            conn.execute(
                """
                INSERT INTO clarification_questions (
                    id, analysis_id, sort_order, priority, question,
                    linked_gap, why_it_matters, resolved
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    q.id,
                    result.id,
                    q.sort_order,
                    q.priority,
                    q.question,
                    q.linked_gap,
                    q.why_it_matters,
                    1 if q.resolved else 0,
                ),
            )

    def list_analyses(self, *, user_id: str, limit: int = 50) -> List[AnalysisListItem]:
        with self._connect() as conn:
            rows = conn.execute(
                """
                SELECT id, version, title, raw_text, char_count, model_used,
                       verification_summary_json, risk_alerts_json, created_at, updated_at
                FROM analyses
                WHERE user_id = ?
                ORDER BY updated_at DESC
                LIMIT ?
                """,
                (user_id, limit),
            ).fetchall()

        items: List[AnalysisListItem] = []
        for row in rows:
            summary = VerificationSummary.model_validate_json(row["verification_summary_json"])
            risks = json.loads(row["risk_alerts_json"] or "[]")
            raw = row["raw_text"]
            snippet = raw[:140].replace("\n", " ").strip()
            if len(raw) > 140:
                snippet += "..."
            items.append(
                AnalysisListItem(
                    id=row["id"],
                    version=row["version"],
                    title=row["title"],
                    snippet=snippet,
                    char_count=row["char_count"],
                    confirmed_count=summary.confirmed_count,
                    unclear_count=summary.unclear_count,
                    missing_count=summary.missing_count,
                    flagged_count=summary.flagged_for_review_count,
                    risk_count=len(risks),
                    model_used=row["model_used"],
                    created_at=row["created_at"],
                    updated_at=row["updated_at"],
                )
            )
        return items

    def get_analysis(self, analysis_id: str, *, user_id: str) -> Optional[AnalysisResult]:
        with self._connect() as conn:
            analysis_row = conn.execute(
                "SELECT * FROM analyses WHERE id = ? AND user_id = ?",
                (analysis_id, user_id),
            ).fetchone()
            if analysis_row is None:
                return None

            req_rows = conn.execute(
                "SELECT * FROM requirements WHERE analysis_id = ? ORDER BY sort_order ASC",
                (analysis_id,),
            ).fetchall()
            del_rows = conn.execute(
                "SELECT * FROM deliverables WHERE analysis_id = ? ORDER BY sort_order ASC",
                (analysis_id,),
            ).fetchall()
            q_rows = conn.execute(
                "SELECT * FROM clarification_questions WHERE analysis_id = ? ORDER BY sort_order ASC",
                (analysis_id,),
            ).fetchall()

        requirements = [self._row_to_requirement(r) for r in req_rows]
        deliverables = [self._row_to_deliverable(d) for d in del_rows]
        questions = [self._row_to_question(q) for q in q_rows]
        risks_raw = json.loads(analysis_row["risk_alerts_json"] or "[]")
        revs_raw = json.loads(analysis_row["revisions_json"] or "[]")
        redaction_raw = json.loads(analysis_row["pii_redaction_json"] or "{}")

        return AnalysisResult(
            id=analysis_row["id"],
            version=analysis_row["version"],
            title=analysis_row["title"],
            raw_text=analysis_row["raw_text"],
            created_at=analysis_row["created_at"],
            updated_at=analysis_row["updated_at"],
            requirements=requirements,
            verification_summary=VerificationSummary.model_validate_json(
                analysis_row["verification_summary_json"]
            ),
            risk_alerts=[ScopeRiskAlert(**r) for r in risks_raw],
            brief=ProjectBrief.model_validate_json(analysis_row["brief_json"]),
            deliverables=deliverables,
            clarification_questions=questions,
            revisions=[RevisionSnapshot(**rev) for rev in revs_raw],
            meta=AnalysisMeta(
                model_used=analysis_row["model_used"],
                fallback_used=bool(analysis_row["fallback_used"]),
                latency_ms=analysis_row["latency_ms"],
                char_count=analysis_row["char_count"],
                saved_to_db=True,
                cached=False,
                pii_hints=json.loads(analysis_row["pii_hints_json"]),
                pii_redaction=(
                    PIIRedactionSummary(**redaction_raw)
                    if redaction_raw
                    else PIIRedactionSummary()
                ),
            ),
        )

    def update_brief(
        self,
        analysis_id: str,
        payload: UpdateBriefRequest,
        updated_at: str,
        *,
        user_id: str,
    ) -> Optional[ProjectBrief]:
        brief = ProjectBrief(**payload.model_dump())
        with self._connect() as conn:
            cur = conn.execute(
                "UPDATE analyses SET brief_json = ?, updated_at = ? WHERE id = ? AND user_id = ?",
                (brief.model_dump_json(), updated_at, analysis_id, user_id),
            )
            if cur.rowcount == 0:
                return None
        return brief

    def create_deliverable(
        self,
        analysis_id: str,
        *,
        user_id: str,
        deliverable_id: str,
        title: str,
        notes: str,
        updated_at: str,
    ) -> Optional[DeliverableItem]:
        with self._connect() as conn:
            exists = conn.execute(
                "SELECT 1 FROM analyses WHERE id = ? AND user_id = ?",
                (analysis_id, user_id),
            ).fetchone()
            if exists is None:
                return None

            max_row = conn.execute(
                "SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM deliverables WHERE analysis_id = ?",
                (analysis_id,),
            ).fetchone()
            next_order = int(max_row["max_order"]) + 1

            conn.execute(
                """
                INSERT INTO deliverables (id, analysis_id, sort_order, title, evidence_quote, quote_verified, completed, notes)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (deliverable_id, analysis_id, next_order, title.strip(), "", 0, 0, notes.strip()),
            )
            conn.execute(
                "UPDATE analyses SET updated_at = ? WHERE id = ? AND user_id = ?",
                (updated_at, analysis_id, user_id),
            )
            created_row = conn.execute(
                "SELECT * FROM deliverables WHERE id = ? AND analysis_id = ?",
                (deliverable_id, analysis_id),
            ).fetchone()
        return self._row_to_deliverable(created_row)

    def update_deliverable(
        self,
        analysis_id: str,
        deliverable_id: str,
        *,
        user_id: str,
        title: Optional[str] = None,
        completed: Optional[bool] = None,
        notes: Optional[str] = None,
        updated_at: str,
    ) -> Optional[DeliverableItem]:
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT d.* FROM deliverables d
                JOIN analyses a ON a.id = d.analysis_id
                WHERE d.id = ? AND d.analysis_id = ? AND a.user_id = ?
                """,
                (deliverable_id, analysis_id, user_id),
            ).fetchone()
            if row is None:
                return None

            new_title = title.strip() if title is not None and title.strip() else row["title"]
            new_completed = int(completed) if completed is not None else row["completed"]
            new_notes = notes.strip() if notes is not None else row["notes"]

            conn.execute(
                "UPDATE deliverables SET title = ?, completed = ?, notes = ? WHERE id = ? AND analysis_id = ?",
                (new_title, new_completed, new_notes, deliverable_id, analysis_id),
            )
            conn.execute(
                "UPDATE analyses SET updated_at = ? WHERE id = ? AND user_id = ?",
                (updated_at, analysis_id, user_id),
            )
            updated_row = conn.execute(
                "SELECT * FROM deliverables WHERE id = ? AND analysis_id = ?",
                (deliverable_id, analysis_id),
            ).fetchone()
        return self._row_to_deliverable(updated_row)

    def delete_deliverable(
        self,
        analysis_id: str,
        deliverable_id: str,
        *,
        user_id: str,
        updated_at: str,
    ) -> bool:
        with self._connect() as conn:
            cur = conn.execute(
                """
                DELETE FROM deliverables
                WHERE id = ? AND analysis_id = ?
                  AND EXISTS (SELECT 1 FROM analyses a WHERE a.id = deliverables.analysis_id AND a.user_id = ?)
                """,
                (deliverable_id, analysis_id, user_id),
            )
            if cur.rowcount == 0:
                return False
            conn.execute(
                "UPDATE analyses SET updated_at = ? WHERE id = ? AND user_id = ?",
                (updated_at, analysis_id, user_id),
            )
        return True

    def update_requirement(
        self,
        analysis_id: str,
        requirement_id: str,
        *,
        user_id: str,
        classification: Optional[Classification],
        human_reviewed: Optional[bool],
        review_note: Optional[str],
        updated_at: str,
        summary_recalculator: Callable[[List[VerifiedRequirement]], VerificationSummary],
    ) -> Optional[Tuple[VerifiedRequirement, VerificationSummary]]:
        with self._connect() as conn:
            row = conn.execute(
                """
                SELECT r.* FROM requirements r
                JOIN analyses a ON a.id = r.analysis_id
                WHERE r.id = ? AND r.analysis_id = ? AND a.user_id = ?
                """,
                (requirement_id, analysis_id, user_id),
            ).fetchone()
            if row is None:
                return None

            new_classification = classification if classification is not None else row["classification"]
            new_reviewed = 1 if (human_reviewed if human_reviewed is not None else True) else 0
            new_note = review_note.strip() if review_note is not None else row["review_note"]

            new_status = row["verification_status"]
            new_needs_review = row["needs_review"]
            if new_reviewed:
                new_needs_review = 0
                if row["verification_status"] in {
                    "UNVERIFIED_QUOTE",
                    "NO_QUOTE",
                    "QUESTIONABLE_INTERPRETATION",
                    "POSSIBLE_OVERREACH",
                }:
                    new_status = "HUMAN_REVIEWED"

            conn.execute(
                """
                UPDATE requirements
                SET classification = ?, human_reviewed = ?, review_note = ?,
                    verification_status = ?, needs_review = ?
                WHERE id = ? AND analysis_id = ?
                """,
                (
                    new_classification,
                    new_reviewed,
                    new_note,
                    new_status,
                    new_needs_review,
                    requirement_id,
                    analysis_id,
                ),
            )

            all_req_rows = conn.execute(
                "SELECT * FROM requirements WHERE analysis_id = ? ORDER BY sort_order ASC",
                (analysis_id,),
            ).fetchall()
            all_reqs = [self._row_to_requirement(r) for r in all_req_rows]
            new_summary = summary_recalculator(all_reqs)

            conn.execute(
                "UPDATE analyses SET verification_summary_json = ?, updated_at = ? WHERE id = ? AND user_id = ?",
                (new_summary.model_dump_json(), updated_at, analysis_id, user_id),
            )

            updated_req = next(r for r in all_reqs if r.id == requirement_id)
        return updated_req, new_summary

    def update_question(
        self,
        analysis_id: str,
        question_id: str,
        *,
        user_id: str,
        resolved: bool,
        updated_at: str,
    ) -> Optional[ClarificationQuestion]:
        with self._connect() as conn:
            cur = conn.execute(
                """
                UPDATE clarification_questions
                SET resolved = ?
                WHERE id = ? AND analysis_id = ?
                  AND EXISTS (SELECT 1 FROM analyses a WHERE a.id = clarification_questions.analysis_id AND a.user_id = ?)
                """,
                (1 if resolved else 0, question_id, analysis_id, user_id),
            )
            if cur.rowcount == 0:
                return None
            conn.execute(
                "UPDATE analyses SET updated_at = ? WHERE id = ? AND user_id = ?",
                (updated_at, analysis_id, user_id),
            )
            row = conn.execute(
                "SELECT * FROM clarification_questions WHERE id = ? AND analysis_id = ?",
                (question_id, analysis_id),
            ).fetchone()
        return self._row_to_question(row)

    def delete_analysis(self, analysis_id: str, *, user_id: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute(
                "DELETE FROM analyses WHERE id = ? AND user_id = ?",
                (analysis_id, user_id),
            )
            return cur.rowcount > 0

    @staticmethod
    def _row_to_requirement(row: sqlite3.Row) -> VerifiedRequirement:
        spans_data = json.loads(row["spans_json"])
        return VerifiedRequirement(
            id=row["id"],
            sort_order=row["sort_order"],
            title=row["title"],
            category=row["category"],
            classification=row["classification"],
            ai_classification=row["ai_classification"],
            evidence_quote=row["evidence_quote"],
            spans=[TextSpan(**s) for s in spans_data],
            match_type=row["match_type"],
            quote_verified=bool(row["quote_verified"]),
            verification_status=row["verification_status"],
            verification_flag=row["verification_flag"],
            needs_review=bool(row["needs_review"]),
            human_reviewed=bool(row["human_reviewed"]),
            rationale=row["rationale"],
            uncertainty_reason=row["uncertainty_reason"],
            review_note=row["review_note"],
            source_version=row["source_version"],
        )

    @staticmethod
    def _row_to_deliverable(row: sqlite3.Row) -> DeliverableItem:
        return DeliverableItem(
            id=row["id"],
            sort_order=row["sort_order"],
            title=row["title"],
            evidence_quote=row["evidence_quote"],
            quote_verified=bool(row["quote_verified"]),
            completed=bool(row["completed"]),
            notes=row["notes"],
        )

    @staticmethod
    def _row_to_question(row: sqlite3.Row) -> ClarificationQuestion:
        return ClarificationQuestion(
            id=row["id"],
            sort_order=row["sort_order"],
            priority=row["priority"],
            question=row["question"],
            linked_gap=row["linked_gap"],
            why_it_matters=row["why_it_matters"],
            resolved=bool(row["resolved"]),
        )
