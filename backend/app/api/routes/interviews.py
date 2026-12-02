"""Adaptive Gemini mock interview and structured evaluation report endpoints."""

from typing import List
from fastapi import APIRouter, HTTPException

from app.db.sqlite_store import (
    delete_interview_report,
    get_interview_report,
    list_interview_reports,
    save_interview_report,
)
from app.schemas.interview import (
    InterviewAnswerRequest,
    InterviewAnswerResponse,
    InterviewEvaluateRequest,
    InterviewEvaluationReport,
    InterviewReportDemo,
    InterviewSetupRequest,
    InterviewStartResponse,
    InterviewTurnRecord,
)
from app.services.ai.base import AIServiceError
from app.services.interview.engine import GeminiInterviewService
from app.services.interview.sample_rubric import get_sample_interview_report

router = APIRouter(prefix="/interviews", tags=["interviews"])
_interview_service = GeminiInterviewService()


def _raise_http_from_ai_error(exc: AIServiceError) -> None:
    raise HTTPException(
        status_code=exc.status_code,
        detail={
            "code": exc.error_code,
            "message": exc.user_message,
            "retryable": exc.retryable,
        },
    ) from exc


@router.post("/start", response_model=InterviewStartResponse)
async def start_interview(payload: InterviewSetupRequest) -> InterviewStartResponse:
    """Start an adaptive Gemini mock interview session with Question 1."""
    try:
        return await _interview_service.start_interview(payload)
    except AIServiceError as exc:
        _raise_http_from_ai_error(exc)


@router.post("/answer", response_model=InterviewAnswerResponse)
async def submit_interview_answer(payload: InterviewAnswerRequest) -> InterviewAnswerResponse:
    """Submit a candidate answer, receive adaptive feedback/next question or final report."""
    try:
        result = await _interview_service.submit_answer(payload)
    except AIServiceError as exc:
        _raise_http_from_ai_error(exc)

    if result.completed and result.report is not None:
        turns: List[InterviewTurnRecord] = [
            *payload.history,
            InterviewTurnRecord(
                question_number=payload.current_question_number,
                question_type=payload.current_question_type,
                category=payload.current_category,
                question=payload.current_question,
                focus_tip=payload.current_focus_tip,
                answer=payload.answer.strip(),
                interviewer_feedback=result.interviewer_feedback,
            ),
        ]
        try:
            save_interview_report(result.report, turns)
        except Exception:
            pass

    return result


@router.post("/evaluate", response_model=InterviewEvaluationReport)
async def evaluate_interview(payload: InterviewEvaluateRequest) -> InterviewEvaluationReport:
    """Generate and persist a structured evaluation report for answered turns."""
    try:
        report = await _interview_service.evaluate_session(
            session_id=payload.session_id,
            config=payload.config,
            turns=payload.turns,
        )
    except AIServiceError as exc:
        _raise_http_from_ai_error(exc)

    try:
        save_interview_report(report, payload.turns)
    except Exception:
        pass

    return report


@router.get("/reports", response_model=List[InterviewEvaluationReport])
async def list_saved_reports() -> List[InterviewEvaluationReport]:
    """List saved interview evaluation reports from SQLite."""
    try:
        return list_interview_reports(limit=25)
    except Exception:
        return []


@router.get("/reports/{report_id}", response_model=InterviewEvaluationReport)
async def get_saved_report(report_id: str) -> InterviewEvaluationReport:
    """Fetch a single saved interview report by report_id or session_id."""
    report = get_interview_report(report_id)
    if report is None:
        raise HTTPException(
            status_code=404,
            detail={"code": "report_not_found", "message": "Interview report not found.", "retryable": False},
        )
    return report


@router.delete("/reports/{report_id}")
async def remove_saved_report(report_id: str) -> dict[str, bool]:
    """Delete a saved interview report from SQLite."""
    deleted = delete_interview_report(report_id)
    return {"deleted": deleted}


@router.post("/demo-report", response_model=InterviewReportDemo)
async def create_demo_interview_report(payload: InterviewSetupRequest | None = None) -> InterviewReportDemo:
    """Optional sample report fallback endpoint."""
    return get_sample_interview_report(payload)
