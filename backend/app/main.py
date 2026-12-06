"""FastAPI entry point for MICKEY AI."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_router
from app.api.routes import assistant, interviews
from app.core.config import get_settings, load_env_files

load_env_files()
settings = get_settings()

app = FastAPI(
    title=f"{settings.app_name} API",
    version="0.2.0",
    description=(
        "Backend for MICKEY AI — multilingual virtual human assistant powered by Gemini "
        "with local SQLite conversation storage and modular interview/speech/avatar interfaces."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix=settings.api_v1_prefix)
# Also expose /api/assistant and /api/interviews alongside /api/v1/*
app.include_router(assistant.router, prefix="/api")
app.include_router(interviews.router, prefix="/api")


@app.get("/", tags=["root"])
async def root() -> dict[str, object]:
    """Basic root endpoint confirming the API server is running."""
    return {
        "name": settings.app_name,
        "tagline": "Your little corner of conversations.",
        "phase": "day1-gemini-chat",
        "docs_url": "/docs",
        "health_url": f"{settings.api_v1_prefix}/health",
    }
