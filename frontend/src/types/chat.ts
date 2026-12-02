import type { LanguageCode } from './language';
import type { AvatarExpression } from './avatar';

export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  conversationId?: string;
  role: ChatRole;
  content: string;
  language: LanguageCode;
  detectedLanguage?: LanguageCode;
  timestamp: string;
  expression?: AvatarExpression;
  model?: string;
  isDemo?: boolean;
}

export interface ChatConversationError {
  message: string;
  code: string;
  retryable: boolean;
  failedText: string;
}

export type SpeechPlaybackStatus = 'idle' | 'speaking' | 'paused';

export interface AudioPlaybackState {
  status: SpeechPlaybackStatus;
  isPlaying: boolean;
  isPaused: boolean;
  isMuted: boolean;
  playbackRate: number;
  activeMessageId: string | null;
  activeVoiceLabel: string | null;
  isSupported: boolean;
  availabilityNotice: string | null;
}
