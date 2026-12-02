"""Pydantic schemas shared across API endpoints."""

from typing import Literal
from pydantic import BaseModel, Field


class IntegrationStatus(BaseModel):
    """Explicit transparency report for Phase 1 foundation boundaries."""

    phase: str = "1-foundation"
    ai_connected: bool = False
    speech_stt_connected: bool = False
    speech_tts_connected: bool = False
    avatar_3d_connected: bool = False
    database_connected: bool = False
    notice: str = (
        "Phase 1 Foundation: UI and backend schemas are active. "
        "AI inference, multilingual voice pipelines, 3D rigged avatar, and PostgreSQL persistence "
        "are intentionally mocked or stubbed for upcoming phases."
    )


class LanguageOption(BaseModel):
    """Metadata for a supported language option."""

    code: str
    name: str
    native_name: str
    bcp47_tag: str
    pipeline_status: Literal["ui_ready"] = "ui_ready"
    notes: str = ""


class HealthResponse(BaseModel):
    """Health check response."""

    status: str = "ok"
    app_name: str
    environment: str
    integrations: IntegrationStatus = Field(default_factory=IntegrationStatus)
