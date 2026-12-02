"""Abstract contracts for future multilingual STT, TTS, and viseme generation."""

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import List


@dataclass
class TranscriptionResult:
    """Output contract for Speech-to-Text providers."""

    text: str
    detected_language: str
    confidence: float
    is_placeholder: bool = True


@dataclass
class VisemeCue:
    """Lip-sync timing cue for driving the future 3D human avatar."""

    viseme: str
    start_ms: int
    end_ms: int


@dataclass
class SpeechSynthesisResult:
    """Output contract for Text-to-Speech providers."""

    audio_url_or_bytes_ref: str
    language_code: str
    visemes: List[VisemeCue]
    is_placeholder: bool = True


class SpeechToTextProvider(ABC):
    """Contract for multilingual speech recognition (Phase 2+)."""

    @abstractmethod
    async def transcribe(self, audio_bytes: bytes, language_hint: str = "auto") -> TranscriptionResult:
        raise NotImplementedError


class TextToSpeechProvider(ABC):
    """Contract for multilingual voice synthesis and lip-sync cues (Phase 2+)."""

    @abstractmethod
    async def synthesize(self, text: str, language_code: str, voice_id: str) -> SpeechSynthesisResult:
        raise NotImplementedError
