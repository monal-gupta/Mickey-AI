"""Database connection management placeholder.

PostgreSQL will be integrated in a later phase using SQLAlchemy / asyncpg.
In Phase 1, this module exposes clear readiness checks without opening fake connections.
"""

from app.core.config import get_settings


class DatabaseReadiness:
    """Describes the database configuration state without pretending a pool is live."""

    def __init__(self, database_url: str | None) -> None:
        self.database_url_configured = bool(database_url)
        self.connected = False
        self.engine_name = "postgresql (planned)"

    def status_summary(self) -> dict[str, object]:
        return {
            "engine": self.engine_name,
            "configured": self.database_url_configured,
            "connected": self.connected,
            "phase_note": "PostgreSQL integration is scheduled for a future phase.",
        }


def get_db_readiness() -> DatabaseReadiness:
    """Inspect environment settings and report database readiness."""
    settings = get_settings()
    return DatabaseReadiness(database_url=settings.database_url)
