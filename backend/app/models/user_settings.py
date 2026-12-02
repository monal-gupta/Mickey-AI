"""User preference model blueprint prepared for PostgreSQL integration."""

from dataclasses import dataclass


@dataclass
class UserSettingsRecord:
    """Represents stored language, voice, avatar, and theme preferences."""

    user_id: str
    preferred_language: str = "auto"
    voice_persona: str = "warm-friendly"
    speaking_rate: float = 1.0
    avatar_renderer: str = "editorial-portrait"
    theme_surface: str = "warm-cream"
    theme_accent: str = "lavender"
