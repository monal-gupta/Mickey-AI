"""User preferences schema endpoint."""

from fastapi import APIRouter

from app.schemas.settings import UserPreferencesSchema

router = APIRouter(prefix="/settings", tags=["settings"])


@router.get("/defaults", response_model=UserPreferencesSchema)
async def get_default_preferences() -> UserPreferencesSchema:
    """Return default Phase 1 UI preferences (persisted client-side until DB phase)."""
    return UserPreferencesSchema()
