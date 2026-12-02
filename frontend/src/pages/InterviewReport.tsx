import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Loader2,
  MessageSquareQuote,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { fetchInterviewReport } from '../services/apiClient';
import { buildSampleStructuredReport } from '../services/demoInterview';
import { getLanguageOption } from '../services/languages';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { DemoNotice } from '../components/common/DemoNotice';
import { OverallScoreRing, SkillBreakdownChart } from '../components/interview/ScoreCharts';
import type { InterviewEvaluationReport, ScoreMetric } from '../types/interview';

export function InterviewReport() {
  useDocumentTitle('Interview Evaluation Report');
  const { reportId } = useParams<{ reportId?: string }>();
  const {
    interviewConfig,
    activeInterviewReport,
    savedInterviewReports,
    saveInterviewReportLocal,
  } = useAppContext();

  const localMatch = useMemo(() => {
    if (reportId) {
      if (
        activeInterviewReport &&
        (activeInterviewReport.reportId === reportId ||
          activeInterviewReport.sessionId === reportId)
      ) {
        return activeInterviewReport;
      }
      return (
        savedInterviewReports.find(
          (item) => item.reportId === reportId || item.sessionId === reportId,
        ) ?? null
      );
    }
    return activeInterviewReport ?? savedInterviewReports[0] ?? null;
  }, [activeInterviewReport, reportId, savedInterviewReports]);

  const [fetchedReport, setFetchedReport] = useState<InterviewEvaluationReport | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(reportId && !localMatch));
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!reportId || localMatch) {
      setIsLoading(false);
      setNotFound(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setNotFound(false);

    fetchInterviewReport(reportId).then((loaded) => {
      if (cancelled) return;
      if (loaded) {
        setFetchedReport(loaded);
        saveInterviewReportLocal(loaded);
      } else {
        setNotFound(true);
      }
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [localMatch, reportId, saveInterviewReportLocal]);

  const report: InterviewEvaluationReport = useMemo(() => {
    if (localMatch) return localMatch;
    if (fetchedReport) return fetchedReport;
    return buildSampleStructuredReport(interviewConfig);
  }, [fetchedReport, interviewConfig, localMatch]);

  const languageLabel = getLanguageOption(report.language).name;

  const criteriaMetrics: ScoreMetric[] = useMemo(
    () => [
      {
        label: 'Relevance',
        score: report.criteriaScores.relevance,
        tone: 'lavender',
        summary: 'How directly your answers addressed each question and prompt.',
      },
      {
        label: 'Technical Correctness',
        score: report.criteriaScores.technicalCorrectness,
        tone: 'sage',
        summary: 'Accuracy of concepts, reasoning, trade-offs, and practical examples.',
      },
      {
        label: 'Clarity',
        score: report.criteriaScores.clarity,
        tone: 'blush',
        summary: 'Structure, conciseness, and ease of following your explanation.',
      },
      {
        label: 'Completeness',
        score: report.criteriaScores.completeness,
        tone: 'cream',
        summary: 'Coverage of key details, edge cases, and measurable outcomes.',
      },
      {
        label: 'Communication',
        score: report.criteriaScores.communication,
        tone: 'lavender',
        summary: 'Confidence, pacing, and natural interviewer-candidate rapport.',
      },
    ],
    [report.criteriaScores],
  );

  if (isLoading) {
    return (
      <div className="mx-auto flex max-w-4xl flex-col items-center justify-center gap-3 px-4 py-20 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#685285]" aria-hidden="true" />
        <p className="text-sm font-medium text-[var(--ink-secondary)]">
          Loading your saved interview evaluation report...
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={report.isSampleData ? 'blush' : 'sage'}>
              {report.isSampleData ? 'Sample Preview Report' : 'Saved AI Evaluation'}
            </Badge>
            <Badge tone="lavender">{report.interviewType}</Badge>
            <Badge tone="sage">{report.jobRole}</Badge>
            <Badge tone="cream">{report.difficulty}</Badge>
            <Badge tone="cream">{languageLabel}</Badge>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)]">
            Your Interview Feedback Summary
          </h1>
          <p className="text-sm sm:text-base text-[var(--ink-secondary)]">
            Structured 5-criteria evaluation, question-by-question coaching, and stronger answer
            models to guide your next round.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/interview/setup"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--accent-brand-solid)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-brand-text)] hover:bg-[var(--accent-brand-solid-hover)]"
          >
            <span>Practice Another Round</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            to="/history"
            className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-surface-soft)]"
          >
            History
          </Link>
          <Link
            to="/assistant"
            className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-surface-soft)]"
          >
            Discuss with Mickey
          </Link>
        </div>
      </div>

      {notFound && (
        <DemoNotice
          tone="cream"
          title="Saved Report Not Found — Showing Sample Preview"
          message="We could not locate that saved report ID in the local database, so a sample preview report is shown instead."
        />
      )}

      <DemoNotice
        tone="lavender"
        title={
          report.isSampleData
            ? 'Sample Preview — Complete an Interview for Live Gemini Scoring'
            : 'AI Practice Evaluation — Estimate Only'
        }
        message={
          report.isSampleData
            ? 'This is a sample preview report. Start a mock interview in Interview Setup to receive a real Gemini evaluation saved to your history.'
            : 'These scores, missing concepts, and suggestions are AI-generated practice estimates to help you improve — not an official hiring assessment.'
        }
      />

      {/* Top Score Overview Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card
          tone="cream"
          className="flex flex-col items-center justify-center p-6 sm:p-8 lg:col-span-4"
        >
          <OverallScoreRing
            score={report.overallScore}
            caption={
              report.isSampleData ? 'Sample Overall Readiness' : 'Overall Practice Score (Estimate)'
            }
          />
          <p className="mt-3 text-center text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
            {report.finalSummary}
          </p>
        </Card>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-8">
          <Card tone="lavender" className="flex flex-col justify-between p-5 sm:p-6">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#503A6E]">
              Communication
            </span>
            <p className="font-display text-4xl font-bold text-[#40343A] my-3">
              {report.criteriaScores.communication}
              <span className="text-lg font-normal text-[#5F5058]">/100</span>
            </p>
            <p className="text-xs text-[#4F4047] leading-relaxed">
              Pacing, warmth, and clear delivery throughout your responses.
            </p>
          </Card>

          <Card tone="sage" className="flex flex-col justify-between p-5 sm:p-6">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#2D553E]">
              Technical Accuracy
            </span>
            <p className="font-display text-4xl font-bold text-[#40343A] my-3">
              {report.criteriaScores.technicalCorrectness}
              <span className="text-lg font-normal text-[#555B57]">/100</span>
            </p>
            <p className="text-xs text-[#314A3B] leading-relaxed">
              Depth of concepts, trade-off reasoning, and correctness.
            </p>
          </Card>

          <Card tone="blush" className="flex flex-col justify-between p-5 sm:p-6">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#783C51]">
              Clarity &amp; Structure
            </span>
            <p className="font-display text-4xl font-bold text-[#40343A] my-3">
              {report.criteriaScores.clarity}
              <span className="text-lg font-normal text-[#6B4E58]">/100</span>
            </p>
            <p className="text-xs text-[#573B45] leading-relaxed">
              Organized storytelling with clear context, actions, and outcomes.
            </p>
          </Card>
        </div>
      </div>

      {/* 5-Criteria Visual Breakdown */}
      <Card tone="white" className="p-6 sm:p-8 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-[var(--ink-primary)]">
            5-Criteria Performance Breakdown
          </h2>
          <p className="text-sm text-[var(--ink-secondary)]">
            Relevance, Technical Correctness, Clarity, Completeness, and Communication.
          </p>
        </div>
        <SkillBreakdownChart
          metrics={criteriaMetrics}
          caption={
            report.isSampleData
              ? 'Sample 5-Criteria Profile'
              : '5-Criteria Profile (AI Practice Estimate)'
          }
        />
      </Card>

      {/* Strengths / Weaknesses / Missing Concepts / Suggestions */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card tone="white" className="p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--tint-sage)] text-[#2D553E]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
              Strengths
            </h2>
          </div>
          <ul className="space-y-2.5 text-sm text-[var(--ink-primary)] leading-relaxed">
            {report.strengths.map((item) => (
              <li key={item} className="rounded-2xl bg-[var(--bg-surface-soft)] px-3.5 py-2.5">
                {item}
              </li>
            ))}
          </ul>
        </Card>

        <Card tone="white" className="p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--tint-blush)] text-[#783C51]">
              <Target className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
              Weaknesses &amp; Gaps
            </h2>
          </div>
          <ul className="space-y-2.5 text-sm text-[var(--ink-primary)] leading-relaxed">
            {report.weaknesses.map((item) => (
              <li key={item} className="rounded-2xl bg-[var(--bg-surface-soft)] px-3.5 py-2.5">
                {item}
              </li>
            ))}
          </ul>
        </Card>

        <Card tone="white" className="p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--tint-cream)] text-[#6C5849]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
              Missing Concepts to Review
            </h2>
          </div>
          {report.missingConcepts.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {report.missingConcepts.map((concept) => (
                <span
                  key={concept}
                  className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-1.5 text-xs sm:text-sm font-medium text-[var(--ink-primary)]"
                >
                  {concept}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[var(--ink-secondary)]">
              No major missing concepts flagged in this session.
            </p>
          )}
        </Card>

        <Card tone="white" className="p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--tint-lavender)] text-[#503A6E]">
              <TrendingUp className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
              Improvement Suggestions
            </h2>
          </div>
          <ul className="space-y-2.5 text-sm text-[var(--ink-primary)] leading-relaxed">
            {report.improvementSuggestions.map((item) => (
              <li key={item} className="rounded-2xl bg-[var(--bg-surface-soft)] px-3.5 py-2.5">
                {item}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Per-Question Evaluation & Better Answers */}
      <section aria-labelledby="question-breakdown-heading" className="space-y-4">
        <div className="flex items-center gap-2">
          <MessageSquareQuote className="h-5 w-5 text-[var(--ink-primary)]" aria-hidden="true" />
          <h2
            id="question-breakdown-heading"
            className="font-display text-2xl font-semibold text-[var(--ink-primary)]"
          >
            Question-by-Question Breakdown
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5">
          {report.questionEvaluations.map((item) => (
            <Card key={`${item.questionNumber}-${item.question}`} tone="white" className="p-6 sm:p-7 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                    Question {item.questionNumber}
                  </span>
                  <h3 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
                    {item.question}
                  </h3>
                </div>
                <Badge tone="lavender">{item.score}/100</Badge>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)] mb-1.5">
                    Your Answer
                  </p>
                  <p className="text-sm text-[var(--ink-primary)] leading-relaxed">
                    {item.userAnswer}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#BED8C8] bg-[var(--tint-sage)]/55 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#2D553E] mb-1.5 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Stronger Model Answer</span>
                  </p>
                  <p className="text-sm text-[#2F3D34] leading-relaxed">
                    {item.improvedAnswer}
                  </p>
                </div>
              </div>

              <div className="space-y-2 text-xs sm:text-sm text-[var(--ink-secondary)]">
                <p>
                  <strong className="font-semibold text-[var(--ink-primary)]">Feedback:</strong>{' '}
                  {item.feedback}
                </p>
                {item.missingConcepts.length > 0 && (
                  <p className="flex flex-wrap items-center gap-1.5">
                    <BookOpenCheck className="h-3.5 w-3.5 text-[var(--ink-primary)]" aria-hidden="true" />
                    <strong className="font-semibold text-[var(--ink-primary)]">
                      Key ideas to include:
                    </strong>
                    <span>{item.missingConcepts.join(', ')}</span>
                  </p>
                )}
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
