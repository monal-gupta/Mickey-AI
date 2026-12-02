"""Schemas for user preferences and settings."""

from typing import Literal
from pydantic import BaseModel, Field


class UserPreferencesSchema(BaseModel):
    """User customization settings prepared for future PostgreSQL persistence."""

    preferred_language: str = "auto"
    auto_detect_language: bool = True
    hinglish_natural_blend: bool = True
    voice_persona: Literal["warm-friendly", "calm-tutor", "crisp-interviewer"] = "warm-friendly"
    speaking_rate: float = Field(default=1.0, ge=0.75, le=1.35)
    auto_play_audio: bool = False
    avatar_renderer: Literal["editorial-portrait", "three-stage-preview"] = "editorial-portrait"
    avatar_idle_motion: bool = True
    theme_surface: Literal["warm-cream", "soft-paper", "evening-cocoa", "system"] = "warm-cream"
    theme_accent: Literal["lavender", "blush", "sage"] = "lavender"
    show_subtitles: bool = True
    enter_to_send: bool = True
    save_local_demo_history: bool = True
