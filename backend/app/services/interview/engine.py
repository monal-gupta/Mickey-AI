"""Adaptive Gemini-powered mock interview engine and structured evaluator."""

import asyncio
import json
import logging
import os
import traceback
from datetime import datetime, timezone
from typing import List, Literal, Type, TypeVar
from uuid import uuid4

try:
    import httpx

    _TIMEOUT_ERRORS: tuple[type[BaseException], ...] = (
        httpx.TimeoutException,
        asyncio.TimeoutError,
        TimeoutError,
    )
    _NETWORK_ERRORS: tuple[type[BaseException], ...] = (httpx.HTTPError, OSError)
except ImportError:  # pragma: no cover
    _TIMEOUT_ERRORS = (asyncio.TimeoutError, TimeoutError)
    _NETWORK_ERRORS = (OSError,)

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, Field, ValidationError

from app.core.config import get_settings, load_env_files
from app.schemas.interview import (
    EvaluationCriteriaScores,
    InterviewAnswerRequest,
    InterviewAnswerResponse,
    InterviewEvaluationReport,
    InterviewSetupRequest,
    InterviewStartResponse,
    InterviewTurnRecord,
    QuestionEvaluationItem,
)
from app.services.ai.base import AIServiceError

load_env_files()
logger = logging.getLogger(__name__)

SchemaT = TypeVar("SchemaT", bound=BaseModel)

_INTERVIEW_LANGUAGE_RULES: dict[str, str] = {
    "en": "Conduct the entire interview and evaluation in clear, natural English.",
    "hi": (
        "Conduct the interview and write all questions, interviewer feedback, and evaluation "
        "strictly in natural Hindi using Devanagari script (हिन्दी देवनागरी लिपि में लिखें). "
        "Common technical terms may stay clear, but never switch to Romanized Hinglish."
    ),
    "hi-Latn": (
        "Conduct the interview in warm, natural Hinglish (everyday Hindi and English blended smoothly "
        "in Roman/Latin script), while keeping technical concepts easy to understand."
    ),
    "bn": "Conduct the interview and evaluation naturally in Bengali script (বাংলা).",
    "ta": "Conduct the interview and evaluation naturally in Tamil script (தமிழ்).",
    "te": "Conduct the interview and evaluation naturally in Telugu script (తెలుగు).",
    "mr": "Conduct the interview and evaluation naturally in Marathi (मराठी).",
    "es": "Conduct the interview and evaluation naturally in Spanish (Español).",
    "fr": "Conduct the interview and evaluation naturally in French (Français).",
    "de": "Conduct the interview and evaluation naturally in German (Deutsch).",
    "other": "Match the candidate's preferred language naturally.",
}


class _GeminiStartOutput(BaseModel):
    opening_message: str
    category: str
    question: str
    focus_tip: str


class _GeminiNextTurnOutput(BaseModel):
    interviewer_feedback: str
    question_type: Literal["core", "follow_up"]
    category: str
    question: str
    focus_tip: str


class _GeminiQuestionEvalOutput(BaseModel):
    question_number: int = Field(..., ge=1)
    score: int = Field(..., ge=0, le=100)
    feedback: str
    missing_concepts: List[str]
    improved_answer: str


class _GeminiReportOutput(BaseModel):
    overall_score: int = Field(..., ge=0, le=100)
    criteria_scores: EvaluationCriteriaScores
    question_evaluations: List[_GeminiQuestionEvalOutput]
    strengths: List[str]
    weaknesses: List[str]
    missing_concepts: List[str]
    improvement_suggestions: List[str]
    final_summary: str
    closing_remark: str


def _language_instruction(code: str) -> str:
    return _INTERVIEW_LANGUAGE_RULES.get(code, _INTERVIEW_LANGUAGE_RULES["en"])


def _redact_secret(text: str, secret: str | None) -> str:
    return text.replace(secret, "[REDACTED]") if secret else text


def _build_interviewer_system_prompt(config: InterviewSetupRequest) -> str:
    return (
        "You are Mickey, a warm, encouraging, poised, and insightful human mock interviewer.\n"
        f"Session setup:\n"
        f"- Category: {config.interview_type}\n"
        f"- Target Role: {config.job_role}\n"
        f"- Difficulty: {config.difficulty}\n"
        f"- Candidate Experience: {config.experience_level}\n"
        f"- Planned Questions: {config.num_questions}\n\n"
        "Guidelines:\n"
        "- Sound supportive, realistic, clear, and conversational—never robotic or harsh.\n"
        "- Keep questions focused (1-3 sentences), practical for the chosen role, difficulty, and experience.\n"
        "- Always keep focus_tip short (1 concise actionable sentence).\n"
        f"- Language requirement: {_language_instruction(config.language)}"
    )


class GeminiInterviewService:
    """Adaptive Gemini interviewer & structured Pydantic JSON evaluator."""

    def __init__(self) -> None:
        self._client: genai.Client | None = None
        self._client_api_key: str | None = None

    def _get_client(self, api_key: str) -> genai.Client:
        if self._client is None or self._client_api_key != api_key:
            if self._client is not None:
                try:
                    self._client.close()
                except Exception:
                    pass
            http_options = (
                types.HttpOptions(
                    timeout=30_000,
                    retry_options=types.HttpRetryOptions(attempts=1),
                )
                if hasattr(types, "HttpRetryOptions")
                else types.HttpOptions(timeout=30_000)
            )
            self._client = genai.Client(api_key=api_key, http_options=http_options)
            self._client_api_key = api_key
        return self._client

    def _call_structured_sync(
        self,
        *,
        system_instruction: str,
        prompt: str,
        schema_cls: Type[SchemaT],
        api_key: str,
        model_name: str,
        temperature: float = 0.55,
    ) -> SchemaT:
        client = self._get_client(api_key)
        config_kwargs: dict[str, object] = {
            "system_instruction": system_instruction,
            "temperature": temperature,
            "max_output_tokens": 2048,
            "response_mime_type": "application/json",
            "response_schema": schema_cls,
        }
        if hasattr(types, "ThinkingConfig") and "2.5" in model_name and "pro" not in model_name.lower():
            config_kwargs["thinking_config"] = types.ThinkingConfig(thinking_budget=0)

        response = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(**config_kwargs),  # type: ignore[arg-type]
        )

        if getattr(response, "parsed", None) is not None and isinstance(response.parsed, schema_cls):
            return response.parsed

        raw_text = (response.text or "").strip()
        if not raw_text:
            raise AIServiceError(
                "Mickey didn't receive a complete response from Gemini. Please click Retry.",
                status_code=502,
                error_code="empty_response",
                retryable=True,
            )

        try:
            return schema_cls.model_validate(json.loads(raw_text))
        except (json.JSONDecodeError, ValidationError) as exc:
            raise AIServiceError(
                "Received an unexpected format while preparing the interview response. Please click Retry.",
                status_code=502,
                error_code="invalid_structured_output",
                retryable=True,
            ) from exc

    async def _run_structured(
        self,
        *,
        system_instruction: str,
        prompt: str,
        schema_cls: Type[SchemaT],
        temperature: float = 0.55,
    ) -> SchemaT:
        load_env_files()
        settings = get_settings()
        api_key = (settings.gemini_api_key or os.getenv("GEMINI_API_KEY") or "").strip()
        model_name = settings.gemini_model.strip() or "gemini-3.5-flash-lite"

        if not api_key:
            raise AIServiceError(
                "Gemini API key is missing. Add GEMINI_API_KEY in backend/.env and restart the backend.",
                status_code=503,
                error_code="missing_api_key",
                retryable=False,
            )

        try:
            return await asyncio.to_thread(
                self._call_structured_sync,
                system_instruction=system_instruction,
                prompt=prompt,
                schema_cls=schema_cls,
                api_key=api_key,
                model_name=model_name,
                temperature=temperature,
            )
        except AIServiceError:
            raise
        except genai_errors.APIError as exc:
            traceback.print_exc()
            raw_msg = _redact_secret(str(exc), api_key)
            logger.error("Gemini interview API error (%s): %s", getattr(exc, "code", None), raw_msg)
            lower_msg = raw_msg.lower()
            code = getattr(exc, "code", 502) or 502

            if code in (401, 403) or "api_key_invalid" in lower_msg or "api key not valid" in lower_msg:
                raise AIServiceError(
                    f"Gemini error: {raw_msg}",
                    status_code=401,
                    error_code="invalid_api_key",
                    retryable=False,
                ) from exc
            if code == 429 or "resource_exhausted" in lower_msg or "quota" in lower_msg or "rate limit" in lower_msg:
                raise AIServiceError(
                    f"Gemini error: {raw_msg}",
                    status_code=429,
                    error_code="rate_limit",
                    retryable=True,
                ) from exc
            if code == 404 or "not_found" in lower_msg:
                raise AIServiceError(
                    f"Gemini error: {raw_msg}",
                    status_code=502,
                    error_code="model_unavailable",
                    retryable=False,
                ) from exc

            raise AIServiceError(
                f"Gemini error: {raw_msg}",
                status_code=502,
                error_code="gemini_api_error",
                retryable=True,
            ) from exc
        except _TIMEOUT_ERRORS as exc:
            traceback.print_exc()
            raw_msg = _redact_secret(str(exc), api_key) or "Request timed out."
            raise AIServiceError(
                f"Gemini error: {raw_msg}",
                status_code=504,
                error_code="network_timeout",
                retryable=True,
            ) from exc
        except _NETWORK_ERRORS as exc:
            traceback.print_exc()
            raw_msg = _redact_secret(str(exc), api_key) or "Network error."
            raise AIServiceError(
                f"Gemini error: {raw_msg}",
                status_code=503,
                error_code="network_error",
                retryable=True,
            ) from exc
        except Exception as exc:
            traceback.print_exc()
            raw_msg = _redact_secret(str(exc), api_key)
            logger.exception("Unexpected Gemini interview error: %s", raw_msg)
            raise AIServiceError(
                f"Gemini error: {raw_msg}",
                status_code=502,
                error_code="gemini_unexpected_error",
                retryable=True,
            ) from exc

    async def start_interview(self, config: InterviewSetupRequest) -> InterviewStartResponse:
        """Generate a warm opening greeting and Question 1 tailored to setup options."""
        session_id = f"int-{uuid4().hex[:12]}"
        prompt = (
            "Start a new mock interview session now.\n"
            "Generate:\n"
            "1. opening_message: A brief, warm 1-2 sentence welcome from Mickey introducing the round.\n"
            "2. category: Short topic label for Question 1 (e.g., 'Warm-Up & Foundations').\n"
            "3. question: Question 1 tailored specifically to the role, category, difficulty, and experience level.\n"
            "4. focus_tip: One short supportive tip reminding the candidate what makes a strong answer."
        )
        parsed = await self._run_structured(
            system_instruction=_build_interviewer_system_prompt(config),
            prompt=prompt,
            schema_cls=_GeminiStartOutput,
            temperature=0.65,
        )
        return InterviewStartResponse(
            session_id=session_id,
            config=config,
            opening_message=parsed.opening_message.strip(),
            question_number=1,
            total_questions=config.num_questions,
            question_type="core",
            category=parsed.category.strip(),
            question=parsed.question.strip(),
            focus_tip=parsed.focus_tip.strip(),
        )

    async def submit_answer(self, payload: InterviewAnswerRequest) -> InterviewAnswerResponse:
        """Evaluate the latest answer and either probe/advance or finalize the evaluation report."""
        completed_turns: List[InterviewTurnRecord] = [
            *payload.history,
            InterviewTurnRecord(
                question_number=payload.current_question_number,
                question_type=payload.current_question_type,
                category=payload.current_category,
                question=payload.current_question,
                focus_tip=payload.current_focus_tip,
                answer=payload.answer.strip(),
            ),
        ]

        # If this was the final configured question, generate the full structured evaluation report
        if payload.current_question_number >= payload.config.num_questions:
            report, closing_remark = await self._evaluate_turns(
                session_id=payload.session_id,
                config=payload.config,
                turns=completed_turns,
            )
            return InterviewAnswerResponse(
                session_id=payload.session_id,
                completed=True,
                interviewer_feedback=closing_remark,
                report=report,
            )

        transcript_summary = "\n\n".join(
            f"Q{t.question_number} ({t.question_type} • {t.category}): {t.question}\n"
            f"Candidate Answer: {t.answer}"
            for t in completed_turns
        )
        next_num = payload.current_question_number + 1
        prompt = (
            f"Here is the interview transcript so far:\n\n{transcript_summary}\n\n"
            f"Now prepare Question {next_num} of {payload.config.num_questions}.\n"
            "Instructions:\n"
            "1. interviewer_feedback: Give 1-2 warm, honest sentences reacting specifically to the candidate's latest answer "
            "(acknowledging what worked or gently noting what could be sharper).\n"
            "2. Decide whether Question {next_num} should be:\n"
            "   - question_type='follow_up': if the latest answer was brief, vague, missed key trade-offs/examples, or brought up "
            "an interesting thread worth probing deeper; OR\n"
            "   - question_type='core': if the candidate covered the previous topic well and it's time to move to a fresh area.\n"
            "3. category: Short topic label.\n"
            "4. question: The next question (never repeat an earlier question verbatim).\n"
            "5. focus_tip: One concise coaching tip for answering this question."
        ).replace("{next_num}", str(next_num))

        parsed = await self._run_structured(
            system_instruction=_build_interviewer_system_prompt(payload.config),
            prompt=prompt,
            schema_cls=_GeminiNextTurnOutput,
            temperature=0.6,
        )

        return InterviewAnswerResponse(
            session_id=payload.session_id,
            completed=False,
            interviewer_feedback=parsed.interviewer_feedback.strip(),
            next_question_number=next_num,
            next_question_type=parsed.question_type,
            next_category=parsed.category.strip(),
            next_question=parsed.question.strip(),
            next_focus_tip=parsed.focus_tip.strip(),
        )

    async def evaluate_session(
        self,
        *,
        session_id: str,
        config: InterviewSetupRequest,
        turns: List[InterviewTurnRecord],
    ) -> InterviewEvaluationReport:
        """Generate a standalone structured evaluation report (e.g. when ending early)."""
        report, _ = await self._evaluate_turns(
            session_id=session_id,
            config=config,
            turns=turns,
        )
        return report

    async def _evaluate_turns(
        self,
        *,
        session_id: str,
        config: InterviewSetupRequest,
        turns: List[InterviewTurnRecord],
    ) -> tuple[InterviewEvaluationReport, str]:
        settings = get_settings()
        model_name = settings.gemini_model.strip() or "gemini-3.5-flash-lite"

        transcript_text = "\n\n".join(
            f"Question {t.question_number} ({t.question_type} • {t.category}):\n{t.question}\n"
            f"Candidate's Answer:\n{t.answer or '(No answer provided)'}"
            for t in turns
        )

        eval_system = (
            "You are Mickey, a fair, supportive, and rigorous technical/career interview evaluator.\n"
            f"Role: {config.job_role} | Type: {config.interview_type} | Difficulty: {config.difficulty} | "
            f"Experience: {config.experience_level}\n"
            "Score honestly based strictly on the candidate's actual answers:\n"
            "- Very short, off-topic, or empty answers should receive low scores (15-45) with constructive coaching.\n"
            "- Partial answers get moderate scores (50-75) noting missing depth.\n"
            "- Clear, well-structured, accurate answers earn high scores (78-95).\n"
            "- Ensure each question_evaluations item preserves exact question_number matching the transcript.\n"
            "- Provide concrete, actionable missing_concepts and realistic improved_answer examples.\n"
            f"- Language requirement: {_language_instruction(config.language)}"
        )

        prompt = (
            f"Evaluate this completed mock interview ({len(turns)} question(s) answered out of "
            f"{config.num_questions} planned):\n\n{transcript_text}\n\n"
            "Return the structured evaluation across all five criteria "
            "(relevance, technical_correctness, clarity, completeness, communication), "
            "per-question evaluations, overall strengths, weaknesses, missing_concepts, "
            "improvement_suggestions, final_summary, and a warm 1-2 sentence closing_remark."
        )

        parsed = await self._run_structured(
            system_instruction=eval_system,
            prompt=prompt,
            schema_cls=_GeminiReportOutput,
            temperature=0.35,
        )

        turns_by_num = {t.question_number: t for t in turns}
        evals_by_num = {e.question_number: e for e in parsed.question_evaluations}

        merged_evals: List[QuestionEvaluationItem] = []
        for turn in turns:
            ev = evals_by_num.get(turn.question_number)
            if ev is not None:
                merged_evals.append(
                    QuestionEvaluationItem(
                        question_number=turn.question_number,
                        question=turn.question,
                        user_answer=turn.answer or "(No answer entered)",
                        score=ev.score,
                        feedback=ev.feedback.strip(),
                        missing_concepts=[c.strip() for c in ev.missing_concepts if c.strip()],
                        improved_answer=ev.improved_answer.strip(),
                    )
                )
            else:
                merged_evals.append(
                    QuestionEvaluationItem(
                        question_number=turn.question_number,
                        question=turn.question,
                        user_answer=turn.answer or "(No answer entered)",
                        score=parsed.overall_score,
                        feedback="Reviewed as part of overall interview performance.",
                        missing_concepts=[],
                        improved_answer="Structure your response with context, specific action/reasoning, and outcome.",
                    )
                )

        # Ensure turns dictionary reference isn't flagged unused
        _ = turns_by_num

        report = InterviewEvaluationReport(
            report_id=f"rep-{uuid4().hex[:12]}",
            session_id=session_id,
            is_sample_data=False,
            interview_type=config.interview_type,
            job_role=config.job_role,
            difficulty=config.difficulty,
            experience_level=config.experience_level,
            num_questions=config.num_questions,
            language=config.language,
            duration_minutes=config.duration_minutes,
            overall_score=parsed.overall_score,
            criteria_scores=parsed.criteria_scores,
            question_evaluations=merged_evals,
            strengths=[s.strip() for s in parsed.strengths if s.strip()],
            weaknesses=[w.strip() for w in parsed.weaknesses if w.strip()],
            missing_concepts=[m.strip() for m in parsed.missing_concepts if m.strip()],
            improvement_suggestions=[i.strip() for i in parsed.improvement_suggestions if i.strip()],
            final_summary=parsed.final_summary.strip(),
            model=model_name,
        )
        return report, parsed.closing_remark.strip()
