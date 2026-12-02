import type { AvatarRendererMode } from './avatar';
import type { LanguageCode } from './language';

export type VoicePersona = 'warm-friendly' | 'calm-tutor' | 'crisp-interviewer';

export type ThemeSurface = 'warm-cream' | 'soft-paper' | 'evening-cocoa' | 'system';

export type ThemeAccent = 'lavender' | 'blush' | 'sage';

export type TypographyScale = 'cozy' | 'comfortable' | 'large';

export interface AppSettings {
  preferredLanguage: LanguageCode;
  autoDetectLanguage: boolean;
  hinglishNaturalBlend: boolean;
  voicePersona: VoicePersona;
  /** 'auto' selects the best available female Indian/local voice, or a specific SpeechSynthesisVoice.voiceURI */
  preferredVoiceURI: string;
  speakingRate: number;
  autoSpeakReplies: boolean;
  micSensitivityPreview: number;
  avatarRenderer: AvatarRendererMode;
  avatarIdleMotion: boolean;
  avatarWarmExpressions: boolean;
  themeSurface: ThemeSurface;
  themeAccent: ThemeAccent;
  typographyScale: TypographyScale;
  showSubtitles: boolean;
  enterToSend: boolean;
  saveLocalDemoHistory: boolean;
}
