import type { LanguageCode, LanguageOption } from '../types/language';

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    code: 'auto',
    name: 'Auto-detect',
    nativeName: 'Automatic Detection',
    bcp47Tag: 'und',
    pipelineStatus: 'ui_ready',
    sampleGreeting: "Hey! I'm Mickey. I'm happy you're here. What would you like to talk about?",
    notes: 'Automatically detects your language in live Gemini chat. Voice speech recognition connects in the next phase.',
  },
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    bcp47Tag: 'en-IN',
    pipelineStatus: 'ui_ready',
    sampleGreeting: "Hey! I'm Mickey. I'm happy you're here. What would you like to talk about?",
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    bcp47Tag: 'hi-IN',
    pipelineStatus: 'ui_ready',
    sampleGreeting: 'नमस्ते! मैं मिकी हूँ। आप यहाँ हैं, यह देखकर अच्छा लगा। आज हम किस बारे में बात करें?',
  },
  {
    code: 'hi-Latn',
    name: 'Hinglish',
    nativeName: 'Hinglish (Hindi + English)',
    bcp47Tag: 'hi-Latn',
    pipelineStatus: 'ui_ready',
    sampleGreeting: "Hey! Main Mickey hoon. Aapke saath baat karke bahut achha laga — aaj kis topic par baat karein?",
    notes: 'Designed for natural mixed Hindi-English conversation.',
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    bcp47Tag: 'bn-IN',
    pipelineStatus: 'ui_ready',
    sampleGreeting: 'হ্যালো! আমি মিকি। আজ আমরা কোন বিষয়ে কথা বলব?',
  },
  {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    bcp47Tag: 'ta-IN',
    pipelineStatus: 'ui_ready',
    sampleGreeting: 'வணக்கம்! நான் மிக்கி. இன்று நாம் எதைப் பற்றி பேசலாம்?',
  },
  {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    bcp47Tag: 'te-IN',
    pipelineStatus: 'ui_ready',
    sampleGreeting: 'హలో! నేను మిక్కీ. ఈరోజు మనం ఏ విషయం గురించి మాట్లాడుకుందాం?',
  },
  {
    code: 'mr',
    name: 'Marathi',
    nativeName: 'मराठी',
    bcp47Tag: 'mr-IN',
    pipelineStatus: 'ui_ready',
    sampleGreeting: 'नमस्कार! मी मिकी आहे. आज आपण कोणत्या विषयावर बोलायचे?',
  },
  {
    code: 'es',
    name: 'Spanish',
    nativeName: 'Español',
    bcp47Tag: 'es-ES',
    pipelineStatus: 'ui_ready',
    sampleGreeting: '¡Hola! Soy Mickey. Me alegra que estés aquí. ¿De qué te gustaría hablar hoy?',
  },
  {
    code: 'fr',
    name: 'French',
    nativeName: 'Français',
    bcp47Tag: 'fr-FR',
    pipelineStatus: 'ui_ready',
    sampleGreeting: "Salut ! Je suis Mickey. Ravi de te retrouver ici. De quoi aimerais-tu parler aujourd'hui ?",
  },
  {
    code: 'de',
    name: 'German',
    nativeName: 'Deutsch',
    bcp47Tag: 'de-DE',
    pipelineStatus: 'ui_ready',
    sampleGreeting: 'Hallo! Ich bin Mickey. Schön, dass du da bist. Worüber möchtest du sprechen?',
  },
  {
    code: 'other',
    name: 'Other Languages',
    nativeName: 'More Languages (Planned)',
    bcp47Tag: 'mul',
    pipelineStatus: 'ui_ready',
    sampleGreeting: "Hey! I'm Mickey. Additional regional and global languages work in Gemini text chat today and will connect to voice in the next phase.",
    notes: 'Supports additional regional and global languages via Gemini.',
  },
];

export const INTERVIEW_LANGUAGES: LanguageOption[] = SUPPORTED_LANGUAGES.filter(
  (lang) => lang.code !== 'auto',
);

export function getLanguageOption(code: LanguageCode): LanguageOption {
  return SUPPORTED_LANGUAGES.find((lang) => lang.code === code) ?? SUPPORTED_LANGUAGES[0];
}
