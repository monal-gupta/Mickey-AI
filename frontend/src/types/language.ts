export type LanguageCode =
  | 'auto'
  | 'en'
  | 'hi'
  | 'hi-Latn'
  | 'bn'
  | 'ta'
  | 'te'
  | 'mr'
  | 'es'
  | 'fr'
  | 'de'
  | 'other';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  bcp47Tag: string;
  pipelineStatus: 'ui_ready';
  sampleGreeting: string;
  notes?: string;
}
