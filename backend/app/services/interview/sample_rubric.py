"""Sample interview evaluation report generator (Phase 1 demonstration data)."""

from app.schemas.interview import (
    InterviewReportDemo,
    InterviewSetupRequest,
    SampleAnswerComparison,
    ScoreMetric,
)


def get_sample_interview_report(config: InterviewSetupRequest | None = None) -> InterviewReportDemo:
    """Return clearly labeled sample evaluation data for the Interview Results page."""
    active = config or InterviewSetupRequest()
    return InterviewReportDemo(
        report_id="sample-report-phase1",
        is_sample_data=True,
        interview_type=active.interview_type,
        job_role=active.job_role,
        difficulty=active.difficulty,
        language=active.language,
        duration_minutes=active.duration_minutes,
        overall_score=84,
        communication_score=88,
        technical_knowledge_score=81,
        answer_clarity_score=83,
        breakdown=[
            ScoreMetric(
                label="Communication",
                score=88,
                summary="Warm, steady pacing with polite transitions between points.",
            ),
            ScoreMetric(
                label="Technical Knowledge",
                score=81,
                summary="Solid grasp of core fundamentals; deeper edge-case framing will elevate answers.",
            ),
            ScoreMetric(
                label="Answer Clarity",
                score=83,
                summary="Clear main takeaway, though middle explanations can be slightly tighter.",
            ),
            ScoreMetric(
                label="Confidence & Presence",
                score=85,
                summary="Natural conversational tone without sounding rehearsed or rigid.",
            ),
        ],
        strengths=[
            "Opened answers with a clear summary sentence before diving into details.",
            "Maintained a calm, friendly conversational rhythm throughout follow-ups.",
            "Connected academic/project experience directly to the role expectations.",
        ],
        weaknesses=[
            "Quantified outcomes (latency saved, accuracy gained, users helped) were occasionally omitted.",
            "Edge cases and trade-offs came up only after prompting instead of proactively.",
        ],
        improvement_suggestions=[
            "Use a quick 3-beat framing: Context -> Decision & Trade-off -> Measurable Result.",
            "Pause for one breath after finishing your core point so answers stay crisp and concise.",
            "Prepare two short metric-backed stories tailored to your target role before your next round.",
        ],
        sample_answers=[
            SampleAnswerComparison(
                question="Walk me through a recent project or technical problem you solved. What trade-offs did you consider?",
                candidate_sample=(
                    "I built a study planner web app using React and Python. At first loading was slow, "
                    "so I reorganized the API calls and added caching, which made the page feel much faster."
                ),
                improved_sample=(
                    "In my study planner project, dashboard load times crept past 1.8s because three sequential requests "
                    "fetched overlapping course metadata. I consolidated them into one endpoint and added short-lived caching. "
                    "The trade-off was slightly staler updates for 60 seconds, which worked well for syllabus data and cut initial load time under 400ms."
                ),
                why_it_works=(
                    "Names the bottleneck clearly, explains the architectural trade-off, and closes with a concrete before/after result."
                ),
            ),
            SampleAnswerComparison(
                question="Describe a time you faced a tight deadline or conflicting priorities.",
                candidate_sample=(
                    "During finals week two group submissions overlapped. I listed what needed to be done first, "
                    "spoke with my teammates, and finished both on time."
                ),
                improved_sample=(
                    "When two team deliverables landed in the same 48-hour window, I first triaged features into must-ship "
                    "and nice-to-have with both groups. I owned the shared data validation module early so teammates weren't blocked, "
                    "and both demos shipped on schedule with zero last-minute merges."
                ),
                why_it_works=(
                    "Demonstrates prioritization criteria, proactive unblocking of teammates, and a crisp outcome."
                ),
            ),
        ],
    )
