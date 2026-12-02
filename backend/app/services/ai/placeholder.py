"""Phase 1 placeholder assistant service.

Returns transparent UI-demonstration responses without calling any paid AI APIs.
"""

from datetime import datetime, timezone
from uuid import uuid4

from app.schemas.assistant import ChatMessageRequest, ChatMessageResponse
from app.services.ai.base import AIConversationProvider

_DEMO_LANGUAGE_REPLIES: dict[str, str] = {
    "en": (
        "Thanks for sharing that! Right now I'm running in Phase 1 UI Preview mode, "
        "so live AI reasoning isn't connected yet — once Phase 2 is wired up, I'll respond naturally here."
    ),
    "hi": (
        "आपका संदेश मिला! अभी MICKEY AI Phase 1 UI डेमो मोड में है, इसलिए लाइव AI अभी कनेक्ट नहीं है। "
        "अगले फेज़ में हम हिंदी में सहज बातचीत कर पाएंगे।"
    ),
    "hi-Latn": (
        "Hey, message mil gaya! Abhi main Phase 1 UI preview mode mein hoon — "
        "live AI aur voice next phase mein connect honge, tab hum Hinglish mein bilkul naturally baat karenge."
    ),
    "es": (
        "¡Gracias por tu mensaje! Actualmente MICKEY AI está en modo de demostración de Fase 1; "
        "la IA conversacional en vivo se integrará en la Fase 2."
    ),
    "fr": (
        "Merci pour votre message ! MICKEY AI est actuellement en aperçu d'interface Phase 1 ; "
        "le moteur conversationnel sera connecté lors de la Phase 2."
    ),
    "de": (
        "Danke für deine Nachricht! MICKEY AI befindet sich aktuell in der Phase-1-UI-Vorschau; "
        "die Live-KI wird in Phase 2 integriert."
    ),
}


class Phase1DemoAssistantService(AIConversationProvider):
    """Placeholder assistant that echoes language readiness cleanly without fake intelligence."""

    async def generate_reply(self, request: ChatMessageRequest) -> ChatMessageResponse:
        lang = request.language or "auto"
        detected = "en" if lang == "auto" else lang
        reply = _DEMO_LANGUAGE_REPLIES.get(
            detected,
            (
                f"Received your message in UI demonstration mode (selected language: {lang}). "
                "Live multilingual AI processing is scheduled for Phase 2."
            ),
        )
        return ChatMessageResponse(
            id=f"demo-msg-{uuid4().hex[:8]}",
            content=reply,
            language_selected=lang,
            detected_language_preview=detected,
            avatar_expression="warm",
            is_demo_response=True,
            created_at=datetime.now(timezone.utc),
        )
