"""Canonical multilingual registry for MICKEY AI UI and future speech/LLM routing."""

from typing import List
from app.schemas.common import LanguageOption

SUPPORTED_LANGUAGES: List[LanguageOption] = [
    LanguageOption(
        code="auto",
        name="Auto-detect",
        native_name="Automatic Detection",
        bcp47_tag="und",
        notes="Routes spoken or typed language detection automatically once Phase 2 STT/LLM is connected.",
    ),
    LanguageOption(
        code="en",
        name="English",
        native_name="English",
        bcp47_tag="en-IN",
    ),
    LanguageOption(
        code="hi",
        name="Hindi",
        native_name="हिन्दी",
        bcp47_tag="hi-IN",
    ),
    LanguageOption(
        code="hi-Latn",
        name="Hinglish",
        native_name="Hinglish (Hindi + English)",
        bcp47_tag="hi-Latn",
        notes="Designed for natural code-switched Hindi-English conversations.",
    ),
    LanguageOption(
        code="bn",
        name="Bengali",
        native_name="বাংলা",
        bcp47_tag="bn-IN",
    ),
    LanguageOption(
        code="ta",
        name="Tamil",
        native_name="தமிழ்",
        bcp47_tag="ta-IN",
    ),
    LanguageOption(
        code="te",
        name="Telugu",
        native_name="తెలుగు",
        bcp47_tag="te-IN",
    ),
    LanguageOption(
        code="mr",
        name="Marathi",
        native_name="मराठी",
        bcp47_tag="mr-IN",
    ),
    LanguageOption(
        code="es",
        name="Spanish",
        native_name="Español",
        bcp47_tag="es-ES",
    ),
    LanguageOption(
        code="fr",
        name="French",
        native_name="Français",
        bcp47_tag="fr-FR",
    ),
    LanguageOption(
        code="de",
        name="German",
        native_name="Deutsch",
        bcp47_tag="de-DE",
    ),
    LanguageOption(
        code="other",
        name="Other Languages",
        native_name="More Languages (Planned)",
        bcp47_tag="mul",
        notes="Extensible slot for additional regional and global languages in Phase 2.",
    ),
]


def get_supported_languages() -> List[LanguageOption]:
    """Return all configured UI language options."""
    return SUPPORTED_LANGUAGES
