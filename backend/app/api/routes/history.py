"""Conversation and mock interview history endpoints."""

from datetime import datetime, timedelta, timezone
from fastapi import APIRouter

from app.db.sqlite_store import list_conversations, list_interview_history
from app.schemas.history import HistoryEntry, HistoryListResponse, HistorySnippetMessage

router = APIRouter(prefix="/history", tags=["history"])


def _sample_entries() -> list[HistoryEntry]:
    now = datetime.now(timezone.utc)
    return [
        HistoryEntry(
            id="sample-conv-1",
            kind="conversation",
            title="Understanding Binary Search with Everyday Analogies",
            language="en",
            preview="Explored how sorted lists cut lookup steps in half, plus a quick dry-run example.",
            message_count=8,
            updated_at=now - timedelta(hours=3),
            is_sample_data=True,
            snippet_messages=[
                HistorySnippetMessage(
                    speaker="You",
                    text="Can you explain binary search simply without heavy math?",
                ),
                HistorySnippetMessage(
                    speaker="Mickey",
                    text="Picture opening a dictionary right in the middle—if your word comes later, you set aside the first half.",
                ),
            ],
        ),
        HistoryEntry(
            id="sample-int-1",
            kind="interview",
            title="Technical Mock — Software Developer Intern",
            language="en",
            preview="Sample 20-minute round covering project trade-offs and debugging steps.",
            message_count=6,
            updated_at=now - timedelta(days=1),
            is_sample_data=True,
            overall_score=84,
            duration_label="20 min",
        ),
        HistoryEntry(
            id="sample-conv-2",
            kind="conversation",
            title="Internship Resume Tips in Hinglish",
            language="hi-Latn",
            preview="Projects ko short aur impact-oriented kaise likhein, with sample bullet points.",
            message_count=10,
            updated_at=now - timedelta(days=2),
            is_sample_data=True,
        ),
    ]


@router.get("", response_model=HistoryListResponse)
async def list_history() -> HistoryListResponse:
    """Return SQLite-saved real chats & interviews sorted newest first, followed by samples."""
    saved_chats: list[HistoryEntry] = []
    saved_interviews: list[HistoryEntry] = []
    try:
        saved_chats = list_conversations(limit=25)
    except Exception:
        saved_chats = []

    try:
        saved_interviews = list_interview_history(limit=25)
    except Exception:
        saved_interviews = []

    saved_all = sorted(
        [*saved_chats, *saved_interviews],
        key=lambda item: item.updated_at,
        reverse=True,
    )

    return HistoryListResponse(
        items=[*saved_all, *_sample_entries()],
        is_sample_data=len(saved_all) == 0,
        notice=(
            "Includes saved Gemini chats and mock interview reports stored locally in SQLite "
            "alongside sample preview entries."
        ),
    )
