import type {
  InterviewConfig,
  InterviewEvaluationReport,
  InterviewQuestion,
  InterviewReportData,
} from '../types/interview';

export function resolveRoleLabel(config: InterviewConfig): string {
  if (config.jobRolePreset === 'Other') {
    return config.customJobRole.trim() || 'Custom Role';
  }
  return config.jobRolePreset;
}

const QUESTION_TEMPLATES: Record<
  InterviewConfig['interviewType'],
  Array<{ category: string; prompt: string; focusTip: string }>
> = {
  Technical: [
    {
      category: 'Project Deep-Dive',
      prompt:
        'Walk me through a project you built for a {role} track. What design decision or trade-off mattered most?',
      focusTip: 'Cover context, the alternative you rejected, and measurable impact.',
    },
    {
      category: 'Problem Solving',
      prompt:
        'Suppose a feature passes unit tests locally but feels sluggish in production. How would you investigate it?',
      focusTip: 'Describe step-by-step profiling across UI, API, and database layers.',
    },
    {
      category: 'Code Craft',
      prompt:
        'How do you structure components or modules so a teammate can understand them quickly?',
      focusTip: 'Mention single-responsibility helpers, types, and clear error boundaries.',
    },
    {
      category: 'Closing Question',
      prompt:
        'What is one technical concept you recently learned that changed how you build things?',
      focusTip: 'Keep it grounded in a real example rather than textbook theory.',
    },
  ],
  HR: [
    {
      category: 'Warm Introduction',
      prompt:
        'Tell me a little about yourself and what sparked your interest in a {role} position.',
      focusTip: 'Pair your academic or project journey with genuine curiosity about the role.',
    },
    {
      category: 'Team Culture',
      prompt:
        'Describe a team collaboration where everyone had different working styles. How did you gel together?',
      focusTip: 'Highlight active listening, clear handoffs, and mutual respect.',
    },
    {
      category: 'Feedback & Growth',
      prompt:
        'Tell me about a time you received helpful constructive feedback. What did you adjust afterward?',
      focusTip: 'Show humility and a concrete behavioral change.',
    },
    {
      category: 'Motivation',
      prompt:
        'What kind of mentorship or day-to-day work helps you feel energized during an internship or early role?',
      focusTip: 'Connect learning goals with delivering reliable value.',
    },
  ],
  Behavioral: [
    {
      category: 'Deadlines & Triage',
      prompt:
        'Share a moment when two deadlines clashed for your {role} or coursework projects. How did you prioritize?',
      focusTip: 'Use STAR: Situation, Task, Action, and clear Result.',
    },
    {
      category: 'Navigating Ambiguity',
      prompt:
        'Tell me about a task where the instructions felt unclear at the start. What steps did you take?',
      focusTip: 'Explain how you asked clarifying questions early and validated assumptions.',
    },
    {
      category: 'Ownership',
      prompt:
        'Describe an unexpected mistake or bug you owned up to and how you helped recover smoothly.',
      focusTip: 'Focus calmly on root cause, transparency, and prevention.',
    },
    {
      category: 'Initiative',
      prompt:
        'Tell me about something small you improved for a team or class without being asked.',
      focusTip: 'Highlight why you spotted the friction and how it helped others.',
    },
  ],
  General: [
    {
      category: 'Warm-Up',
      prompt:
        'What skills are you enjoying practicing most right now as you prepare for {role}?',
      focusTip: 'Keep your tone relaxed and conversational.',
    },
    {
      category: 'Clear Explanation',
      prompt:
        'Explain one core concept from your area of study or work as if you were chatting over coffee with a friend.',
      focusTip: 'Swap heavy jargon for a simple everyday comparison.',
    },
    {
      category: 'Curiosity',
      prompt:
        'What kind of problem would you love to spend a whole afternoon solving?',
      focusTip: 'Let your authentic curiosity show.',
    },
    {
      category: 'Reflection',
      prompt:
        'Looking back at the past six months, what growth are you most proud of?',
      focusTip: 'Share a specific milestone or habit change.',
    },
  ],
};

export function generateDemoInterviewQuestions(config: InterviewConfig): InterviewQuestion[] {
  const roleLabel = resolveRoleLabel(config);
  const bank = QUESTION_TEMPLATES[config.interviewType];
  const count = config.durationMinutes === 10 ? 3 : 4;

  return bank.slice(0, count).map((item, idx) => ({
    id: `demo-q-${idx + 1}`,
    order: idx + 1,
    category: `${item.category} • ${config.difficulty}`,
    prompt: item.prompt.replace('{role}', roleLabel),
    focusTip: item.focusTip,
    isSampleData: true,
  }));
}

export function buildSampleStructuredReport(config: InterviewConfig): InterviewEvaluationReport {
  const roleLabel = resolveRoleLabel(config);
  return {
    reportId: 'sample-report-preview',
    sessionId: 'sample-session-preview',
    isSampleData: true,
    disclaimer:
      'Sample Demonstration Report — Visual example only. Complete a live mock interview to generate your own Gemini evaluation.',
    interviewType: config.interviewType,
    jobRole: roleLabel,
    difficulty: config.difficulty,
    experienceLevel: config.experienceLevel ?? 'Student / Fresher',
    numQuestions: config.numQuestions ?? 5,
    language: config.language,
    durationMinutes: config.durationMinutes,
    overallScore: 84,
    criteriaScores: {
      relevance: 86,
      technicalCorrectness: 81,
      clarity: 84,
      completeness: 80,
      communication: 88,
    },
    questionEvaluations: [
      {
        questionNumber: 1,
        question: `Walk me through a recent project or technical decision relevant to ${roleLabel}.`,
        userAnswer:
          'I built a team dashboard app where page loads felt slow when multiple filters were active, so I cleaned up the API requests and added caching.',
        score: 82,
        feedback:
          'Great identification of the symptom and practical fix. Naming the trade-off and before/after timing metrics makes this answer much stronger.',
        missingConcepts: ['Measured before/after latency', 'Cache invalidation trade-off'],
        improvedAnswer:
          'On our team dashboard, applying three filters triggered duplicate requests and slowed updates past 1.6s. I batched filter queries with debouncing and added a 60s metadata cache, cutting latency below 300ms while accepting brief tag staleness.',
      },
      {
        questionNumber: 2,
        question: 'Describe a time you managed conflicting deadlines or ambiguous priorities.',
        userAnswer:
          'When two submissions overlapped, I listed priority tasks, checked in with my team early, and shipped the core features on time.',
        score: 86,
        feedback:
          'Clear ownership and teamwork. Explicitly stating how you triaged tasks adds even stronger decision-making clarity.',
        missingConcepts: ['Prioritization criteria'],
        improvedAnswer:
          'When two project deadlines fell within 48 hours, I separated critical-path deliverables from polish items with both teams upfront, unblocked teammates on the shared API first, and delivered both milestones cleanly on schedule.',
      },
    ],
    strengths: [
      'Led with concise context before diving into details.',
      'Warm, calm communication style that stays easy to follow.',
      `Tailored examples nicely toward a ${roleLabel} track.`,
    ],
    weaknesses: [
      'Quantified metrics (latency, accuracy, or scale) were occasionally omitted.',
      'Edge cases and trade-offs could be mentioned proactively.',
    ],
    missingConcepts: ['Measurable outcome metrics', 'Proactive trade-off analysis'],
    improvementSuggestions: [
      'Use a 3-beat answer rhythm: Context -> Decision & Trade-off -> Measurable Result.',
      'Pause briefly after stating your main takeaway before adding supporting details.',
    ],
    finalSummary: `Sample summary for ${roleLabel}: Strong clarity and conversational warmth; backing claims with brief concrete metrics will elevate your next round.`,
    model: 'sample-preview',
    createdAt: new Date().toISOString(),
  };
}

export function buildSampleInterviewReport(config: InterviewConfig): InterviewReportData {
  const roleLabel = resolveRoleLabel(config);

  return {
    reportId: 'demo-report-phase1',
    isSampleData: true,
    bannerNote:
      'Sample Demonstration Report — Visual prototype data only. Real transcript scoring and personalized coaching will arrive in Phase 2.',
    config,
    overallScore: 84,
    communicationScore: 88,
    technicalKnowledgeScore: 81,
    answerClarityScore: 83,
    breakdown: [
      {
        label: 'Communication',
        score: 88,
        summary: 'Warm, confident phrasing with thoughtful pacing between ideas.',
        tone: 'lavender',
      },
      {
        label: 'Technical Knowledge',
        score: 81,
        summary: `Solid fundamentals for ${roleLabel}; naming edge cases early will sharpen depth.`,
        tone: 'sage',
      },
      {
        label: 'Answer Clarity',
        score: 83,
        summary: 'Strong opening sentence; tightening mid-story transitions keeps answers crisp.',
        tone: 'blush',
      },
      {
        label: 'Role Alignment',
        score: 85,
        summary: `Good connection between past coursework/projects and ${config.interviewType.toLowerCase()} expectations.`,
        tone: 'cream',
      },
    ],
    strengths: [
      'Led with clear context before jumping into implementation or story details.',
      'Sounded calm, friendly, and conversational rather than reciting memorized bullet points.',
      `Anchored examples around practical outcomes suited for a ${config.difficulty.toLowerCase()} ${roleLabel} round.`,
    ],
    weaknesses: [
      'Impact metrics (time saved, error reduction, or scale) were mentioned briefly or skipped.',
      'Alternative trade-offs were discussed only when prompted rather than upfront.',
    ],
    improvementSuggestions: [
      'Try the 3-beat rhythm: 1 sentence context -> 2 sentences key decision & trade-off -> 1 sentence measurable outcome.',
      'Pause briefly after stating your takeaway so the interviewer can absorb your main point.',
      'Keep two concise metric-backed examples ready for follow-up probing.',
    ],
    sampleAnswers: [
      {
        question: `Tell me about a recent problem you solved relevant to ${roleLabel}.`,
        candidateSample:
          'I worked on a team tracker app where the dashboard felt slow whenever several filters were turned on. I cleaned up the API requests and added caching, which improved speed.',
        improvedSample:
          'On our team tracker app, turning on three filters triggered duplicate network requests and pushed page updates past 1.6 seconds. I batched the filter parameters into one debounced query and cached stable lookup metadata for 60 seconds. The trade-off was slight cache staleness for dropdown tags, which cut update latency below 300 ms and stopped list flicker.',
        whyItWorks:
          'Pairs a concrete symptom with the exact fix, states the trade-off transparently, and quantifies the before/after improvement.',
      },
      {
        question: 'How do you handle conflicting deadlines without dropping quality?',
        candidateSample:
          'When two submissions landed on the same week, I made a priority list, talked to my team early, and finished the important pieces first.',
        improvedSample:
          'When two project milestones landed within 48 hours, I separated must-have deliverables from nice-to-have polish with both teams on day one. I completed the shared API contract first so teammates could build in parallel, then used focused 90-minute blocks for testing. Both milestones shipped on time without rushed last-hour merges.',
        whyItWorks:
          'Shows structured prioritization, proactive team unblocking, and calm execution under time pressure.',
      },
    ],
  };
}
