import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AvatarLipSyncFrame } from '../types/avatar';
import type { SpeechPlaybackStatus } from '../types/chat';
import type { LanguageCode } from '../types/language';

const FEMALE_NAME_HINTS =
  /(\b(heera|neerja|veena|priya|swara|kalpana|lekha|aditi|raveena|kanya|samantha|victoria|karen|zira|aria|jenny|ava|emma|olivia|sonia|libby|natasha|clara|amelie|helena|sabina|female|woman|girl)\b|google uk english female|google हिन्दी)/i;

const MALE_NAME_HINTS =
  /\b(ravi|hemant|prabhat|madhur|david|mark|george|daniel|alex|thomas|richard|male|man|boy|guy|ryan|andrew|christopher|james|william|brian|eric|roger|steffan)\b/i;

const LOCALE_PREFIX_BY_CODE: Record<LanguageCode, string[]> = {
  auto: ['en-in', 'en'],
  en: ['en-in', 'en'],
  hi: ['hi-in', 'hi'],
  'hi-Latn': ['hi-in', 'hi', 'en-in', 'en'],
  bn: ['bn-in', 'bn'],
  ta: ['ta-in', 'ta'],
  te: ['te-in', 'te'],
  mr: ['mr-in', 'mr'],
  es: ['es'],
  fr: ['fr'],
  de: ['de'],
  other: ['en-in', 'en'],
};

function isExcludedMaleVoice(voice: SpeechSynthesisVoice): boolean {
  return MALE_NAME_HINTS.test(voice.name);
}

function isLikelyFemaleVoice(voice: SpeechSynthesisVoice): boolean {
  if (isExcludedMaleVoice(voice)) {
    return false;
  }
  return FEMALE_NAME_HINTS.test(voice.name);
}

function cleanTextForSpeech(rawText: string): string {
  return rawText
    .replace(/```[\s\S]*?```/g, ' code snippet ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface VoiceSelectionResult {
  voice: SpeechSynthesisVoice | null;
  notice: string | null;
}

export function selectBestVoice(
  voices: SpeechSynthesisVoice[],
  languageCode: LanguageCode,
  preferredVoiceURI: string,
): VoiceSelectionResult {
  if (voices.length === 0) {
    return { voice: null, notice: null };
  }

  if (preferredVoiceURI && preferredVoiceURI !== 'auto') {
    const manual = voices.find((v) => v.voiceURI === preferredVoiceURI);
    if (manual && !isExcludedMaleVoice(manual)) {
      return { voice: manual, notice: null };
    }
  }

  const pickFromPrefix = (prefix: string): SpeechSynthesisVoice | null => {
    const matching = voices.filter(
      (v) => v.lang.toLowerCase().startsWith(prefix) && !isExcludedMaleVoice(v),
    );
    if (matching.length === 0) return null;
    const female = matching.find(isLikelyFemaleVoice);
    if (female) return female;
    return matching[0];
  };

  const priorities = LOCALE_PREFIX_BY_CODE[languageCode] ?? ['en-in', 'en'];
  let chosen: SpeechSynthesisVoice | null = null;
  for (const prefix of priorities) {
    chosen = pickFromPrefix(prefix);
    if (chosen) break;
  }

  // Fallback chain to Indian English female -> English female -> any non-male voice
  if (!chosen) {
    chosen =
      pickFromPrefix('en-in') ??
      pickFromPrefix('en') ??
      voices.find(isLikelyFemaleVoice) ??
      voices.find((v) => !isExcludedMaleVoice(v)) ??
      voices.find((v) => v.default) ??
      voices[0];
  }

  // Inform user gently if a specific regional language pack isn't installed on this device
  let notice: string | null = null;
  const primaryPrefix = priorities[0];
  if (
    languageCode !== 'auto' &&
    languageCode !== 'en' &&
    languageCode !== 'hi-Latn' &&
    languageCode !== 'other' &&
    chosen &&
    !chosen.lang.toLowerCase().startsWith(primaryPrefix.split('-')[0])
  ) {
    notice = `No ${primaryPrefix.toUpperCase()} voice pack detected on this device; speaking with ${chosen.name} (${chosen.lang}).`;
  }

  return { voice: chosen, notice };
}

export interface SpeechSynthesisController {
  isSupported: boolean;
  voicesLoaded: boolean;
  availableVoices: SpeechSynthesisVoice[];
  selectedVoice: SpeechSynthesisVoice | null;
  availabilityNotice: string | null;
  status: SpeechPlaybackStatus;
  isSpeaking: boolean;
  activeMessageId: string | null;
  mouthOpenness: number;
  lipSyncFrame: AvatarLipSyncFrame | null;
  speak: (
    text: string,
    options?: {
      messageId?: string | null;
      language?: LanguageCode;
      rate?: number;
      onStart?: () => void;
      onEnd?: () => void;
    },
  ) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
}

export function useSpeechSynthesis({
  language,
  preferredVoiceURI,
  rate,
}: {
  language: LanguageCode;
  preferredVoiceURI: string;
  rate: number;
}): SpeechSynthesisController {
  const isSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voicesLoaded, setVoicesLoaded] = useState(false);
  const [status, setStatus] = useState<SpeechPlaybackStatus>('idle');
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [mouthOpenness, setMouthOpenness] = useState(0);
  const [lipSyncFrame, setLipSyncFrame] = useState<AvatarLipSyncFrame | null>(null);

  const generationRef = useRef(0);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const unlockedRef = useRef(false);
  const boundaryPulseRef = useRef(0);
  const boundaryVisemeRef = useRef<'aa' | 'oh' | 'ee' | null>(null);
  const cadenceTimerRef = useRef<number | null>(null);
  const startTimeoutRef = useRef<number | null>(null);

  // Unlock browser speechSynthesis on first user gesture so async Gemini replies play aloud reliably
  useEffect(() => {
    if (!isSupported || typeof window === 'undefined') return;

    const unlockSpeech = () => {
      if (unlockedRef.current) return;
      unlockedRef.current = true;
      try {
        window.speechSynthesis.resume();
        if (!window.speechSynthesis.speaking && !window.speechSynthesis.pending) {
          const primer = new SpeechSynthesisUtterance('');
          primer.volume = 0;
          primer.rate = 1;
          window.speechSynthesis.speak(primer);
        }
      } catch {
        // Ignore gesture unlock errors
      }
      window.removeEventListener('pointerdown', unlockSpeech);
      window.removeEventListener('keydown', unlockSpeech);
      window.removeEventListener('click', unlockSpeech);
    };

    window.addEventListener('pointerdown', unlockSpeech, { passive: true });
    window.addEventListener('keydown', unlockSpeech, { passive: true });
    window.addEventListener('click', unlockSpeech, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockSpeech);
      window.removeEventListener('keydown', unlockSpeech);
      window.removeEventListener('click', unlockSpeech);
    };
  }, [isSupported]);

  // Discover real voices installed in the browser/OS and reload on voiceschanged
  useEffect(() => {
    if (!isSupported) {
      setVoicesLoaded(true);
      return;
    }

    const syncVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) {
        const sorted = [...list].sort(
          (a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name),
        );
        setAvailableVoices(sorted);
        setVoicesLoaded(true);
      }
    };

    syncVoices();
    window.speechSynthesis.addEventListener('voiceschanged', syncVoices);

    // Some browsers expose an empty list synchronously before initial tick
    const earlyTimer = window.setTimeout(syncVoices, 200);
    const fallbackTimer = window.setTimeout(() => {
      syncVoices();
      setVoicesLoaded(true);
    }, 750);

    return () => {
      window.clearTimeout(earlyTimer);
      window.clearTimeout(fallbackTimer);
      window.speechSynthesis.removeEventListener('voiceschanged', syncVoices);
    };
  }, [isSupported]);

  const { voice: selectedVoice, notice: localeFallbackNotice } = useMemo(
    () => selectBestVoice(availableVoices, language, preferredVoiceURI),
    [availableVoices, language, preferredVoiceURI],
  );

  const availabilityNotice = useMemo(() => {
    if (!isSupported) {
      return 'Browser speech synthesis is unavailable here; text replies still work normally.';
    }
    if (voicesLoaded && availableVoices.length === 0) {
      return 'No system speech voices were reported by this browser.';
    }
    return localeFallbackNotice;
  }, [isSupported, voicesLoaded, availableVoices.length, localeFallbackNotice]);

  // Boundary + cadence-driven vowel animation while speech synthesis is actively playing
  useEffect(() => {
    if (status !== 'speaking') {
      if (cadenceTimerRef.current !== null) {
        window.cancelAnimationFrame(cadenceTimerRef.current);
        cadenceTimerRef.current = null;
      }
      boundaryPulseRef.current = 0;
      setMouthOpenness(0);
      setLipSyncFrame(null);
      return;
    }

    let prevTime = performance.now();
    let phase = 0;
    const visemes = ['aa', 'oh', 'ee'];

    const tick = (now: number) => {
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;

      // Decay word-boundary pulse smoothly and combine with natural speech cadence
      boundaryPulseRef.current = Math.max(0, boundaryPulseRef.current - dt * 3.8);
      phase += dt * 11.5 * Math.max(0.75, Math.min(1.4, rate));

      const cadence = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(phase));
      const openness = Math.min(0.95, Math.max(cadence, boundaryPulseRef.current));
      const visemeIdx = Math.floor((phase / 2.2) % visemes.length);
      const activeViseme =
        boundaryPulseRef.current > 0.2 && boundaryVisemeRef.current
          ? boundaryVisemeRef.current
          : visemes[visemeIdx];

      setMouthOpenness(openness);
      setLipSyncFrame({
        viseme: activeViseme,
        openness,
        timestamp: now,
      });

      cadenceTimerRef.current = window.requestAnimationFrame(tick);
    };

    cadenceTimerRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (cadenceTimerRef.current !== null) {
        window.cancelAnimationFrame(cadenceTimerRef.current);
        cadenceTimerRef.current = null;
      }
    };
  }, [status, rate]);

  const stop = useCallback(() => {
    generationRef.current += 1;
    if (startTimeoutRef.current !== null) {
      window.clearTimeout(startTimeoutRef.current);
      startTimeoutRef.current = null;
    }
    utteranceRef.current = null;
    if (isSupported && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
      window.speechSynthesis.cancel();
    }
    setStatus('idle');
    setActiveMessageId(null);
    setMouthOpenness(0);
    setLipSyncFrame(null);
  }, [isSupported]);

  useEffect(() => {
    return () => {
      if (startTimeoutRef.current !== null) {
        window.clearTimeout(startTimeoutRef.current);
      }
      utteranceRef.current = null;
      if (isSupported && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSupported]);

  const speak = useCallback(
    (
      rawText: string,
      options?: {
        messageId?: string | null;
        language?: LanguageCode;
        rate?: number;
        onStart?: () => void;
        onEnd?: () => void;
      },
    ) => {
      if (!isSupported) return;
      const cleaned = cleanTextForSpeech(rawText);
      if (!cleaned) return;

      const gen = ++generationRef.current;
      if (startTimeoutRef.current !== null) {
        window.clearTimeout(startTimeoutRef.current);
      }

      // Immediately enter speaking state & notify echo guard so mic pauses before audio starts
      setActiveMessageId(options?.messageId ?? null);
      setStatus('speaking');
      options?.onStart?.();

      const needsCancel = window.speechSynthesis.speaking || window.speechSynthesis.pending;
      if (needsCancel) {
        window.speechSynthesis.cancel();
      }

      const targetLang = options?.language ?? language;
      const targetRate = Math.max(0.75, Math.min(1.4, options?.rate ?? rate ?? 1.0));
      const freshVoices = window.speechSynthesis.getVoices();
      const voicePool = freshVoices.length > 0 ? freshVoices : availableVoices;
      const { voice } = selectBestVoice(voicePool, targetLang, preferredVoiceURI);

      // Avoid Chromium/Edge cancel() race condition by delaying speak after cancel (~55ms)
      const queueDelayMs = needsCancel ? 55 : 0;

      const enqueueUtterance = () => {
        if (generationRef.current !== gen) return;

        const utterance = new SpeechSynthesisUtterance(cleaned);
        // Keep strong ref so Chrome/Edge does not garbage-collect utterance mid-speech
        utteranceRef.current = utterance;

        if (voice) {
          utterance.voice = voice;
          utterance.lang = voice.lang;
        } else if (targetLang === 'hi') {
          utterance.lang = 'hi-IN';
        } else if (targetLang === 'bn') {
          utterance.lang = 'bn-IN';
        } else if (targetLang === 'ta') {
          utterance.lang = 'ta-IN';
        } else if (targetLang === 'te') {
          utterance.lang = 'te-IN';
        } else if (targetLang === 'mr') {
          utterance.lang = 'mr-IN';
        } else {
          utterance.lang = 'en-IN';
        }

        utterance.volume = 1;
        utterance.rate = targetRate;
        utterance.pitch = 1.06;

        utterance.onstart = () => {
          if (generationRef.current !== gen) return;
          setStatus('speaking');
          setActiveMessageId(options?.messageId ?? null);
        };

        utterance.onboundary = (event: SpeechSynthesisEvent) => {
          if (generationRef.current !== gen) return;
          boundaryPulseRef.current = 0.92;
          const idx = typeof event.charIndex === 'number' ? event.charIndex : 0;
          const len =
            typeof event.charLength === 'number' && event.charLength > 0 ? event.charLength : 6;
          const slice = cleaned.slice(idx, idx + len).toLowerCase();
          if (/[ou]/.test(slice)) {
            boundaryVisemeRef.current = 'oh';
          } else if (/[ei]/.test(slice)) {
            boundaryVisemeRef.current = 'ee';
          } else {
            boundaryVisemeRef.current = 'aa';
          }
        };

        utterance.onpause = () => {
          if (generationRef.current !== gen) return;
          setStatus('paused');
        };

        utterance.onresume = () => {
          if (generationRef.current !== gen) return;
          setStatus('speaking');
        };

        utterance.onend = () => {
          if (utteranceRef.current === utterance) {
            utteranceRef.current = null;
          }
          if (generationRef.current !== gen) return;
          setStatus('idle');
          setActiveMessageId(null);
          options?.onEnd?.();
        };

        utterance.onerror = () => {
          if (utteranceRef.current === utterance) {
            utteranceRef.current = null;
          }
          if (generationRef.current !== gen) return;
          setStatus('idle');
          setActiveMessageId(null);
          options?.onEnd?.();
        };

        setActiveMessageId(options?.messageId ?? null);
        setStatus('speaking');
        window.speechSynthesis.speak(utterance);
        // Kick Chromium/Edge audio queue immediately so speech never stalls silently
        window.speechSynthesis.resume();
      };

      if (queueDelayMs > 0) {
        startTimeoutRef.current = window.setTimeout(enqueueUtterance, queueDelayMs);
      } else {
        enqueueUtterance();
      }
    },
    [availableVoices, isSupported, language, preferredVoiceURI, rate],
  );

  const pause = useCallback(() => {
    if (!isSupported || status !== 'speaking') return;
    window.speechSynthesis.pause();
    setStatus('paused');
  }, [isSupported, status]);

  const resume = useCallback(() => {
    if (!isSupported || status !== 'paused') return;
    window.speechSynthesis.resume();
    setStatus('speaking');
  }, [isSupported, status]);

  return {
    isSupported,
    voicesLoaded,
    availableVoices,
    selectedVoice,
    availabilityNotice,
    status,
    isSpeaking: status === 'speaking',
    activeMessageId,
    mouthOpenness,
    lipSyncFrame,
    speak,
    pause,
    resume,
    stop,
  };
}
