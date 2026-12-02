"""Health and integration readiness endpoints."""

from fastapi import APIRouter

from app.core.config import get_settings
from app.db.session import get_db_readiness
from app.schemas.common import HealthResponse, IntegrationStatus

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    """Return service health and accurate integration flags."""
    settings = get_settings()
    gemini_ready = bool((settings.gemini_api_key or "").strip())
    return HealthResponse(
        status="ok",
        app_name=settings.app_name,
        environment=settings.app_env,
        integrations=IntegrationStatus(
            phase="day1-gemini-chat" if gemini_ready else settings.app_phase,
            ai_connected=gemini_ready,
            speech_stt_connected=False,
            speech_tts_connected=False,
            avatar_3d_connected=False,
            database_connected=True,
            notice=(
                "Gemini multilingual chat and local SQLite conversation persistence are active. "
                "Speech STT/TTS and rigged 3D avatar rendering connect in upcoming phases."
                if gemini_ready
                else IntegrationStatus().notice
            ),
        ),
    )


@router.get("/readiness")
async def readiness_details() -> dict[str, object]:
    """Inspect database and AI pipeline configuration readiness without exposing keys."""
    settings = get_settings()
    db_status = get_db_readiness().status_summary()
    return {
        "phase": "day1-gemini-chat" if (settings.gemini_api_key or "").strip() else settings.app_phase,
        "ai_provider": settings.ai_provider,
        "gemini_model": settings.gemini_model,
        "gemini_key_configured": bool((settings.gemini_api_key or "").strip()),
        "speech_stt_provider": settings.speech_stt_provider,
        "speech_tts_provider": settings.speech_tts_provider,
        "sqlite_active": True,
        "database": db_status,
    }
