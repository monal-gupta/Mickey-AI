"""Core configuration for the MICKEY AI FastAPI backend."""

from functools import lru_cache
import os
from pathlib import Path
from typing import List

from dotenv import load_dotenv
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BACKEND_DIR.parent


def load_env_files() -> None:
    """Ensure .env files in backend/ and project root are loaded reliably."""
    load_dotenv(BACKEND_DIR / ".env")
    load_dotenv(ROOT_DIR / ".env")
    load_dotenv()


load_env_files()


class Settings(BaseSettings):
    """Application settings loaded from environment variables or defaults."""

    app_name: str = Field(default="MICKEY AI", alias="APP_NAME")
    app_env: str = Field(default="development", alias="APP_ENV")
    app_phase: str = Field(default="1-foundation", alias="APP_PHASE")
    api_v1_prefix: str = "/api/v1"

    backend_host: str = Field(default="127.0.0.1", alias="BACKEND_HOST")
    backend_port: int = Field(default=8000, alias="BACKEND_PORT")
    cors_origins_raw: str = Field(
        default="http://localhost:5173,http://127.0.0.1:5173",
        alias="CORS_ORIGINS",
    )

    # API & integration settings (never print or expose secrets)
    gemini_api_key: str | None = Field(
        default_factory=lambda: os.getenv("GEMINI_API_KEY"),
        alias="GEMINI_API_KEY",
        repr=False,
    )
    gemini_model: str = Field(default="gemini-3.5-flash-lite", alias="GEMINI_MODEL")
    database_url: str | None = Field(default=None, alias="DATABASE_URL", repr=False)
    sqlite_db_path: str = Field(
        default_factory=lambda: (
            "/tmp/mickey_ai.db"
            if os.getenv("VERCEL")
            else str(BACKEND_DIR / "mickey_ai.db")
        ),
        alias="SQLITE_DB_PATH",
    )
    ai_provider: str = Field(default="gemini", alias="AI_PROVIDER")
    speech_stt_provider: str = Field(default="placeholder", alias="SPEECH_STT_PROVIDER")
    speech_tts_provider: str = Field(default="placeholder", alias="SPEECH_TTS_PROVIDER")

    model_config = SettingsConfigDict(
        env_file=(str(ROOT_DIR / ".env"), str(BACKEND_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    @property
    def cors_origins(self) -> List[str]:
        """Parse comma-separated CORS origins cleanly."""
        origins = [origin.strip() for origin in self.cors_origins_raw.split(",") if origin.strip()]
        for env_key in ("VERCEL_URL", "VERCEL_BRANCH_URL", "VERCEL_PROJECT_PRODUCTION_URL"):
            host = (os.getenv(env_key) or "").strip()
            if host:
                url = host if host.startswith(("http://", "https://")) else f"https://{host}"
                if url not in origins:
                    origins.append(url)
        return origins


@lru_cache
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
