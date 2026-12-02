import type { LanguageCode } from './language';

export type HistoryItemKind = 'conversation' | 'interview';

export interface HistoryItem {
  id: string;
  kind: HistoryItemKind;
  title: string;
  language: LanguageCode;
  preview: string;
  messageCount: number;
  updatedAt: string;
  durationLabel?: string;
  sampleScore?: number;
  reportId?: string;
  isSampleData: boolean;
  snippetMessages?: Array<{
    speaker: 'You' | 'Mickey';
    text: string;
  }>;
}
