"""Schemas for AI conversation endpoints."""

from datetime import datetime
from typing import List, Literal
from pydantic import BaseModel, Field


class ChatHistoryTurn(BaseModel):
    """Single prior message in a multi-turn conversation."""

    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=6000)


class ChatMessageRequest(BaseModel):
    """Incoming user message and optional multi-turn context."""

    message: str = Field(..., min_length=1, max_length=4000)
    language: str = Field(default="auto", description="Selected UI language code")
    conversation_id: str | None = None
    history: List[ChatHistoryTurn] = Field(default_factory=list, max_length=40)


class ChatMessageResponse(BaseModel):
    """Assistant response returned by Gemini or Phase 1 fallback."""

    id: str
    conversation_id: str | None = None
    role: Literal["assistant"] = "assistant"
    content: str
    language_selected: str
    detected_language_preview: str
    avatar_expression: Literal["warm", "attentive", "encouraging", "thinking"] = "warm"
    model: str | None = None
    is_demo_response: bool = False
    disclaimer: str = ""
    created_at: datetime
