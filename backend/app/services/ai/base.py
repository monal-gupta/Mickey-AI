"""Abstract AI provider contract and structured service error types."""

from abc import ABC, abstractmethod
from app.schemas.assistant import ChatMessageRequest, ChatMessageResponse


class AIServiceError(Exception):
    """User-safe AI provider exception without exposing sensitive credentials."""

    def __init__(
        self,
        user_message: str,
        *,
        status_code: int = 502,
        error_code: str = "ai_service_error",
        retryable: bool = True,
    ) -> None:
        super().__init__(user_message)
        self.user_message = user_message
        self.status_code = status_code
        self.error_code = error_code
        self.retryable = retryable


class AIConversationProvider(ABC):
    """Contract any LLM backend (Gemini, OpenAI, local model) implements."""

    @abstractmethod
    async def generate_reply(self, request: ChatMessageRequest) -> ChatMessageResponse:
        """Produce a context-aware reply matching the requested or detected language."""
        raise NotImplementedError
