import { useId, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, Compass, Minus, Plus } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { INTERVIEW_LANGUAGES } from '../services/languages';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { DemoNotice } from '../components/common/DemoNotice';
import { LanguageSelector } from '../components/common/LanguageSelector';
import { OptionSelectorGroup, type OptionChoice } from '../components/interview/OptionSelectorGroup';
import type {
  ExperienceLevel,
  InterviewDifficulty,
  InterviewDuration,
  InterviewType,
  JobRolePreset,
} from '../types/interview';

const INTERVIEW_TYPES: OptionChoice<InterviewType>[] = [
  { value: 'Technical', label: 'Technical', description: 'Projects, concepts, debugging & system thinking' },
  { value: 'HR', label: 'HR', description: 'Background, motivation, team fit & communication' },
  { value: 'Behavioral', label: 'Behavioral', description: 'STAR stories, ownership & deadline trade-offs' },
  { value: 'General', label: 'General', description: 'Warm mixed conversation to build fluency' },
];

const JOB_ROLES: OptionChoice<JobRolePreset>[] = [
  { value: 'Frontend Developer', label: 'Frontend Developer' },
  { value: 'Python Backend Engineer', label: 'Python Backend Engineer' },
  { value: 'Data Analyst', label: 'Data Analyst' },
  { value: 'Product Manager', label: 'Product Manager' },
  { value: 'Software Developer Intern', label: 'Software Developer Intern' },
  { value: 'Other', label: 'Other' },
];

const DIFFICULTIES: OptionChoice<InterviewDifficulty>[] = [
  { value: 'Beginner', label: 'Beginner', description: 'Supportive warm-up questions' },
  { value: 'Intermediate', label: 'Intermediate', description: 'Balanced real-world interview level' },
  { value: 'Advanced', label: 'Advanced', description: 'Deeper probing & trade-off depth' },
];

const EXPERIENCE_LEVELS: OptionChoice<ExperienceLevel>[] = [
  { value: 'Student / Fresher', label: 'Student / Fresher', description: 'Projects, fundamentals & potential' },
  { value: '1-3 years', label: '1-3 years', description: 'Production delivery & debugging' },
  { value: '3+ years', label: '3+ years', description: 'Architecture, ownership & leadership' },
];

const DURATIONS: OptionChoice<InterviewDuration>[] = [
  { value: 10, label: '10 minutes', description: 'Quick sprint' },
  { value: 20, label: '20 minutes', description: 'Standard mock round' },
  { value: 30, label: '30 minutes', description: 'Full deep-dive practice' },
];

const QUESTION_PRESETS = [3, 5, 7, 10] as const;

export function InterviewSetup() {
  useDocumentTitle('Interview Setup');
  const navigate = useNavigate();
  const {
    interviewConfig,
    setInterviewConfig,
    setInterviewAnswers,
    setActiveInterviewReport,
  } = useAppContext();
  const customRoleId = useId();

  const updateQuestionCount = (next: number) => {
    const clamped = Math.max(3, Math.min(10, Math.round(next)));
    setInterviewConfig({ ...interviewConfig, numQuestions: clamped });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setInterviewAnswers([]);
    setActiveInterviewReport(null);
    navigate('/interview/room');
  };

  return (
    <div className="mx-auto max-w-4xl space-y-7 px-4 py-8 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <Badge tone="sage">
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Mock Interview Studio</span>
        </Badge>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)]">
          Set up your practice session
        </h1>
        <p className="max-w-2xl text-sm sm:text-base text-[var(--ink-secondary)] leading-relaxed">
          Choose the round style, role, difficulty, experience level, question count, and language
          that match what you are preparing for. Mickey will interview you adaptively and generate a
          structured evaluation report.
        </p>
      </div>

      <DemoNotice
        tone="sage"
        title="Adaptive AI Interview & Practice Estimates"
        message="Mickey runs a live Gemini mock interview with adaptive follow-ups, voice playback, and browser microphone input. Scores and feedback are AI-generated practice estimates to help you improve — not formal hiring evaluations."
      />

      <Card tone="white" className="p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-8">
          <OptionSelectorGroup
            legend="1. Interview category"
            name="interviewType"
            options={INTERVIEW_TYPES}
            value={interviewConfig.interviewType}
            onChange={(interviewType) =>
              setInterviewConfig({ ...interviewConfig, interviewType })
            }
          />

          <div className="space-y-3">
            <OptionSelectorGroup
              legend="2. Target job role"
              name="jobRolePreset"
              options={JOB_ROLES}
              value={interviewConfig.jobRolePreset}
              onChange={(jobRolePreset) =>
                setInterviewConfig({ ...interviewConfig, jobRolePreset })
              }
              columnsClassName="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
            />

            {interviewConfig.jobRolePreset === 'Other' && (
              <div className="pt-1">
                <label
                  htmlFor={customRoleId}
                  className="block text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)] mb-1.5"
                >
                  Specify your role
                </label>
                <input
                  id={customRoleId}
                  type="text"
                  required
                  value={interviewConfig.customJobRole}
                  onChange={(e) =>
                    setInterviewConfig({ ...interviewConfig, customJobRole: e.target.value })
                  }
                  placeholder="e.g., Cloud Support Associate, UI/UX Designer, QA Engineer"
                  className="w-full min-h-[44px] rounded-2xl border border-[var(--border-control)] bg-[var(--bg-surface-soft)] px-4 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/80"
                />
              </div>
            )}
          </div>

          <OptionSelectorGroup
            legend="3. Difficulty level"
            name="difficulty"
            options={DIFFICULTIES}
            value={interviewConfig.difficulty}
            onChange={(difficulty) => setInterviewConfig({ ...interviewConfig, difficulty })}
            columnsClassName="grid-cols-1 sm:grid-cols-3"
          />

          <OptionSelectorGroup
            legend="4. Experience level (optional calibration)"
            name="experienceLevel"
            options={EXPERIENCE_LEVELS}
            value={interviewConfig.experienceLevel}
            onChange={(experienceLevel) =>
              setInterviewConfig({ ...interviewConfig, experienceLevel })
            }
            columnsClassName="grid-cols-1 sm:grid-cols-3"
          />

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-2.5">
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                5. Number of questions (3–10)
              </p>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-[var(--ink-primary)]">
                    Total prompts in round
                  </span>
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateQuestionCount(interviewConfig.numQuestions - 1)}
                      disabled={interviewConfig.numQuestions <= 3}
                      aria-label="Decrease question count"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--ink-primary)] transition-colors hover:bg-[var(--accent-lavender)]/40 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className="min-w-[3.2rem] text-center text-base font-semibold text-[var(--ink-primary)]">
                      {interviewConfig.numQuestions} Qs
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQuestionCount(interviewConfig.numQuestions + 1)}
                      disabled={interviewConfig.numQuestions >= 10}
                      aria-label="Increase question count"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--ink-primary)] transition-colors hover:bg-[var(--accent-lavender)]/40 disabled:opacity-45 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {QUESTION_PRESETS.map((preset) => {
                    const active = interviewConfig.numQuestions === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => updateQuestionCount(preset)}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--accent-brand-solid)] text-[var(--accent-brand-text)]'
                            : 'border border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        {preset} questions
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                6. Interview language
              </p>
              <LanguageSelector
                value={interviewConfig.language === 'auto' ? 'en' : interviewConfig.language}
                options={INTERVIEW_LANGUAGES}
                onChange={(language) => setInterviewConfig({ ...interviewConfig, language })}
                label="Choose interview language"
                showStatusHint
              />
            </div>
          </div>

          <OptionSelectorGroup
            legend="7. Session timer target"
            name="durationMinutes"
            options={DURATIONS}
            value={interviewConfig.durationMinutes}
            onChange={(durationMinutes) =>
              setInterviewConfig({ ...interviewConfig, durationMinutes })
            }
            columnsClassName="grid-cols-1 sm:grid-cols-3"
          />

          <div className="flex flex-col gap-3 border-t border-[var(--border-subtle)] pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="inline-flex items-center gap-2 text-xs sm:text-sm text-[var(--ink-secondary)]">
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {interviewConfig.interviewType} &bull; {interviewConfig.difficulty} &bull;{' '}
                {interviewConfig.numQuestions} questions &bull; {interviewConfig.durationMinutes}{' '}
                min timer
              </span>
            </p>

            <button
              type="submit"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[var(--accent-brand-solid)] px-7 py-3 text-base font-semibold text-[var(--accent-brand-text)] shadow-sm transition-all hover:bg-[var(--accent-brand-solid-hover)] cursor-pointer"
            >
              <span>Let&apos;s Begin</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </Card>
    </div>
  );
}
