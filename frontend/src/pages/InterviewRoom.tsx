import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Lightbulb,
  Loader2,
  MessageSquareHeart,
  PhoneOff,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import {
  evaluateInterviewSession,
  startInterviewSession,
  submitInterviewAnswer,
} from '../services/apiClient';
import { resolveRoleLabel } from '../services/demoInterview';
import { getLanguageOption } from '../services/languages';
import { HumanAvatar } from '../components/avatar/HumanAvatar';
import { AudioPlaybackControls } from '../components/voice/AudioPlaybackControls';
import { MicrophoneButton } from '../components/voice/MicrophoneButton';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { DemoNotice } from '../components/common/DemoNotice';
import { Button } from '../components/common/Button';
import type { AvatarActivityState } from '../types/avatar';
import type { InterviewEvaluationReport, InterviewTurn, QuestionKind } from '../types/interview';

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface ActiveQuestionState {
  questionNumber: number;
  totalQuestions: number;
  questionType: QuestionKind;
  category: string;
  question: string;
  focusTip: string;
}

export function InterviewRoom() {
  useDocumentTitle('Interview Room');
  const navigate = useNavigate();
  const {
    interviewConfig,
    settings,
    updateSettings,
    speech,
    saveInterviewReportLocal,
    addHistoryEntry,
    refreshHistory,
  } = useAppContext();

  const roleLabel = resolveRoleLabel(interviewConfig);
  const langLabel = getLanguageOption(interviewConfig.language).name;

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [openingMessage, setOpeningMessage] = useState('');
  const [currentQuestion, setCurrentQuestion] = useState<ActiveQuestionState | null>(null);
  const [turns, setTurns] = useState<InterviewTurn[]>([]);
  const [lastFeedback, setLastFeedback] = useState<string | null>(null);
  const [draftTranscript, setDraftTranscript] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(interviewConfig.durationMinutes * 60);
  const [showTip, setShowTip] = useState(false);

  const [isStarting, setIsStarting] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastSpokenText, setLastSpokenText] = useState('');

  const transcriptId = useId();
  const initializedRef = useRef(false);

  const recognition = useSpeechRecognition({
    language: interviewConfig.language,
    onFinalTranscript: (text) => {
      setDraftTranscript((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
    },
    onBeforeStart: () => {
      speech.stop();
    },
  });

  const speakPrompt = useCallback(
    (text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      setLastSpokenText(cleaned);
      if (settings.autoSpeakReplies && !isMuted) {
        speech.speak(cleaned, {
          messageId: currentQuestion ? `q-${currentQuestion.questionNumber}` : 'opening',
          language: interviewConfig.language,
          rate: settings.speakingRate,
        });
      }
    },
    [currentQuestion, interviewConfig.language, isMuted, settings.autoSpeakReplies, settings.speakingRate, speech],
  );

  const startSession = useCallback(async () => {
    setIsStarting(true);
    setErrorMessage(null);
    try {
      const started = await startInterviewSession(interviewConfig);
      setSessionId(started.sessionId);
      setOpeningMessage(started.openingMessage);
      setTurns([]);
      setLastFeedback(null);
      setDraftTranscript('');
      setShowTip(false);
      setCurrentQuestion({
        questionNumber: started.questionNumber,
        totalQuestions: started.totalQuestions,
        questionType: started.questionType,
        category: started.category,
        question: started.question,
        focusTip: started.focusTip,
      });
      speakPrompt(`${started.openingMessage} ${started.question}`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not start the mock interview session. Check that the backend is running.',
      );
    } finally {
      setIsStarting(false);
    }
  }, [interviewConfig, speakPrompt]);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    void startSession();
    return () => {
      speech.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Countdown timer
  useEffect(() => {
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const finalizeReportAndNavigate = useCallback(
    async (report: InterviewEvaluationReport) => {
      speech.stop();
      recognition.stopListening();
      saveInterviewReportLocal(report);
      addHistoryEntry({
        id: report.reportId,
        reportId: report.reportId,
        kind: 'interview',
        title: `${report.interviewType} Mock — ${report.jobRole}`,
        language: report.language,
        preview: `Score ${report.overallScore}/100 • ${report.finalSummary.slice(0, 120)}`,
        messageCount: report.questionEvaluations.length * 2,
        updatedAt: 'Just now (This session)',
        durationLabel: `${interviewConfig.durationMinutes} min`,
        sampleScore: report.overallScore,
        isSampleData: false,
      });
      await refreshHistory();
      navigate(`/interview/report/${encodeURIComponent(report.reportId)}`);
    },
    [
      addHistoryEntry,
      interviewConfig.durationMinutes,
      navigate,
      recognition,
      refreshHistory,
      saveInterviewReportLocal,
      speech,
    ],
  );

  const handleSubmitAnswer = async () => {
    if (!sessionId || !currentQuestion || isSubmitting || isEvaluating) return;
    const answerText = draftTranscript.trim();
    if (!answerText) {
      setErrorMessage('Please speak or type your answer before submitting.');
      return;
    }

    if (recognition.isListening) {
      recognition.stopListening();
    }
    speech.stop();
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const result = await submitInterviewAnswer({
        sessionId,
        config: interviewConfig,
        history: turns,
        currentQuestionNumber: currentQuestion.questionNumber,
        currentQuestionType: currentQuestion.questionType,
        currentCategory: currentQuestion.category,
        currentQuestion: currentQuestion.question,
        currentFocusTip: currentQuestion.focusTip,
        answer: answerText,
      });

      const completedTurn: InterviewTurn = {
        questionNumber: currentQuestion.questionNumber,
        questionType: currentQuestion.questionType,
        category: currentQuestion.category,
        question: currentQuestion.question,
        focusTip: currentQuestion.focusTip,
        answer: answerText,
        interviewerFeedback: result.interviewerFeedback,
      };
      const updatedTurns = [...turns, completedTurn];
      setTurns(updatedTurns);
      setLastFeedback(result.interviewerFeedback);

      if (result.completed && result.report) {
        await finalizeReportAndNavigate(result.report);
        return;
      }

      if (result.nextQuestion) {
        setCurrentQuestion({
          questionNumber: result.nextQuestionNumber ?? currentQuestion.questionNumber + 1,
          totalQuestions: interviewConfig.numQuestions,
          questionType: result.nextQuestionType ?? 'core',
          category: result.nextCategory ?? interviewConfig.interviewType,
          question: result.nextQuestion,
          focusTip: result.nextFocusTip ?? 'Be specific and share a clear example.',
        });
        setDraftTranscript('');
        setShowTip(false);
        speakPrompt(`${result.interviewerFeedback} ${result.nextQuestion}`);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Failed to submit your answer. Please retry.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEndAndEvaluate = async () => {
    if (isEvaluating || isSubmitting) return;
    if (recognition.isListening) {
      recognition.stopListening();
    }
    speech.stop();

    const pendingAnswer = draftTranscript.trim();
    const turnsToEvaluate: InterviewTurn[] =
      currentQuestion && pendingAnswer
        ? [
            ...turns,
            {
              questionNumber: currentQuestion.questionNumber,
              questionType: currentQuestion.questionType,
              category: currentQuestion.category,
              question: currentQuestion.question,
              focusTip: currentQuestion.focusTip,
              answer: pendingAnswer,
              interviewerFeedback: '',
            },
          ]
        : turns;

    if (!sessionId || turnsToEvaluate.length === 0) {
      navigate('/interview/setup');
      return;
    }

    setIsEvaluating(true);
    setErrorMessage(null);
    try {
      const report = await evaluateInterviewSession({
        sessionId,
        config: interviewConfig,
        turns: turnsToEvaluate,
      });
      await finalizeReportAndNavigate(report);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not generate the evaluation report. Please retry.',
      );
      setIsEvaluating(false);
    }
  };

  const totalQuestions = currentQuestion?.totalQuestions ?? interviewConfig.numQuestions;
  const activeQuestionNumber = currentQuestion?.questionNumber ?? 1;
  const progressPercent = Math.min(
    100,
    Math.round((activeQuestionNumber / Math.max(1, totalQuestions)) * 100),
  );

  // Strict avatar state priority: listening > thinking > speaking > idle
  const avatarState: AvatarActivityState = recognition.isListening
    ? 'listening'
    : isStarting || isSubmitting || isEvaluating
      ? 'thinking'
      : speech.status === 'speaking'
        ? 'speaking'
        : 'idle';

  const avatarExpression = recognition.isListening
    ? 'attentive'
    : isStarting || isSubmitting || isEvaluating
      ? 'thinking'
      : 'warm';

  const playbackState = {
    status: speech.status,
    activeMessageId: currentQuestion ? `q-${currentQuestion.questionNumber}` : null,
    isPlaying: speech.status === 'speaking',
    isPaused: speech.status === 'paused',
    isMuted,
    playbackRate: settings.speakingRate,
    rate: settings.speakingRate,
    isSupported: speech.isSupported,
    activeVoiceLabel: speech.selectedVoice
      ? `${speech.selectedVoice.name} (${speech.selectedVoice.lang})`
      : null,
    availabilityNotice: speech.availabilityNotice,
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Progress & Controls Bar */}
      <div className="flex flex-col gap-4 rounded-[1.75rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="lavender">{interviewConfig.interviewType}</Badge>
              <Badge tone="sage">{interviewConfig.difficulty}</Badge>
              <Badge tone="cream">{interviewConfig.experienceLevel}</Badge>
              <Badge tone="cream">{langLabel}</Badge>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-semibold text-[var(--ink-primary)] pt-1">
              {roleLabel} &mdash; Mock Interview Room
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              aria-label="Remaining session time"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-2 text-sm font-semibold text-[var(--ink-primary)]"
            >
              <Clock className="h-4 w-4 text-[var(--ink-secondary)]" aria-hidden="true" />
              <span>{formatClock(secondsLeft)}</span>
            </div>

            <Button
              variant="danger"
              size="sm"
              onClick={handleEndAndEvaluate}
              disabled={isStarting || isSubmitting || isEvaluating}
            >
              {isEvaluating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <PhoneOff className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{turns.length > 0 || draftTranscript.trim() ? 'End & Evaluate' : 'Exit Room'}</span>
            </Button>
          </div>
        </div>

        {/* Interview Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--ink-secondary)]">
            <span>
              Question {activeQuestionNumber} of {totalQuestions}
            </span>
            <span>{progressPercent}% complete</span>
          </div>
          <div
            role="progressbar"
            aria-label="Interview progress"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-subtle)]"
          >
            <div
              className="h-full rounded-full bg-[#685285] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      <DemoNotice
        tone="cream"
        title="Live Gemini Adaptive Interview"
        message="Mickey listens to your answer, gives brief feedback, and asks an adaptive follow-up or next question. Speak using the microphone or type directly — you can edit your transcript before submitting."
      />

      {errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5B8C0] bg-[var(--tint-blush)]/75 px-4 py-3 text-sm text-[#572A35]"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          {!currentQuestion && (
            <Button variant="secondary" size="sm" onClick={() => void startSession()}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          )}
        </div>
      )}

      {/* Main Split Stage */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: 3D Avatar + Voice Playback + Mic Controls */}
        <Card tone="cream" className="flex flex-col items-center gap-4 p-6 lg:col-span-5">
          <HumanAvatar
            state={avatarState}
            isSpeaking={speech.isSpeaking}
            expression={avatarExpression}
            personaMode="interviewer"
            rendererMode={settings.avatarRenderer}
            enableIdleMotion={settings.avatarIdleMotion}
            audioLevel={speech.mouthOpenness}
            mouthOpenness={speech.mouthOpenness}
            lipSyncFrame={speech.lipSyncFrame}
            subtitleText={
              settings.showSubtitles
                ? currentQuestion?.question ?? (isStarting ? 'Preparing your interview...' : undefined)
                : undefined
            }
            size="md"
          />

          <div className="w-full space-y-3">
            <AudioPlaybackControls
              playback={playbackState}
              onPlay={() => {
                const textToSpeak =
                  lastSpokenText ||
                  (currentQuestion
                    ? `${openingMessage ? `${openingMessage} ` : ''}${currentQuestion.question}`
                    : '');
                if (!textToSpeak.trim()) return;
                setIsMuted(false);
                speech.speak(textToSpeak, {
                  messageId: currentQuestion ? `q-${currentQuestion.questionNumber}` : 'opening',
                  language: interviewConfig.language,
                  rate: settings.speakingRate,
                });
              }}
              onPause={speech.pause}
              onResume={speech.resume}
              onStop={speech.stop}
              onToggleMute={() => {
                setIsMuted((prev) => {
                  const next = !prev;
                  if (next) speech.stop();
                  return next;
                });
              }}
              onRateChange={(rate) => updateSettings({ speakingRate: rate })}
            />
            {speech.availabilityNotice && (
              <p className="text-[11px] text-[var(--ink-secondary)] text-center">
                {speech.availabilityNotice}
              </p>
            )}
          </div>

          <div className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-center text-xs text-[var(--ink-secondary)]">
            <p className="font-semibold text-[var(--ink-primary)]">Candidate Microphone</p>
            <p className="mt-0.5 mb-3">
              {recognition.isSupported
                ? 'Tap Speak to dictate your answer into the transcript box below.'
                : 'Speech recognition is unavailable in this browser — type your answer directly.'}
            </p>
            <div className="flex justify-center">
              <MicrophoneButton
                isActive={recognition.isListening}
                onToggle={recognition.toggleListening}
                disabled={!recognition.isSupported || isStarting || isSubmitting || isEvaluating}
                label="Toggle candidate microphone"
                idleText="Speak Answer"
                activeText="Listening... (Tap to stop)"
              />
            </div>
            {recognition.interimTranscript && (
              <p className="mt-2 rounded-xl bg-[var(--bg-surface-soft)] px-3 py-1.5 text-left text-xs italic text-[var(--ink-secondary)]">
                Hearing: {recognition.interimTranscript}
              </p>
            )}
            {recognition.localeNote && (
              <p className="mt-2 text-[11px] text-[var(--ink-secondary)]">{recognition.localeNote}</p>
            )}
            {recognition.errorMessage && (
              <p className="mt-2 text-[11px] text-[#7A2E3F]">{recognition.errorMessage}</p>
            )}
          </div>
        </Card>

        {/* Right: Question Card + Answer Transcription */}
        <div className="space-y-5 lg:col-span-7">
          {openingMessage && turns.length === 0 && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--tint-lavender)]/45 px-4 py-3 text-sm text-[var(--ink-primary)]">
              <strong className="font-semibold">Mickey:</strong> {openingMessage}
            </div>
          )}

          {lastFeedback && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#BED8C8] bg-[var(--tint-sage)]/55 px-4 py-3 text-sm text-[#2A4234]">
              <MessageSquareHeart className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <span className="font-semibold">Mickey&apos;s feedback: </span>
                <span>{lastFeedback}</span>
              </div>
            </div>
          )}

          <Card tone="white" className="p-6 sm:p-7 space-y-4">
            {isStarting || !currentQuestion ? (
              <div className="flex items-center gap-3 py-6 text-sm text-[var(--ink-secondary)]">
                <Loader2 className="h-5 w-5 animate-spin text-[#685285]" aria-hidden="true" />
                <span>Mickey is preparing your first question...</span>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="blush">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{currentQuestion.category}</span>
                    </Badge>
                    <Badge
                      tone={currentQuestion.questionType === 'follow_up' ? 'lavender' : 'cream'}
                    >
                      {currentQuestion.questionType === 'follow_up'
                        ? 'Follow-up Probe'
                        : 'Core Question'}
                    </Badge>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowTip((prev) => !prev)}
                    aria-expanded={showTip}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-surface-soft)] px-3 py-1 text-xs font-semibold text-[var(--ink-primary)] border border-[var(--border-subtle)] hover:bg-[var(--tint-lavender)]/45 cursor-pointer"
                  >
                    <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{showTip ? 'Hide Tip' : 'Coaching Tip'}</span>
                  </button>
                </div>

                <h2 className="font-display text-xl sm:text-2xl font-semibold leading-snug text-[var(--ink-primary)]">
                  {currentQuestion.question}
                </h2>

                {showTip && (
                  <div className="rounded-2xl border border-[#BED8C8] bg-[var(--tint-sage)]/55 px-4 py-3 text-xs sm:text-sm text-[#314A3B]">
                    <strong className="font-semibold">Tip:</strong> {currentQuestion.focusTip}
                  </div>
                )}
              </>
            )}
          </Card>

          {/* Answer Transcription Card */}
          <Card tone="white" className="p-6 sm:p-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor={transcriptId}
                className="text-sm font-semibold text-[var(--ink-primary)]"
              >
                Your Answer (Voice Transcript or Typed)
              </label>
              <span className="text-xs text-[var(--ink-secondary)]">
                {turns.length} answer{turns.length === 1 ? '' : 's'} submitted
              </span>
            </div>

            <textarea
              id={transcriptId}
              rows={5}
              value={draftTranscript}
              onChange={(e) => setDraftTranscript(e.target.value)}
              disabled={isStarting || isSubmitting || isEvaluating}
              placeholder="Click 'Speak Answer' above or type your response here. You can edit your transcript freely before submitting..."
              className="w-full resize-y rounded-2xl border border-[var(--border-control)] bg-[var(--bg-surface-soft)] p-4 text-sm sm:text-[15px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/85 focus:bg-[var(--bg-surface)] disabled:opacity-60"
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-[var(--ink-secondary)]">
                {isEvaluating
                  ? 'Evaluating your interview and building your report...'
                  : isSubmitting
                    ? 'Mickey is reviewing your answer...'
                    : 'Review your answer, then submit to continue.'}
              </p>

              <Button
                variant="primary"
                onClick={() => void handleSubmitAnswer()}
                disabled={
                  isStarting ||
                  isSubmitting ||
                  isEvaluating ||
                  !currentQuestion ||
                  !draftTranscript.trim()
                }
              >
                {isSubmitting || isEvaluating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{isEvaluating ? 'Generating Report...' : 'Reviewing...'}</span>
                  </>
                ) : activeQuestionNumber < totalQuestions ? (
                  <>
                    <span>Submit Answer</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Submit &amp; View Evaluation</span>
                  </>
                )}
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
