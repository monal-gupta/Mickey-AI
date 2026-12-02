import { useId } from 'react';
import { Globe, MessageSquare, Palette, RotateCcw, Sparkles, Volume2 } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { LanguageSelector } from '../components/common/LanguageSelector';
import { DemoNotice } from '../components/common/DemoNotice';
import { Button } from '../components/common/Button';
import { SettingsSectionCard } from '../components/settings/SettingsSectionCard';
import { AccessibleSwitch } from '../components/settings/AccessibleSwitch';
import { OptionSelectorGroup, type OptionChoice } from '../components/interview/OptionSelectorGroup';
import type {
  ThemeAccent,
  ThemeSurface,
  TypographyScale,
  VoicePersona,
} from '../types/settings';
import type { AvatarRendererMode } from '../types/avatar';

const VOICE_PERSONAS: OptionChoice<VoicePersona>[] = [
  { value: 'warm-friendly', label: 'Warm & Friendly', description: 'Cozy companion tone for everyday study & chats' },
  { value: 'calm-tutor', label: 'Calm Tutor', description: 'Unhurried pacing ideal for learning concepts' },
  { value: 'crisp-interviewer', label: 'Crisp Interviewer', description: 'Polite, poised tone for mock interviews' },
];

const RENDERER_MODES: OptionChoice<AvatarRendererMode>[] = [
  {
    value: 'three-stage-preview',
    label: '3D Cartoon Girl Avatar (Default)',
    description: 'Interactive Three.js CC0 3D avatar with chocolate hair, lavender outfit, blinking & lip morphs',
  },
  {
    value: 'editorial-portrait',
    label: '2D Editorial Portrait (Fallback)',
    description: 'Lightweight illustrated human portrait fallback with gentle breathing & blinking',
  },
];

const SURFACE_THEMES: OptionChoice<ThemeSurface>[] = [
  { value: 'warm-cream', label: 'Warm Cream (Default)', description: 'Signature soft cream & espresso editorial palette' },
  { value: 'soft-paper', label: 'Soft Paper', description: 'Brighter paper-white backdrop with warm accents' },
  { value: 'evening-cocoa', label: 'Evening Cocoa', description: 'Cozy low-glare espresso dark theme without neon' },
  { value: 'system', label: 'Follow System', description: 'Automatically adapts to your OS light or dark preference' },
];

const ACCENT_PALETTES: OptionChoice<ThemeAccent>[] = [
  { value: 'lavender', label: 'Soft Lavender', description: '#E8DDF7 editorial tint' },
  { value: 'blush', label: 'Blush Pink', description: '#F5DDE5 warm rose tint' },
  { value: 'sage', label: 'Sage Green', description: '#DDEBE2 serene botanical tint' },
];

const TYPE_SCALES: OptionChoice<TypographyScale>[] = [
  { value: 'cozy', label: 'Cozy', description: 'Compact spacing' },
  { value: 'comfortable', label: 'Comfortable', description: 'Balanced default' },
  { value: 'large', label: 'Large', description: 'Extra readable text' },
];

export function Settings() {
  useDocumentTitle('Settings');
  const { settings, updateSettings, resetSettings, speech } = useAppContext();
  const voiceSelectId = useId();
  const rateSliderId = useId();
  const micSliderId = useId();

  const handleTestVoice = () => {
    if (speech.status === 'speaking') {
      speech.stop();
      return;
    }
    speech.speak(
      "Hey there! I'm Mickey, your warm AI companion. How does my voice sound at this pace?",
      { language: settings.preferredLanguage, rate: settings.speakingRate },
    );
  };

  return (
    <div className="mx-auto max-w-4xl space-y-7 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)]">
            Preferences &amp; Settings
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[var(--ink-secondary)]">
            Personalize Mickey&apos;s language, voice preview, avatar stage, and editorial appearance.
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={resetSettings}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Reset to Defaults</span>
        </Button>
      </div>

      <DemoNotice
        tone="sage"
        title="Saved Locally in Browser"
        message="Language, browser voice selection, speaking speed, avatar renderer, and theme settings save immediately in your browser."
      />

      {/* 1. Language Preferences */}
      <SettingsSectionCard
        title="Language Preferences"
        subtitle="Configure default conversation language and automatic detection behavior."
        icon={<Globe className="h-5 w-5" />}
        accent="lavender"
      >
        <LanguageSelector
          value={settings.preferredLanguage}
          onChange={(preferredLanguage) =>
            updateSettings({
              preferredLanguage,
              autoDetectLanguage: preferredLanguage === 'auto',
            })
          }
          label="Default conversation language"
          showStatusHint
        />

        <AccessibleSwitch
          label="Automatic language detection"
          description="Lets Gemini detect your language automatically in chat, while browser speech recognition uses Indian English (en-IN) as default mic locale."
          checked={settings.autoDetectLanguage}
          onChange={(autoDetectLanguage) =>
            updateSettings({
              autoDetectLanguage,
              preferredLanguage: autoDetectLanguage
                ? 'auto'
                : settings.preferredLanguage === 'auto'
                  ? 'en'
                  : settings.preferredLanguage,
            })
          }
        />

        <AccessibleSwitch
          label="Natural Hinglish code-switching"
          description="Allows Mickey to respond smoothly when Hindi and English are blended in the same sentence."
          checked={settings.hinglishNaturalBlend}
          onChange={(hinglishNaturalBlend) => updateSettings({ hinglishNaturalBlend })}
        />
      </SettingsSectionCard>

      {/* 2. Voice Preferences */}
      <SettingsSectionCard
        title="Voice Preferences"
        subtitle="Select a detected voice from your browser/OS, adjust speaking speed, and toggle auto-speak."
        icon={<Volume2 className="h-5 w-5" />}
        accent="blush"
      >
        <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor={voiceSelectId} className="text-sm font-semibold text-[var(--ink-primary)]">
              Mickey&apos;s Voice ({speech.availableVoices.length} detected on device)
            </label>
            <button
              type="button"
              onClick={handleTestVoice}
              disabled={!speech.isSupported}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 py-1 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--tint-blush)]/60 disabled:opacity-50 cursor-pointer"
            >
              {speech.status === 'speaking' ? 'Stop Test' : 'Test Voice'}
            </button>
          </div>

          <select
            id={voiceSelectId}
            value={settings.preferredVoiceURI || 'auto'}
            onChange={(e) => updateSettings({ preferredVoiceURI: e.target.value })}
            disabled={!speech.isSupported}
            className="w-full min-h-[44px] rounded-2xl border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm text-[var(--ink-primary)] cursor-pointer disabled:opacity-60"
          >
            <option value="auto">
              Auto (Prefer Female Indian/Local Voice)
              {speech.selectedVoice && (settings.preferredVoiceURI || 'auto') === 'auto'
                ? ` — Currently: ${speech.selectedVoice.name} (${speech.selectedVoice.lang})`
                : ''}
            </option>
            {speech.availableVoices.map((voice) => (
              <option key={voice.voiceURI} value={voice.voiceURI}>
                {voice.name} ({voice.lang}){voice.default ? ' — Browser Default' : ''}
              </option>
            ))}
          </select>

          {speech.availabilityNotice && (
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
              {speech.availabilityNotice}
            </p>
          )}
        </div>

        <OptionSelectorGroup
          legend="Voice persona style"
          name="voicePersona"
          options={VOICE_PERSONAS}
          value={settings.voicePersona}
          onChange={(voicePersona) => updateSettings({ voicePersona })}
          columnsClassName="grid-cols-1 sm:grid-cols-3"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-1">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-4 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <label htmlFor={rateSliderId} className="font-semibold text-[var(--ink-primary)]">
                Speaking speed
              </label>
              <span className="font-semibold text-[var(--ink-secondary)]">
                {settings.speakingRate.toFixed(2)}x
              </span>
            </div>
            <input
              id={rateSliderId}
              type="range"
              min="0.75"
              max="1.4"
              step="0.05"
              value={settings.speakingRate}
              onChange={(e) => updateSettings({ speakingRate: Number(e.target.value) })}
              className="w-full cursor-pointer"
            />
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-4 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <label htmlFor={micSliderId} className="font-semibold text-[var(--ink-primary)]">
                Microphone input gain (Preview)
              </label>
              <span className="font-semibold text-[var(--ink-secondary)]">
                {settings.micSensitivityPreview}%
              </span>
            </div>
            <input
              id={micSliderId}
              type="range"
              min="25"
              max="100"
              step="5"
              value={settings.micSensitivityPreview}
              onChange={(e) => updateSettings({ micSensitivityPreview: Number(e.target.value) })}
              className="w-full cursor-pointer"
            />
          </div>
        </div>

        <AccessibleSwitch
          label="Auto-speak Mickey's replies"
          description="Automatically reads Mickey's new replies aloud using the selected browser voice and animates mouth movement."
          checked={settings.autoSpeakReplies}
          onChange={(autoSpeakReplies) => updateSettings({ autoSpeakReplies })}
        />
      </SettingsSectionCard>

      {/* 3. Avatar Preferences */}
      <SettingsSectionCard
        title="Avatar Preferences"
        subtitle="Switch between the warm editorial portrait and the Three.js 3D stage architecture preview."
        icon={<Sparkles className="h-5 w-5" />}
        accent="sage"
      >
        <OptionSelectorGroup
          legend="Avatar stage renderer"
          name="avatarRenderer"
          options={RENDERER_MODES}
          value={settings.avatarRenderer}
          onChange={(avatarRenderer) => updateSettings({ avatarRenderer })}
        />

        <AccessibleSwitch
          label="Natural idle breathing & blinking motion"
          description="Keeps subtle lifelike movement active while respecting system reduced-motion preferences."
          checked={settings.avatarIdleMotion}
          onChange={(avatarIdleMotion) => updateSettings({ avatarIdleMotion })}
        />

        <AccessibleSwitch
          label="Warm responsive expressions"
          description="Adapts Mickey's brow, gaze, and smile gently between listening, thinking, and speaking."
          checked={settings.avatarWarmExpressions}
          onChange={(avatarWarmExpressions) => updateSettings({ avatarWarmExpressions })}
        />
      </SettingsSectionCard>

      {/* 4. Theme Settings */}
      <SettingsSectionCard
        title="Theme Settings"
        subtitle="Adjust surface tone, pastel accent mood, and comfortable reading size."
        icon={<Palette className="h-5 w-5" />}
        accent="lavender"
      >
        <OptionSelectorGroup
          legend="Surface mode"
          name="themeSurface"
          options={SURFACE_THEMES}
          value={settings.themeSurface}
          onChange={(themeSurface) => updateSettings({ themeSurface })}
        />

        <OptionSelectorGroup
          legend="Pastel accent mood"
          name="themeAccent"
          options={ACCENT_PALETTES}
          value={settings.themeAccent}
          onChange={(themeAccent) => updateSettings({ themeAccent })}
          columnsClassName="grid-cols-1 sm:grid-cols-3"
        />

        <OptionSelectorGroup
          legend="Typography scale"
          name="typographyScale"
          options={TYPE_SCALES}
          value={settings.typographyScale}
          onChange={(typographyScale) => updateSettings({ typographyScale })}
          columnsClassName="grid-cols-1 sm:grid-cols-3"
        />
      </SettingsSectionCard>

      {/* 5. Conversation Settings */}
      <SettingsSectionCard
        title="Conversation Settings"
        subtitle="Control subtitles, keyboard send shortcut, and local preview transcripts."
        icon={<MessageSquare className="h-5 w-5" />}
        accent="cream"
      >
        <AccessibleSwitch
          label="Show live conversation subtitles"
          description="Displays Mickey's active prompt or reply beneath the avatar stage."
          checked={settings.showSubtitles}
          onChange={(showSubtitles) => updateSettings({ showSubtitles })}
        />

        <AccessibleSwitch
          label="Press Enter to send messages"
          description="Uses IME-safe Enter handling so Shift + Enter inserts a new line safely."
          checked={settings.enterToSend}
          onChange={(enterToSend) => updateSettings({ enterToSend })}
        />

        <AccessibleSwitch
          label="Save local session backups in this browser"
          description="Keeps local chat and interview backups visible on the History page in this browser."
          checked={settings.saveLocalDemoHistory}
          onChange={(saveLocalDemoHistory) => updateSettings({ saveLocalDemoHistory })}
        />
      </SettingsSectionCard>
    </div>
  );
}
