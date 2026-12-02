"""Interview session model blueprint prepared for PostgreSQL integration."""

from dataclasses import dataclass, field
from datetime import datetime, timezone


@dataclass
class InterviewSessionRecord:
    """Represents a mock interview configuration and outcome (Phase 2+ ORM blueprint)."""

    id: str
    interview_type: str
    job_role: str
    difficulty: str
    language: str
    duration_minutes: int
    overall_score: int | None = None
    created_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
