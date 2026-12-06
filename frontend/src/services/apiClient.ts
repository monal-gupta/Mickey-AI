import type { AvatarExpression } from '../types/avatar';
import type { HistoryItem } from '../types/history';
import type {
  InterviewConfig,
  InterviewEvaluationReport,
  InterviewTurn,
  QuestionKind,
} from '../types/interview';
import type { LanguageCode } from '../types/language';

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const apiOrigin = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

const API_BASE_URL = configuredBaseUrl
  ? configuredBaseUrl.replace(/\/+$/, '')
  : `${apiOrigin}/api/v1`;

export interface BackendHealthStatus {
  reachable: boolean;
  phase: string;
  aiConnected: boolean;
  speechConnected: boolean;
  databaseConnected: boolean;
}

export interface AssistantHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AssistantChatPayload {
  message: string;
  language: LanguageCode;
  conversationId?: string | null;
  history: AssistantHistoryTurn[];
}

export interface AssistantChatResult {
  id: string;
  conversationId: string;
  content: string;
  languageSelected: LanguageCode;
  detectedLanguage: LanguageCode;
  avatarExpression: AvatarExpression;
  model: string | null;
  isDemoResponse: boolean;
  createdAt: string;
}

export interface StoredConversationTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  language_code: LanguageCode;
  created_at: string;
}

export interface InterviewStartResult {
  sessionId: string;
  openingMessage: string;
  questionNumber: number;
  totalQuestions: number;
  questionType: QuestionKind;
  category: string;
  question: string;
  focusTip: string;
}

export interface InterviewAnswerResult {
  sessionId: string;
  completed: boolean;
  interviewerFeedback: string;
  nextQuestionNumber: number | null;
  nextQuestionType: QuestionKind | null;
  nextCategory: string | null;
  nextQuestion: string | null;
  nextFocusTip: string | null;
  report: InterviewEvaluationReport | null;
}

export class AssistantApiError extends Error {
  status: number;
  code: string;
  retryable: boolean;

  constructor(message: string, status = 500, code = 'api_error', retryable = true) {
    super(message);
    this.name = 'AssistantApiError';
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

async function parseErrorResponse(response: Response): Promise<AssistantApiError> {
  let errorMessage = `Request failed (${response.status}). Please try again.`;
  let errorCode = 'api_error';
  let retryable = response.status >= 500 || response.status === 429;

  try {
    const errBody = await response.json();
    const detail = errBody?.detail;
    if (typeof detail === 'string') {
      errorMessage = detail;
    } else if (detail && typeof detail === 'object') {
      if (typeof detail.message === 'string') errorMessage = detail.message;
      if (typeof detail.code === 'string') errorCode = detail.code;
      if (typeof detail.retryable === 'boolean') retryable = detail.retryable;
    }
  } catch {
    // Keep default message for non-JSON error bodies
  }

  return new AssistantApiError(errorMessage, response.status, errorCode, retryable);
}

async function postJsonWithTimeout<T>(
  path: string,
  body: unknown,
  timeoutMs = 35_000,
): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    window.clearTimeout(timeout);
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new AssistantApiError(
        'Mickey took longer than expected to reply. Please click Retry.',
        504,
        'request_timeout',
        true,
      );
    }
    throw new AssistantApiError(
      'Cannot reach the MICKEY AI backend server right now. Check that FastAPI is running on port 8000 and click Retry.',
      0,
      'backend_unreachable',
      true,
    );
  }

  window.clearTimeout(timeout);

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  return (await response.json()) as T;
}

function resolveJobRoleString(config: InterviewConfig): string {
  if (config.jobRolePreset === 'Other') {
    return config.customJobRole.trim() || 'General Candidate';
  }
  return config.jobRolePreset;
}

function serializeInterviewConfig(config: InterviewConfig) {
  return {
    interview_type: config.interviewType,
    job_role: resolveJobRoleString(config),
    difficulty: config.difficulty,
    experience_level: config.experienceLevel ?? 'Student / Fresher',
    num_questions: config.numQuestions ?? 5,
    language: config.language === 'auto' ? 'en' : config.language,
    duration_minutes: config.durationMinutes,
  };
}

function serializeTurn(turn: InterviewTurn) {
  return {
    question_number: turn.questionNumber,
    question_type: turn.questionType,
    category: turn.category,
    question: turn.question,
    focus_tip: turn.focusTip,
    answer: turn.answer,
    interviewer_feedback: turn.interviewerFeedback,
  };
}

function mapReportFromApi(raw: Record<string, unknown>): InterviewEvaluationReport {
  const criteria = (raw.criteria_scores ?? {}) as Record<string, unknown>;
  const evals = Array.isArray(raw.question_evaluations) ? raw.question_evaluations : [];

  return {
    reportId: String(raw.report_id ?? ''),
    sessionId: String(raw.session_id ?? ''),
    isSampleData: Boolean(raw.is_sample_data),
    disclaimer: String(
      raw.disclaimer ??
        'Practice Estimate Notice: AI-generated interview scores and feedback are practice coaching estimates, not guaranteed hiring assessments.',
    ),
    interviewType: String(raw.interview_type ?? 'Technical') as InterviewEvaluationReport['interviewType'],
    jobRole: String(raw.job_role ?? 'Developer'),
    difficulty: String(raw.difficulty ?? 'Intermediate') as InterviewEvaluationReport['difficulty'],
    experienceLevel: String(
      raw.experience_level ?? 'Student / Fresher',
    ) as InterviewEvaluationReport['experienceLevel'],
    numQuestions: Number(raw.num_questions ?? evals.length ?? 5),
    language: String(raw.language ?? 'en') as LanguageCode,
    durationMinutes: Number(raw.duration_minutes ?? 20),
    overallScore: Number(raw.overall_score ?? 0),
    criteriaScores: {
      relevance: Number(criteria.relevance ?? 0),
      technicalCorrectness: Number(criteria.technical_correctness ?? 0),
      clarity: Number(criteria.clarity ?? 0),
      completeness: Number(criteria.completeness ?? 0),
      communication: Number(criteria.communication ?? 0),
    },
    questionEvaluations: evals.map((item: Record<string, unknown>) => ({
      questionNumber: Number(item.question_number ?? 1),
      question: String(item.question ?? ''),
      userAnswer: String(item.user_answer ?? ''),
      score: Number(item.score ?? 0),
      feedback: String(item.feedback ?? ''),
      missingConcepts: Array.isArray(item.missing_concepts)
        ? item.missing_concepts.map(String)
        : [],
      improvedAnswer: String(item.improved_answer ?? ''),
    })),
    strengths: Array.isArray(raw.strengths) ? raw.strengths.map(String) : [],
    weaknesses: Array.isArray(raw.weaknesses) ? raw.weaknesses.map(String) : [],
    missingConcepts: Array.isArray(raw.missing_concepts) ? raw.missing_concepts.map(String) : [],
    improvementSuggestions: Array.isArray(raw.improvement_suggestions)
      ? raw.improvement_suggestions.map(String)
      : [],
    finalSummary: String(raw.final_summary ?? ''),
    model: raw.model ? String(raw.model) : null,
    createdAt: String(raw.created_at ?? new Date().toISOString()),
  };
}

/**
 * Checks whether the FastAPI backend server is reachable and reports active integrations.
 */
export async function checkBackendHealth(signal?: AbortSignal): Promise<BackendHealthStatus> {
  try {
    const response = await fetch(`${API_BASE_URL}/health`, { signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    return {
      reachable: true,
      phase: data.integrations?.phase ?? 'day1-gemini-chat',
      aiConnected: Boolean(data.integrations?.ai_connected),
      speechConnected: Boolean(data.integrations?.speech_stt_connected),
      databaseConnected: Boolean(data.integrations?.database_connected),
    };
  } catch {
    return {
      reachable: false,
      phase: '1-foundation',
      aiConnected: false,
      speechConnected: false,
      databaseConnected: false,
    };
  }
}

/**
 * Sends a multi-turn message to the FastAPI Gemini assistant endpoint.
 */
export async function sendAssistantMessage(
  payload: AssistantChatPayload,
): Promise<AssistantChatResult> {
  const data = await postJsonWithTimeout<Record<string, unknown>>('/assistant', {
    message: payload.message,
    language: payload.language,
    conversation_id: payload.conversationId ?? null,
    history: payload.history,
  });

  return {
    id: String(data.id ?? `msg-${Date.now()}`),
    conversationId: String(data.conversation_id ?? payload.conversationId ?? `conv-${Date.now()}`),
    content: String(data.content ?? ''),
    languageSelected: (data.language_selected ?? payload.language) as LanguageCode,
    detectedLanguage: (data.detected_language_preview ?? payload.language) as LanguageCode,
    avatarExpression: (data.avatar_expression ?? 'warm') as AvatarExpression,
    model: data.model ? String(data.model) : null,
    isDemoResponse: Boolean(data.is_demo_response),
    createdAt: String(data.created_at ?? new Date().toISOString()),
  };
}

/**
 * Starts a new adaptive Gemini mock interview session.
 */
export async function startInterviewSession(
  config: InterviewConfig,
): Promise<InterviewStartResult> {
  const data = await postJsonWithTimeout<Record<string, unknown>>(
    '/interviews/start',
    serializeInterviewConfig(config),
  );

  return {
    sessionId: String(data.session_id),
    openingMessage: String(data.opening_message ?? ''),
    questionNumber: Number(data.question_number ?? 1),
    totalQuestions: Number(data.total_questions ?? config.numQuestions),
    questionType: (data.question_type === 'follow_up' ? 'follow_up' : 'core') as QuestionKind,
    category: String(data.category ?? 'General'),
    question: String(data.question ?? ''),
    focusTip: String(data.focus_tip ?? ''),
  };
}

/**
 * Submits a candidate interview answer and gets adaptive feedback + next question or final evaluation.
 */
export async function submitInterviewAnswer(params: {
  sessionId: string;
  config: InterviewConfig;
  history: InterviewTurn[];
  currentQuestionNumber: number;
  currentQuestionType: QuestionKind;
  currentCategory: string;
  currentQuestion: string;
  currentFocusTip: string;
  answer: string;
}): Promise<InterviewAnswerResult> {
  const data = await postJsonWithTimeout<Record<string, unknown>>('/interviews/answer', {
    session_id: params.sessionId,
    config: serializeInterviewConfig(params.config),
    history: params.history.map(serializeTurn),
    current_question_number: params.currentQuestionNumber,
    current_question_type: params.currentQuestionType,
    current_category: params.currentCategory,
    current_question: params.currentQuestion,
    current_focus_tip: params.currentFocusTip,
    answer: params.answer,
  });

  return {
    sessionId: String(data.session_id),
    completed: Boolean(data.completed),
    interviewerFeedback: String(data.interviewer_feedback ?? ''),
    nextQuestionNumber:
      typeof data.next_question_number === 'number' ? data.next_question_number : null,
    nextQuestionType:
      data.next_question_type === 'follow_up'
        ? 'follow_up'
        : data.next_question_type === 'core'
          ? 'core'
          : null,
    nextCategory: data.next_category ? String(data.next_category) : null,
    nextQuestion: data.next_question ? String(data.next_question) : null,
    nextFocusTip: data.next_focus_tip ? String(data.next_focus_tip) : null,
    report:
      data.report && typeof data.report === 'object'
        ? mapReportFromApi(data.report as Record<string, unknown>)
        : null,
  };
}

/**
 * Generates an evaluation report for an ended/partial interview session.
 */
export async function evaluateInterviewSession(params: {
  sessionId: string;
  config: InterviewConfig;
  turns: InterviewTurn[];
}): Promise<InterviewEvaluationReport> {
  const data = await postJsonWithTimeout<Record<string, unknown>>('/interviews/evaluate', {
    session_id: params.sessionId,
    config: serializeInterviewConfig(params.config),
    turns: params.turns.map(serializeTurn),
  });
  return mapReportFromApi(data);
}

/**
 * Fetches a saved interview report from SQLite by report_id or session_id.
 */
export async function fetchInterviewReport(
  reportId: string,
): Promise<InterviewEvaluationReport | null> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/interviews/reports/${encodeURIComponent(reportId)}`,
    );
    if (!response.ok) return null;
    const data = (await response.json()) as Record<string, unknown>;
    return mapReportFromApi(data);
  } catch {
    return null;
  }
}

export async function deleteInterviewReportApi(reportId: string): Promise<boolean> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/interviews/reports/${encodeURIComponent(reportId)}`,
      { method: 'DELETE' },
    );
    if (!response.ok) return false;
    const data = await response.json();
    return Boolean(data?.deleted);
  } catch {
    return false;
  }
}

export async function deleteConversationApi(conversationId: string): Promise<boolean> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/assistant/conversations/${encodeURIComponent(conversationId)}`,
      { method: 'DELETE' },
    );
    if (!response.ok) return false;
    const data = await response.json();
    return Boolean(data?.deleted);
  } catch {
    return false;
  }
}

export async function fetchHistoryEntries(signal?: AbortSignal): Promise<HistoryItem[] | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/history`, { signal });
    if (!response.ok) return null;
    const data = await response.json();
    const rawItems = Array.isArray(data?.items) ? data.items : [];
    return rawItems.map((item: Record<string, unknown>) => ({
      id: String(item.id),
      kind: item.kind === 'interview' ? 'interview' : 'conversation',
      title: String(item.title ?? 'Conversation'),
      language: String(item.language ?? 'auto') as LanguageCode,
      preview: String(item.preview ?? ''),
      messageCount: Number(item.message_count ?? 0),
      updatedAt: item.updated_at
        ? new Date(String(item.updated_at)).toLocaleString([], {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : 'Recently',
      durationLabel: item.duration_label ? String(item.duration_label) : undefined,
      sampleScore: typeof item.overall_score === 'number' ? item.overall_score : undefined,
      reportId: item.report_id ? String(item.report_id) : undefined,
      isSampleData: Boolean(item.is_sample_data),
      snippetMessages: Array.isArray(item.snippet_messages)
        ? (item.snippet_messages as Array<{ speaker: 'You' | 'Mickey'; text: string }>)
        : undefined,
    }));
  } catch {
    return null;
  }
}

export async function fetchConversationMessages(
  conversationId: string,
): Promise<StoredConversationTurn[] | null> {
  try {
    const response = await fetch(
      `${API_BASE_URL}/assistant/conversations/${encodeURIComponent(conversationId)}`,
    );
    if (!response.ok) return null;
    return (await response.json()) as StoredConversationTurn[];
  } catch {
    return null;
  }
}

export async function postDemoAssistantReply(
  message: string,
  language: string,
): Promise<{ content: string; detectedLanguage: string; fromBackend: boolean } | null> {
  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 1600);
    const response = await fetch(`${API_BASE_URL}/assistant/demo-reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message, language }),
      signal: controller.signal,
    });
    window.clearTimeout(timeout);
    if (!response.ok) return null;
    const data = await response.json();
    return {
      content: String(data.content),
      detectedLanguage: String(data.detected_language_preview ?? language),
      fromBackend: true,
    };
  } catch {
    return null;
  }
}
