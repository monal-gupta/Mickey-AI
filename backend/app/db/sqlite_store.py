"""Lightweight local SQLite persistence for conversations and interview reports."""

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import List
from uuid import uuid4

from app.core.config import get_settings
from app.models.conversation import MessageRecord
from app.schemas.history import HistoryEntry, HistorySnippetMessage
from app.schemas.interview import InterviewEvaluationReport, InterviewTurnRecord


def _get_connection() -> sqlite3.Connection:
    settings = get_settings()
    db_path = Path(settings.sqlite_db_path)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(db_path), timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    _ensure_schema(conn)
    return conn


def _ensure_schema(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS conversations (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            preferred_language TEXT NOT NULL DEFAULT 'auto',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS messages (
            id TEXT PRIMARY KEY,
            conversation_id TEXT NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            language_code TEXT NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS interview_reports (
            report_id TEXT PRIMARY KEY,
            session_id TEXT NOT NULL,
            interview_type TEXT NOT NULL,
            job_role TEXT NOT NULL,
            difficulty TEXT NOT NULL,
            experience_level TEXT NOT NULL,
            language TEXT NOT NULL,
            duration_minutes INTEGER NOT NULL,
            overall_score INTEGER NOT NULL,
            report_json TEXT NOT NULL,
            turns_json TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        """
    )
    conn.commit()


def _derive_title(text: str) -> str:
    clean = " ".join(text.strip().split())
    if len(clean) <= 48:
        return clean
    return f"{clean[:45].rstrip()}..."


def save_exchange(
    *,
    conversation_id: str,
    user_text: str,
    assistant_text: str,
    preferred_language: str,
    detected_language: str,
) -> None:
    """Persist a user + assistant message pair inside SQLite."""
    now_iso = datetime.now(timezone.utc).isoformat()
    with _get_connection() as conn:
        existing = conn.execute(
            "SELECT id FROM conversations WHERE id = ?",
            (conversation_id,),
        ).fetchone()

        if existing is None:
            conn.execute(
                """
                INSERT INTO conversations (id, title, preferred_language, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (
                    conversation_id,
                    _derive_title(user_text),
                    preferred_language,
                    now_iso,
                    now_iso,
                ),
            )
        else:
            conn.execute(
                """
                UPDATE conversations
                SET preferred_language = ?, updated_at = ?
                WHERE id = ?
                """,
                (preferred_language, now_iso, conversation_id),
            )

        user_msg_id = f"u-{uuid4().hex[:10]}"
        assistant_msg_id = f"a-{uuid4().hex[:10]}"
        conn.executemany(
            """
            INSERT INTO messages (id, conversation_id, role, content, language_code, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            [
                (user_msg_id, conversation_id, "user", user_text, preferred_language, now_iso),
                (assistant_msg_id, conversation_id, "assistant", assistant_text, detected_language, now_iso),
            ],
        )
        conn.commit()


def get_conversation_messages(conversation_id: str) -> List[MessageRecord]:
    """Load saved message history for a specific conversation ID."""
    with _get_connection() as conn:
        rows = conn.execute(
            """
            SELECT id, conversation_id, role, content, language_code, created_at
            FROM messages
            WHERE conversation_id = ?
            ORDER BY rowid ASC
            """,
            (conversation_id,),
        ).fetchall()

    records: List[MessageRecord] = []
    for row in rows:
        records.append(
            MessageRecord(
                id=row["id"],
                conversation_id=row["conversation_id"],
                role=row["role"],
                content=row["content"],
                language_code=row["language_code"],
                created_at=datetime.fromisoformat(row["created_at"]),
            )
        )
    return records


def delete_conversation(conversation_id: str) -> bool:
    """Delete a saved conversation and its cascaded messages."""
    with _get_connection() as conn:
        cursor = conn.execute(
            "DELETE FROM conversations WHERE id = ?",
            (conversation_id,),
        )
        conn.commit()
        return cursor.rowcount > 0


def list_conversations(limit: int = 25) -> List[HistoryEntry]:
    """Return recent SQLite-persisted conversations formatted for the History page."""
    with _get_connection() as conn:
        conv_rows = conn.execute(
            """
            SELECT c.id, c.title, c.preferred_language, c.updated_at,
                   COUNT(m.id) AS message_count
            FROM conversations c
            LEFT JOIN messages m ON m.conversation_id = c.id
            GROUP BY c.id
            ORDER BY c.updated_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()

        entries: List[HistoryEntry] = []
        for conv in conv_rows:
            last_msgs = conn.execute(
                """
                SELECT role, content, language_code
                FROM messages
                WHERE conversation_id = ?
                ORDER BY rowid DESC
                LIMIT 2
                """,
                (conv["id"],),
            ).fetchall()

            ordered_msgs = list(reversed(last_msgs))
            preview = (
                ordered_msgs[-1]["content"]
                if ordered_msgs
                else "Saved conversation with Mickey."
            )
            display_lang = (
                ordered_msgs[-1]["language_code"]
                if ordered_msgs
                else conv["preferred_language"]
            )
            snippets = [
                HistorySnippetMessage(
                    speaker="You" if msg["role"] == "user" else "Mickey",
                    text=msg["content"],
                )
                for msg in ordered_msgs
            ]

            entries.append(
                HistoryEntry(
                    id=conv["id"],
                    kind="conversation",
                    title=conv["title"],
                    language=display_lang,
                    preview=preview,
                    message_count=int(conv["message_count"]),
                    updated_at=datetime.fromisoformat(conv["updated_at"]),
                    is_sample_data=False,
                    snippet_messages=snippets,
                )
            )
        return entries


def save_interview_report(
    report: InterviewEvaluationReport,
    turns: List[InterviewTurnRecord],
) -> None:
    """Persist a completed interview report and its Q&A turns to SQLite."""
    with _get_connection() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO interview_reports (
                report_id, session_id, interview_type, job_role, difficulty,
                experience_level, language, duration_minutes, overall_score,
                report_json, turns_json, created_at
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                report.report_id,
                report.session_id,
                report.interview_type,
                report.job_role,
                report.difficulty,
                report.experience_level,
                report.language,
                report.duration_minutes,
                report.overall_score,
                report.model_dump_json(),
                json.dumps([t.model_dump() for t in turns]),
                report.created_at.isoformat(),
            ),
        )
        conn.commit()


def list_interview_reports(limit: int = 25) -> List[InterviewEvaluationReport]:
    """Return full saved interview reports sorted newest first."""
    with _get_connection() as conn:
        rows = conn.execute(
            """
            SELECT report_json
            FROM interview_reports
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()

    return [InterviewEvaluationReport.model_validate_json(row["report_json"]) for row in rows]


def get_interview_report(report_or_session_id: str) -> InterviewEvaluationReport | None:
    """Fetch a single persisted interview report by report_id or session_id."""
    with _get_connection() as conn:
        row = conn.execute(
            """
            SELECT report_json
            FROM interview_reports
            WHERE report_id = ? OR session_id = ?
            LIMIT 1
            """,
            (report_or_session_id, report_or_session_id),
        ).fetchone()
    if row is None:
        return None
    return InterviewEvaluationReport.model_validate_json(row["report_json"])


def delete_interview_report(report_or_session_id: str) -> bool:
    """Delete a saved interview report cleanly."""
    with _get_connection() as conn:
        cursor = conn.execute(
            "DELETE FROM interview_reports WHERE report_id = ? OR session_id = ?",
            (report_or_session_id, report_or_session_id),
        )
        conn.commit()
        return cursor.rowcount > 0


def list_interview_history(limit: int = 25) -> List[HistoryEntry]:
    """Return saved interview sessions formatted for the History page."""
    with _get_connection() as conn:
        rows = conn.execute(
            """
            SELECT report_id, interview_type, job_role, difficulty, language,
                   duration_minutes, overall_score, report_json, created_at
            FROM interview_reports
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()

    entries: List[HistoryEntry] = []
    for row in rows:
        report = InterviewEvaluationReport.model_validate_json(row["report_json"])
        first_eval = report.question_evaluations[0] if report.question_evaluations else None
        snippets: List[HistorySnippetMessage] = []
        if first_eval:
            snippets = [
                HistorySnippetMessage(speaker="Mickey", text=first_eval.question),
                HistorySnippetMessage(speaker="You", text=first_eval.user_answer),
            ]
        entries.append(
            HistoryEntry(
                id=row["report_id"],
                kind="interview",
                title=f"{row['interview_type']} Mock — {row['job_role']}",
                language=row["language"],
                preview=report.final_summary,
                message_count=len(report.question_evaluations) * 2,
                updated_at=datetime.fromisoformat(row["created_at"]),
                is_sample_data=False,
                report_id=row["report_id"],
                overall_score=int(row["overall_score"]),
                duration_label=f"{row['duration_minutes']} min",
                snippet_messages=snippets,
            )
        )
    return entries

