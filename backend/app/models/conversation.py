"""Conversation domain model blueprint prepared for PostgreSQL integration."""

from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import List


@dataclass
class MessageRecord:
    """Represents a single utterance in a MICKEY AI conversation."""

    id: str
    conversation_id: str
    role: str  # "user" | "assistant"
    content: str
    language_code: str
    created_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))


@dataclass
class ConversationRecord:
    """Represents a persistent chat session (Phase 2+: SQLAlchemy PostgreSQL table)."""

    id: str
    title: str
    preferred_language: str = "auto"
    messages: List[MessageRecord] = field(default_factory=list)
    created_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
