"""Multilingual metadata endpoints."""

from typing import List
from fastapi import APIRouter

from app.schemas.common import LanguageOption
from app.services.speech.languages import get_supported_languages

router = APIRouter(prefix="/languages", tags=["languages"])


@router.get("", response_model=List[LanguageOption])
async def list_supported_languages() -> List[LanguageOption]:
    """Return UI-supported languages prepared for Phase 2 STT/LLM/TTS routing."""
    return get_supported_languages()
