"""Schemas for conversation & interview history previews."""

from datetime import datetime
from typing import List, Literal
from pydantic import BaseModel, Field


class HistorySnippetMessage(BaseModel):
    """Compact preview turn shown inside history cards."""

    speaker: Literal["You", "Mickey"]
    text: str


class HistoryEntry(BaseModel):
    """Summary entry for past conversation or interview practice."""

    id: str
    kind: Literal["conversation", "interview"]
    title: str
    language: str
    preview: str
    message_count: int
    updated_at: datetime
    is_sample_data: bool = True
    report_id: str | None = None
    overall_score: int | None = None
    duration_label: str | None = None
    snippet_messages: List[HistorySnippetMessage] = Field(default_factory=list)


class HistoryListResponse(BaseModel):
    """List response for history endpoint."""

    items: List[HistoryEntry]
    is_sample_data: bool = False
    notice: str = (
        "Includes saved Gemini conversations stored locally in SQLite alongside "
        "sample demonstration entries."
    )
