"""AI conversation endpoints powered by Gemini with SQLite persistence."""

import traceback

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.db.sqlite_store import (
    delete_conversation,
    get_conversation_messages,
    save_exchange,
)
from app.schemas.assistant import ChatMessageRequest, ChatMessageResponse
from app.services.ai.base import AIServiceError
from app.services.ai.gemini import GeminiAssistantService
from app.services.ai.placeholder import Phase1DemoAssistantService

router = APIRouter(prefix="/assistant", tags=["assistant"])
_gemini_service = GeminiAssistantService()
_demo_service = Phase1DemoAssistantService()


class StoredMessageItem(BaseModel):
    """Serialized conversation turn returned when resuming a stored chat."""

    id: str
    role: str
    content: str
    language_code: str
    created_at: str


@router.post("", response_model=ChatMessageResponse)
async def chat_with_mickey(payload: ChatMessageRequest) -> ChatMessageResponse:
    """Generate a live multilingual reply from Gemini and persist the exchange."""
    try:
        reply = await _gemini_service.generate_reply(payload)
    except AIServiceError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={
                "code": exc.error_code,
                "message": exc.user_message,
                "retryable": exc.retryable,
            },
        ) from exc
    except Exception as exc:
        traceback.print_exc()
        raise HTTPException(
            status_code=502,
            detail={
                "code": "gemini_error",
                "message": f"Gemini error: {exc}",
                "retryable": True,
            },
        ) from exc

    if reply.conversation_id:
        try:
            save_exchange(
                conversation_id=reply.conversation_id,
                user_text=payload.message.strip(),
                assistant_text=reply.content,
                preferred_language=payload.language,
                detected_language=reply.detected_language_preview,
            )
        except Exception:
            # Never fail a live AI response if local SQLite write hits an unexpected lock
            pass

    return reply


@router.get("/conversations/{conversation_id}", response_model=list[StoredMessageItem])
async def read_saved_conversation(conversation_id: str) -> list[StoredMessageItem]:
    """Return persisted turns for a saved conversation ID."""
    records = get_conversation_messages(conversation_id)
    return [
        StoredMessageItem(
            id=rec.id,
            role=rec.role,
            content=rec.content,
            language_code=rec.language_code,
            created_at=rec.created_at.isoformat(),
        )
        for rec in records
    ]


@router.delete("/conversations/{conversation_id}")
async def remove_saved_conversation(conversation_id: str) -> dict[str, bool]:
    """Delete a stored conversation thread cleanly."""
    deleted = delete_conversation(conversation_id)
    return {"deleted": deleted}


@router.post("/demo-reply", response_model=ChatMessageResponse)
async def create_demo_reply(payload: ChatMessageRequest) -> ChatMessageResponse:
    """Fallback UI demonstration reply without calling Gemini."""
    return await _demo_service.generate_reply(payload)
