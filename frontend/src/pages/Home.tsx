import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Briefcase, Globe, MessageCircleHeart, Sparkles } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { HumanAvatar } from '../components/avatar/HumanAvatar';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { LanguageSelector } from '../components/common/LanguageSelector';
import { BotanicalSprig, WarmWavyUnderline } from '../components/common/DecorativeIllustration';
import type { AvatarActivityState } from '../types/avatar';

const PREVIEW_GREETINGS: Record<string, string> = {
  auto: "Hey! I'm Mickey. Pull up a chair — what's on your mind today?",
  en: "Hey! I'm Mickey. Pull up a chair — what's on your mind today?",
  hi: 'नमस्ते! मैं मिकी हूँ। आइए आज कुछ नया सीखें या इंटरव्यू का अभ्यास करें।',
  'hi-Latn': 'Hey! Main Mickey hoon. Chalo aaj kuch interesting discuss karein ya interview prep karein!',
};

export function Home() {
  useDocumentTitle('Home');
  const { activeLanguage, setActiveLanguage, settings } = useAppContext();
  const [previewState, setPreviewState] = useState<AvatarActivityState>('idle');

  const sampleLine =
    PREVIEW_GREETINGS[activeLanguage] ?? PREVIEW_GREETINGS.en;

  const triggerBriefPreview = () => {
    setPreviewState((prev) => (prev === 'speaking' ? 'idle' : 'speaking'));
  };

  return (
    <div className="mx-auto max-w-6xl space-y-14 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      {/* Warm Editorial Hero */}
      <section aria-labelledby="home-hero-heading" className="relative">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Copy Column */}
          <div className="space-y-6 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone="lavender">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>MICKEY AI &middot; Your little corner of conversations</span>
              </Badge>
              <div className="sm:hidden">
                <LanguageSelector
                  compact
                  value={activeLanguage}
                  onChange={setActiveLanguage}
                  label="Select language"
                />
              </div>
            </div>

            <div className="space-y-3">
              <h1
                id="home-hero-heading"
                className="font-display text-3xl font-semibold leading-[1.15] text-[var(--ink-primary)] sm:text-5xl"
              >
                Hello there! What shall we talk about today?
              </h1>
              <WarmWavyUnderline className="h-3.5 w-44" />
            </div>

            <p className="max-w-xl text-base leading-relaxed text-[var(--ink-secondary)] sm:text-lg">
              Ask questions, explore ideas, learn something new or get ready for your next interview.
            </p>

            {/* Primary Calls to Action */}
            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link
                to="/assistant"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[var(--accent-brand-solid)] px-6 py-3 text-sm sm:text-base font-semibold text-[var(--accent-brand-text)] shadow-sm transition-all hover:bg-[var(--accent-brand-solid-hover)]"
              >
                <span>Start Talking</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/interview/setup"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)] px-6 py-3 text-sm sm:text-base font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--tint-sage)]/55"
              >
                <span>Start an Interview</span>
              </Link>
            </div>

            {/* Subtle Language & Foundation Ribbon */}
            <div className="flex flex-wrap items-center gap-4 pt-2 text-xs sm:text-sm text-[var(--ink-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-4 w-4 text-[var(--ink-primary)]" aria-hidden="true" />
                <span>Multilingual AI chat across English, Hindi, Hinglish &amp; 8+ languages</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-surface-soft)] px-3 py-1 border border-[var(--border-subtle)] text-xs">
                Gemini AI + Interactive 3D Avatar
              </span>
            </div>
          </div>

          {/* Right Friendly Human Avatar Preview */}
          <div className="lg:col-span-5">
            <Card tone="cream" className="relative overflow-hidden p-6 sm:p-8">
              <BotanicalSprig className="pointer-events-none absolute -top-2 -right-2 h-16 w-16 text-[#8C7B72]/50" />
              <div className="flex flex-col items-center gap-4">
                <HumanAvatar
                  state={previewState}
                  expression={previewState === 'speaking' ? 'encouraging' : 'warm'}
                  rendererMode={settings.avatarRenderer}
                  enableIdleMotion={settings.avatarIdleMotion}
                  audioLevel={previewState === 'speaking' ? 0.55 : 0}
                  size="lg"
                />

                <div className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-center">
                  <p className="text-sm text-[var(--ink-primary)] leading-relaxed">
                    &ldquo;{sampleLine}&rdquo;
                  </p>
                  <button
                    type="button"
                    onClick={triggerBriefPreview}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--tint-lavender)]/70 px-3 py-1 text-xs font-semibold text-[#40343A] hover:bg-[var(--tint-lavender)] cursor-pointer"
                  >
                    {previewState === 'speaking' ? 'Pause Avatar Preview' : 'Preview Speaking State'}
                  </button>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Two Large Feature Sections */}
      <section aria-label="Core experiences" className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* A. TALK WITH MICKEY */}
        <Card tone="lavender" className="flex flex-col justify-between p-7 sm:p-9">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFFFFF]/85 text-[#40343A] shadow-2xs">
                <MessageCircleHeart className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="rounded-full bg-[#FFFFFF]/75 px-3 py-1 text-xs font-semibold text-[#40343A]">
                Companion Mode
              </span>
            </div>

            <div className="space-y-2 pt-2">
              <h2 className="font-display text-2xl font-semibold text-[#40343A] sm:text-3xl">
                TALK WITH MICKEY
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-[#4E4047]">
                Your personal AI companion. Ask anything, learn anything and have natural conversations.
              </p>
            </div>

            <ul className="space-y-1.5 pt-2 text-xs sm:text-sm text-[#4E4047]">
              <li>&bull; Dedicated human avatar stage prepared for 3D lip-sync</li>
              <li>&bull; Switch languages mid-chat across English, Hindi, Hinglish &amp; more</li>
              <li>&bull; Warm subtitles, conversation history &amp; playback preview</li>
            </ul>
          </div>

          <div className="pt-7">
            <Link
              to="/assistant"
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#40343A] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-transform hover:-translate-y-0.5 hover:bg-[#2F252A]"
            >
              <span>Start Talking</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </Card>

        {/* B. PRACTICE WITH MICKEY */}
        <Card tone="sage" className="flex flex-col justify-between p-7 sm:p-9">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFFFFF]/85 text-[#40343A] shadow-2xs">
                <Briefcase className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="rounded-full bg-[#FFFFFF]/75 px-3 py-1 text-xs font-semibold text-[#40343A]">
                Career Studio
              </span>
            </div>

            <div className="space-y-2 pt-2">
              <h2 className="font-display text-2xl font-semibold text-[#40343A] sm:text-3xl">
                PRACTICE WITH MICKEY
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-[#444A47]">
                Get ready for your next opportunity with realistic AI-powered mock interviews.
              </p>
            </div>

            <ul className="space-y-1.5 pt-2 text-xs sm:text-sm text-[#444A47]">
              <li>&bull; Technical, HR, Behavioral &amp; General interview modes</li>
              <li>&bull; Calm interviewer room with progress timer &amp; transcription</li>
              <li>&bull; Visual feedback report with sample improved answers</li>
            </ul>
          </div>

          <div className="pt-7">
            <Link
              to="/interview/setup"
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#40343A] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-transform hover:-translate-y-0.5 hover:bg-[#2F252A]"
            >
              <span>Start an Interview</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </Card>
      </section>

      {/* Cozy Multilingual & Architecture Transparency Band */}
      <section aria-labelledby="home-roadmap-heading">
        <Card tone="white" className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl space-y-2">
              <Badge tone="blush">Warm, Free &amp; Open Architecture</Badge>
              <h2
                id="home-roadmap-heading"
                className="font-display text-2xl font-semibold text-[var(--ink-primary)]"
              >
                A calm space powered by Gemini AI, 3D presence &amp; browser voice
              </h2>
              <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                Mickey combines Google Gemini multilingual conversations, a stylized 3D cartoon
                companion with vowel lip-sync, free browser voice synthesis and microphone input,
                adaptive mock interviews with 5-criteria evaluation, and local SQLite history.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2.5">
              <Link
                to="/interview/report"
                className="inline-flex min-h-[42px] items-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface-soft)] px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--tint-blush)]/60"
              >
                View Sample Report
              </Link>
              <Link
                to="/settings"
                className="inline-flex min-h-[42px] items-center rounded-full border border-[var(--border-control)] bg-[var(--bg-surface-soft)] px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--tint-lavender)]/60"
              >
                Customize Preferences
              </Link>
            </div>
          </div>
        </Card>
      </section>
    </div>
  );
}
