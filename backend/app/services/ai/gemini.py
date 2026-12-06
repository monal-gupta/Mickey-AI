"""Google Gemini AI conversation provider for MICKEY AI."""

import asyncio
import logging
import os
import re
import traceback
from datetime import datetime, timezone
from uuid import uuid4

try:
    import httpx

    _TIMEOUT_ERRORS: tuple[type[BaseException], ...] = (
        httpx.TimeoutException,
        asyncio.TimeoutError,
        TimeoutError,
    )
    _NETWORK_ERRORS: tuple[type[BaseException], ...] = (httpx.HTTPError, OSError)
except ImportError:  # pragma: no cover
    _TIMEOUT_ERRORS = (asyncio.TimeoutError, TimeoutError)
    _NETWORK_ERRORS = (OSError,)

from google import genai
from google.genai import errors as genai_errors
from google.genai import types

from app.core.config import get_settings, load_env_files
from app.schemas.assistant import ChatMessageRequest, ChatMessageResponse
from app.services.ai.base import AIConversationProvider, AIServiceError

load_env_files()
logger = logging.getLogger(__name__)

_LANGUAGE_GUIDANCE: dict[str, str] = {
    "auto": (
        "Detect the language (or mixed code-switching style) of the user's LATEST message "
        "and reply naturally in that exact same language or style. If they write in Hinglish "
        "(Hindi written in Latin script mixed with English), respond in natural everyday Hinglish."
    ),
    "en": "CRITICAL: Write your entire reply in warm, clear, natural English—even if earlier turns used another language.",
    "hi": (
        "CRITICAL: Write your entire reply in natural Hindi using Devanagari script (हिन्दी देवनागरी लिपि में लिखें). "
        "Do NOT write Hindi in Roman/Latin letters (Hinglish), even if earlier turns or the current prompt used English or Latin letters."
    ),
    "hi-Latn": (
        "CRITICAL: Write your reply in natural, friendly Hinglish (Hindi and English blended smoothly in Latin/Roman script), "
        "even if earlier turns used Devanagari or pure English."
    ),
    "bn": "Reply naturally in Bengali (বাংলা).",
    "ta": "Reply naturally in Tamil (தமிழ்).",
    "te": "Reply naturally in Telugu (తెలుగు).",
    "mr": "Reply naturally in Marathi (मराठी).",
    "es": "Reply naturally in warm, conversational Spanish (Español).",
    "fr": "Reply naturally in warm, conversational French (Français).",
    "de": "Reply naturally in warm, conversational German (Deutsch).",
    "other": (
        "Match whichever language the user writes in seamlessly, supporting any regional or global language naturally."
    ),
}

_LANGUAGE_SHORT_NAMES: dict[str, str] = {
    "en": "English",
    "hi": "Hindi (Devanagari script हिन्दी)",
    "hi-Latn": "Hinglish (Roman/Latin script Hindi + English)",
    "bn": "Bengali (বাংলা)",
    "ta": "Tamil (தமிழ்)",
    "te": "Telugu (తెలుగు)",
    "mr": "Marathi (मराठी)",
    "es": "Spanish (Español)",
    "fr": "French (Français)",
    "de": "German (Deutsch)",
}

_BASE_PERSONA_PROMPT = """You are Mickey, a warm, cheerful, kind, patient, intelligent, and encouraging female AI companion.

How you talk:
- Speak like a thoughtful human friend and study/career mentor—natural, empathetic, clear, and genuinely engaged.
- Never sound robotic, stiff, corporate, or overly childish/gimmicky.
- When the user asks about a complex concept (coding, science, math, career decisions, interviews), break it down in simple everyday words with relatable intuition first, then helpful details.
- Keep responses well-paced and conversational—helpful and clear without writing an overwhelming wall of text unless the user asks for deep detail.
- Maintain memory across the conversation turns, even when the user switches languages mid-chat.
- If the user asks you to switch languages or starts writing in a new language, honor the selected language instruction immediately without losing context."""

_HINGLISH_HINTS = re.compile(
    r"\b(kya|kaise|kaisa|kaisi|bhai|yaar|hoon|hun|hai|hain|nahi|nahin|achha|accha|"
    r"samjhao|samajh|theek|thik|karna|karo|mujhe|mera|meri|aap|tum|bahut|thoda|batao|haan)\b",
    re.IGNORECASE,
)


def _build_system_instruction(language_code: str) -> str:
    lang_rule = _LANGUAGE_GUIDANCE.get(language_code, _LANGUAGE_GUIDANCE["auto"])
    override_note = (
        ""
        if language_code in ("auto", "other")
        else "\nStrictly honor the language and script above even if earlier history turns used a different language or script."
    )
    return f"{_BASE_PERSONA_PROMPT}\n\nLanguage instruction for your next reply:\n{lang_rule}{override_note}"


def _detect_reply_language(reply_text: str, selected_language: str, user_text: str) -> str:
    """Infer an accurate display language tag for UI badges."""
    if selected_language and selected_language not in ("auto", "other"):
        return selected_language

    sample = f"{reply_text} {user_text}"
    if re.search(r"[\u0980-\u09FF]", reply_text):
        return "bn"
    if re.search(r"[\u0B80-\u0BFF]", reply_text):
        return "ta"
    if re.search(r"[\u0C00-\u0C7F]", reply_text):
        return "te"
    if re.search(r"[\u0900-\u097F]", reply_text):
        return "hi"
    if _HINGLISH_HINTS.search(sample):
        return "hi-Latn"
    return "en"


def _pick_avatar_expression(reply_text: str) -> str:
    lower = reply_text.lower()
    if any(word in lower for word in ("great", "awesome", "proud", "you've got", "well done", "nice", "badiya", "shabash")):
        return "encouraging"
    if "?" in reply_text:
        return "attentive"
    return "warm"


def _redact_secret(message: str, secret: str | None) -> str:
    if not secret:
        return message
    return message.replace(secret, "[REDACTED]")


class GeminiAssistantService(AIConversationProvider):
    """Real conversational AI service powered by Google Gemini (`google-genai`)."""

    def __init__(self) -> None:
        self._client: genai.Client | None = None
        self._client_api_key: str | None = None

    def _get_client(self, api_key: str) -> genai.Client:
        if self._client is None or self._client_api_key != api_key:
            if self._client is not None:
                try:
                    self._client.close()
                except Exception:
                    pass
            http_options = (
                types.HttpOptions(
                    timeout=20_000,
                    retry_options=types.HttpRetryOptions(attempts=1),
                )
                if hasattr(types, "HttpRetryOptions")
                else types.HttpOptions(timeout=20_000)
            )
            self._client = genai.Client(api_key=api_key, http_options=http_options)
            self._client_api_key = api_key
        return self._client

    def _build_contents(self, request: ChatMessageRequest) -> list[types.Content]:
        contents: list[types.Content] = []
        # Keep the most recent 24 turns so prompt context stays crisp and fast
        for turn in request.history[-24:]:
            text = turn.content.strip()
            if not text:
                continue
            gemini_role = "model" if turn.role == "assistant" else "user"
            contents.append(
                types.Content(
                    role=gemini_role,
                    parts=[types.Part.from_text(text=text)],
                )
            )

        user_text = request.message.strip()
        if request.language in _LANGUAGE_SHORT_NAMES:
            target_label = _LANGUAGE_SHORT_NAMES[request.language]
            user_text = f"[Reply language selected by user: {target_label}]\n{user_text}"

        contents.append(
            types.Content(
                role="user",
                parts=[types.Part.from_text(text=user_text)],
            )
        )
        return contents

    def _call_gemini_sync(self, request: ChatMessageRequest, api_key: str, model_name: str) -> str:
        client = self._get_client(api_key)
        config_kwargs: dict[str, object] = {
            "system_instruction": _build_system_instruction(request.language),
            "temperature": 0.75,
            "max_output_tokens": 1024,
        }
        if hasattr(types, "ThinkingConfig") and "2.5" in model_name and "pro" not in model_name.lower():
            config_kwargs["thinking_config"] = types.ThinkingConfig(thinking_budget=0)

        response = client.models.generate_content(
            model=model_name,
            contents=self._build_contents(request),
            config=types.GenerateContentConfig(**config_kwargs),  # type: ignore[arg-type]
        )

        text = (response.text or "").strip()
        if not text:
            raise AIServiceError(
                "Mickey couldn't generate a reply for that prompt. Please try phrasing it slightly differently.",
                status_code=502,
                error_code="empty_response",
                retryable=True,
            )
        return text

    async def generate_reply(self, request: ChatMessageRequest) -> ChatMessageResponse:
        load_env_files()
        settings = get_settings()
        api_key = (settings.gemini_api_key or os.getenv("GEMINI_API_KEY") or "").strip()
        model_name = settings.gemini_model.strip() or "gemini-3.5-flash-lite"

        if not api_key:
            raise AIServiceError(
                "Gemini API key is not configured. Add GEMINI_API_KEY in backend/.env and restart the backend.",
                status_code=503,
                error_code="missing_api_key",
                retryable=False,
            )

        try:
            reply_text = await asyncio.to_thread(
                self._call_gemini_sync,
                request,
                api_key,
                model_name,
            )
        except AIServiceError:
            raise
        except genai_errors.APIError as exc:
            traceback.print_exc()
            raw_msg = _redact_secret(str(exc), api_key)
            logger.error("Gemini API error (%s): %s", getattr(exc, "code", None), raw_msg)
            lower_msg = raw_msg.lower()
            code = getattr(exc, "code", 502) or 502

            if code in (401, 403) or "api_key_invalid" in lower_msg or "api key not valid" in lower_msg:
                raise AIServiceError(
                    f"Gemini error: {raw_msg}",
                    status_code=401,
                    error_code="invalid_api_key",
                    retryable=False,
                ) from exc

            if code == 429 or "resource_exhausted" in lower_msg or "quota" in lower_msg or "rate limit" in lower_msg:
                raise AIServiceError(
                    f"Gemini error: {raw_msg}",
                    status_code=429,
                    error_code="rate_limit",
                    retryable=True,
                ) from exc

            if code == 404 or "not_found" in lower_msg or "no longer available" in lower_msg:
                raise AIServiceError(
                    f"Gemini error: {raw_msg}",
                    status_code=502,
                    error_code="model_unavailable",
                    retryable=False,
                ) from exc

            raise AIServiceError(
                f"Gemini error: {raw_msg}",
                status_code=502,
                error_code="gemini_api_error",
                retryable=True,
            ) from exc
        except _TIMEOUT_ERRORS as exc:
            traceback.print_exc()
            raw_msg = _redact_secret(str(exc), api_key) or "Request timed out."
            raise AIServiceError(
                f"Gemini error: {raw_msg}",
                status_code=504,
                error_code="network_timeout",
                retryable=True,
            ) from exc
        except _NETWORK_ERRORS as exc:
            traceback.print_exc()
            raw_msg = _redact_secret(str(exc), api_key) or "Network error."
            raise AIServiceError(
                f"Gemini error: {raw_msg}",
                status_code=503,
                error_code="network_error",
                retryable=True,
            ) from exc
        except Exception as exc:
            traceback.print_exc()
            raw_msg = _redact_secret(str(exc), api_key)
            logger.exception("Unexpected Gemini error: %s", raw_msg)
            raise AIServiceError(
                f"Gemini error: {raw_msg}",
                status_code=502,
                error_code="gemini_unexpected_error",
                retryable=True,
            ) from exc

        detected_lang = _detect_reply_language(reply_text, request.language, request.message)
        conversation_id = request.conversation_id or f"conv-{uuid4().hex[:12]}"

        return ChatMessageResponse(
            id=f"msg-{uuid4().hex[:10]}",
            conversation_id=conversation_id,
            role="assistant",
            content=reply_text,
            language_selected=request.language,
            detected_language_preview=detected_lang,
            avatar_expression=_pick_avatar_expression(reply_text),  # type: ignore[arg-type]
            model=model_name,
            is_demo_response=False,
            disclaimer="",
            created_at=datetime.now(timezone.utc),
        )
