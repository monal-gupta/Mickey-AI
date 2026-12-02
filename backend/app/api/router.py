"""Top-level API v1 router."""

from fastapi import APIRouter

from app.api.routes import assistant, health, history, interviews, languages, settings

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(languages.router)
api_router.include_router(assistant.router)
api_router.include_router(interviews.router)
api_router.include_router(history.router)
api_router.include_router(settings.router)
