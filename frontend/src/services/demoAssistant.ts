import type { ChatMessage } from '../types/chat';
import type { LanguageCode } from '../types/language';
import { getLanguageOption } from './languages';
import { postDemoAssistantReply } from './apiClient';

const LOCAL_DEMO_REPLIES: Partial<Record<LanguageCode, string>> = {
  en:
    "I've got your note! Right now we're exploring the Phase 1 UI preview — once live AI & speech connect in Phase 2, I'll answer thoughtfully in real time.",
  hi:
    'आपका संदेश मिल गया! अभी हम Phase 1 UI डेमो देख रहे हैं। Phase 2 में लाइव AI और आवाज़ जुड़ने के बाद हम सहज बातचीत कर सकेंगे।',
  'hi-Latn':
    "Message mil gaya! Abhi hum Phase 1 UI demo mode mein hain — Phase 2 mein live AI aur voice connect hone ke baad hum bilkul naturally baat karenge.",
  bn:
    'আপনার বার্তা পেয়েছি! এটি Phase 1 UI ডেমো মোড — Phase 2-এ লাইভ AI ও ভয়েস যুক্ত হবে।',
  ta:
    'உங்கள் செய்தி கிடைத்தது! இது Phase 1 UI டெமோ முறை. Phase 2-இல் நேரடி AI மற்றும் குரல் இணைக்கப்படும்.',
  te:
    'మీ సందేశం అందింది! ప్రస్తుతం ఇది Phase 1 UI డెమో మోడ్. Phase 2లో లైవ్ AI మరియు వాయిస్ కనెక్ట్ అవుతాయి.',
  mr:
    'तुमचा संदेश मिळाला! सध्या हा Phase 1 UI डेमो आहे — Phase 2 मध्ये लाईव्ह AI आणि आवाज जोडला जाईल.',
  es:
    '¡Recibí tu mensaje! Ahora mismo estamos en la vista previa de interfaz de la Fase 1; la IA conversacional se conectará en la Fase 2.',
  fr:
    "J'ai bien reçu votre message ! Nous sommes actuellement dans l'aperçu UI de la Phase 1 ; l'IA vocale et textuelle sera connectée en Phase 2.",
  de:
    'Ich habe deine Nachricht erhalten! Aktuell läuft die Phase-1-UI-Vorschau — die Live-KI wird in Phase 2 verbunden.',
};

export function createWelcomeMessage(language: LanguageCode): ChatMessage {
  const langOption = getLanguageOption(language);
  return {
    id: `welcome-${language}`,
    role: 'assistant',
    content: langOption.sampleGreeting,
    language,
    detectedLanguage: language === 'auto' ? 'en' : language,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    expression: 'warm',
    isDemo: true,
  };
}

export function inferDemoLanguage(text: string, selected: LanguageCode): LanguageCode {
  if (selected !== 'auto') return selected;
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  if (/[\u0980-\u09FF]/.test(text)) return 'bn';
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta';
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te';
  const lower = text.toLowerCase();
  if (/\b(kya|kaise|bhai|yaar|hoon|nahi|achha|samjhao|theek|karna)\b/.test(lower)) {
    return 'hi-Latn';
  }
  return 'en';
}

export async function generateDemoReply(
  userText: string,
  selectedLanguage: LanguageCode,
): Promise<ChatMessage> {
  const detected = inferDemoLanguage(userText, selectedLanguage);
  const backendReply = await postDemoAssistantReply(userText, selectedLanguage);
  const content =
    backendReply?.content ??
    LOCAL_DEMO_REPLIES[detected] ??
    `Received your prompt in UI preview mode (${getLanguageOption(selectedLanguage).name}). Live multilingual AI processing arrives in Phase 2.`;

  return {
    id: `assistant-${Date.now()}`,
    role: 'assistant',
    content,
    language: selectedLanguage,
    detectedLanguage: detected,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    expression: 'encouraging',
    isDemo: true,
  };
}
