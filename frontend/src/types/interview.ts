import type { LanguageCode } from './language';

export type InterviewType = 'Technical' | 'HR' | 'Behavioral' | 'General';

export type JobRolePreset =
  | 'Frontend Developer'
  | 'Python Backend Engineer'
  | 'Data Analyst'
  | 'Product Manager'
  | 'Software Developer Intern'
  | 'Other';

export type InterviewDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type ExperienceLevel = 'Student / Fresher' | '1-3 years' | '3+ years';

export type InterviewDuration = 10 | 20 | 30;

export type QuestionKind = 'core' | 'follow_up';

export interface InterviewConfig {
  interviewType: InterviewType;
  jobRolePreset: JobRolePreset;
  customJobRole: string;
  difficulty: InterviewDifficulty;
  experienceLevel: ExperienceLevel;
  numQuestions: number;
  language: LanguageCode;
  durationMinutes: InterviewDuration;
}

export interface InterviewTurn {
  questionNumber: number;
  questionType: QuestionKind;
  category: string;
  question: string;
  focusTip: string;
  answer: string;
  interviewerFeedback: string;
}

export interface InterviewAnswerEntry {
  questionId: string;
  questionPrompt: string;
  transcript: string;
  recordedAt: string;
}

export interface EvaluationCriteriaScores {
  relevance: number;
  technicalCorrectness: number;
  clarity: number;
  completeness: number;
  communication: number;
}

export interface QuestionEvaluationItem {
  questionNumber: number;
  question: string;
  userAnswer: string;
  score: number;
  feedback: string;
  missingConcepts: string[];
  improvedAnswer: string;
}

export interface InterviewEvaluationReport {
  reportId: string;
  sessionId: string;
  isSampleData: boolean;
  disclaimer: string;
  interviewType: InterviewType;
  jobRole: string;
  difficulty: InterviewDifficulty;
  experienceLevel: ExperienceLevel;
  numQuestions: number;
  language: LanguageCode;
  durationMinutes: number;
  overallScore: number;
  criteriaScores: EvaluationCriteriaScores;
  questionEvaluations: QuestionEvaluationItem[];
  strengths: string[];
  weaknesses: string[];
  missingConcepts: string[];
  improvementSuggestions: string[];
  finalSummary: string;
  model?: string | null;
  createdAt: string;
}

export interface ScoreMetric {
  label: string;
  score: number;
  summary: string;
  tone: 'lavender' | 'blush' | 'sage' | 'cream';
}

export interface SampleAnswerComparison {
  question: string;
  candidateSample: string;
  improvedSample: string;
  whyItWorks: string;
}

export interface InterviewQuestion {
  id: string;
  order: number;
  category: string;
  prompt: string;
  focusTip: string;
  isSampleData: boolean;
}

export interface InterviewReportData {
  reportId: string;
  isSampleData: boolean;
  bannerNote: string;
  config: InterviewConfig;
  overallScore: number;
  communicationScore: number;
  technicalKnowledgeScore: number;
  answerClarityScore: number;
  breakdown: ScoreMetric[];
  strengths: string[];
  weaknesses: string[];
  improvementSuggestions: string[];
  sampleAnswers: SampleAnswerComparison[];
}
