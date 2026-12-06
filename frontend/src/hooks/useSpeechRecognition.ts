import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LanguageCode } from '../types/language';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstanceLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: ((this: SpeechRecognitionInstanceLike, ev: Event) => void) | null;
  onresult: ((this: SpeechRecognitionInstanceLike, ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((this: SpeechRecognitionInstanceLike, ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: ((this: SpeechRecognitionInstanceLike, ev: Event) => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function mapLanguageToRecognitionLocale(code: LanguageCode): {
  locale: string;
  note: string | null;
} {
  switch (code) {
    case 'hi':
      return { locale: 'hi-IN', note: null };
    case 'bn':
      return { locale: 'bn-IN', note: 'Browser speech recognition uses best-effort Bengali (bn-IN).' };
    case 'ta':
      return { locale: 'ta-IN', note: 'Browser speech recognition uses best-effort Tamil (ta-IN).' };
    case 'te':
      return { locale: 'te-IN', note: 'Browser speech recognition uses best-effort Telugu (te-IN).' };
    case 'mr':
      return { locale: 'mr-IN', note: 'Browser speech recognition uses best-effort Marathi (mr-IN).' };
    case 'es':
      return { locale: 'es-ES', note: null };
    case 'fr':
      return { locale: 'fr-FR', note: null };
    case 'de':
      return { locale: 'de-DE', note: null };
    case 'hi-Latn':
      return {
        locale: 'en-IN',
        note: 'Hinglish voice input uses Indian English (en-IN) best-effort browser transcription.',
      };
    case 'auto':
    case 'en':
    case 'other':
    default:
      return { locale: 'en-IN', note: null };
  }
}

export function useSpeechRecognition({
  language,
  onFinalTranscript,
  onBeforeStart,
  continuousMode = false,
  isAvatarSpeaking = false,
  silenceTimeoutMs = 1300,
}: {
  language: LanguageCode;
  onFinalTranscript: (transcript: string) => void;
  onBeforeStart?: () => void;
  continuousMode?: boolean;
  isAvatarSpeaking?: boolean;
  silenceTimeoutMs?: number;
}) {
  const RecognitionCtor = useMemo(() => getSpeechRecognitionConstructor(), []);
  const isSupported = Boolean(RecognitionCtor);

  const [isListening, setIsListening] = useState(false);
  const [isHandsFreeActive, setIsHandsFreeActive] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const finalBufferRef = useRef('');
  const interimBufferRef = useRef('');
  const submittedRef = useRef(false);
  const consumedResultCountRef = useRef(0);
  const lastResultCountRef = useRef(0);

  const isHandsFreeRef = useRef(false);
  const isAvatarSpeakingRef = useRef(isAvatarSpeaking);
  isAvatarSpeakingRef.current = isAvatarSpeaking;
  const pausedForSpeakingRef = useRef(false);
  const silenceTimerRef = useRef<number | null>(null);
  const restartTimerRef = useRef<number | null>(null);

  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;
  const onBeforeStartRef = useRef(onBeforeStart);
  onBeforeStartRef.current = onBeforeStart;

  const { locale, note: localeNote } = useMemo(
    () => mapLanguageToRecognitionLocale(language),
    [language],
  );

  const clearTimers = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const cleanupInstance = useCallback(() => {
    const rec = recognitionRef.current;
    if (!rec) return;
    rec.onstart = null;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    recognitionRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      isHandsFreeRef.current = false;
      clearTimers();
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore abort cleanup error
      }
      cleanupInstance();
    };
  }, [cleanupInstance, clearTimers]);

  const flushBufferedTranscript = useCallback(() => {
    const combined = `${finalBufferRef.current} ${interimBufferRef.current}`.trim();
    consumedResultCountRef.current = lastResultCountRef.current;
    finalBufferRef.current = '';
    interimBufferRef.current = '';
    setInterimTranscript('');

    if (combined && !isAvatarSpeakingRef.current) {
      onFinalRef.current(combined);
    }
  }, []);

  const startRecognitionSession = useCallback(
    (invokeBeforeStart: boolean) => {
      if (!RecognitionCtor) {
        setErrorMessage(
          'Voice input is not supported in this browser (try Chrome or Edge). You can type your message below anytime.',
        );
        return;
      }

      clearTimers();
      setErrorMessage(null);
      setInterimTranscript('');
      finalBufferRef.current = '';
      interimBufferRef.current = '';
      submittedRef.current = false;
      consumedResultCountRef.current = 0;
      lastResultCountRef.current = 0;

      if (invokeBeforeStart) {
        onBeforeStartRef.current?.();
      }

      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore prior instance abort errors
      }
      cleanupInstance();

      const recognition = new RecognitionCtor();
      recognition.lang = locale;
      recognition.continuous = continuousMode;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        if (isAvatarSpeakingRef.current || pausedForSpeakingRef.current) {
          return;
        }

        lastResultCountRef.current = event.results.length;
        let finals = '';
        let interims = '';
        const startIdx = Math.min(consumedResultCountRef.current, event.results.length);
        for (let i = startIdx; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result[0]?.transcript ?? '';
          if (result.isFinal) {
            finals += `${text} `;
          } else {
            interims += `${text} `;
          }
        }

        const trimmedFinal = finals.trim();
        const trimmedInterim = interims.trim();
        finalBufferRef.current = trimmedFinal;
        interimBufferRef.current = trimmedInterim;
        const preview = `${trimmedFinal} ${trimmedInterim}`.trim();
        setInterimTranscript(preview);

        if (continuousMode && preview) {
          if (silenceTimerRef.current !== null) {
            window.clearTimeout(silenceTimerRef.current);
          }
          silenceTimerRef.current = window.setTimeout(() => {
            silenceTimerRef.current = null;
            flushBufferedTranscript();
          }, silenceTimeoutMs);
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        switch (event.error) {
          case 'not-allowed':
          case 'service-not-allowed':
            isHandsFreeRef.current = false;
            setIsHandsFreeActive(false);
            setErrorMessage(
              'Microphone permission was denied. Allow mic access in your browser bar to talk, or type below.',
            );
            break;
          case 'no-speech':
            if (!continuousMode || !isHandsFreeRef.current) {
              setErrorMessage(
                'No speech was detected. Click the microphone again when you are ready to speak.',
              );
            }
            break;
          case 'audio-capture':
            isHandsFreeRef.current = false;
            setIsHandsFreeActive(false);
            setErrorMessage(
              'No microphone was found on this device. Please check your input device or type below.',
            );
            break;
          case 'network':
            setErrorMessage(
              'Browser speech recognition encountered a network issue. Try again or type your message.',
            );
            break;
          case 'aborted':
            break;
          default:
            if (!continuousMode) {
              setErrorMessage(`Voice input stopped (${event.error}). You can try again or type below.`);
            }
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        setInterimTranscript('');
        cleanupInstance();

        if (continuousMode) {
          if (silenceTimerRef.current !== null) {
            window.clearTimeout(silenceTimerRef.current);
            silenceTimerRef.current = null;
          }
          const combined = `${finalBufferRef.current} ${interimBufferRef.current}`.trim();
          finalBufferRef.current = '';
          interimBufferRef.current = '';
          if (combined && !isAvatarSpeakingRef.current && !pausedForSpeakingRef.current) {
            onFinalRef.current(combined);
          }

          if (
            isHandsFreeRef.current &&
            !isAvatarSpeakingRef.current &&
            !pausedForSpeakingRef.current
          ) {
            restartTimerRef.current = window.setTimeout(() => {
              restartTimerRef.current = null;
              if (
                isHandsFreeRef.current &&
                !isAvatarSpeakingRef.current &&
                !pausedForSpeakingRef.current
              ) {
                startRecognitionSession(false);
              }
            }, 140);
          }
        } else {
          const combined = (finalBufferRef.current || interimBufferRef.current).trim();
          if (combined && !submittedRef.current) {
            submittedRef.current = true;
            onFinalRef.current(combined);
          }
        }
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        setIsListening(false);
        if (!continuousMode) {
          setErrorMessage('Could not start the microphone right now. Please try again.');
        }
      }
    },
    [
      RecognitionCtor,
      cleanupInstance,
      clearTimers,
      continuousMode,
      flushBufferedTranscript,
      locale,
      silenceTimeoutMs,
    ],
  );

  const startListening = useCallback(() => {
    if (continuousMode) {
      isHandsFreeRef.current = true;
      setIsHandsFreeActive(true);
      pausedForSpeakingRef.current = false;
    }
    startRecognitionSession(true);
  }, [continuousMode, startRecognitionSession]);

  const stopListening = useCallback(() => {
    isHandsFreeRef.current = false;
    setIsHandsFreeActive(false);
    pausedForSpeakingRef.current = false;
    clearTimers();
    finalBufferRef.current = '';
    interimBufferRef.current = '';
    setInterimTranscript('');

    const rec = recognitionRef.current;
    if (rec) {
      try {
        rec.stop();
      } catch {
        setIsListening(false);
      }
    } else {
      setIsListening(false);
    }
  }, [clearTimers]);

  /**
   * Echo guard: immediately pause speech recognition while Mickey speaks aloud,
   * preserving `isHandsFreeActive` so listening resumes automatically on utterance end.
   */
  const pauseForTTS = useCallback(() => {
    pausedForSpeakingRef.current = true;
    clearTimers();
    finalBufferRef.current = '';
    interimBufferRef.current = '';
    setInterimTranscript('');

    const rec = recognitionRef.current;
    if (rec) {
      try {
        rec.abort();
      } catch {
        // Ignore abort errors
      }
    }
    setIsListening(false);
  }, [clearTimers]);

  /**
   * Echo guard resume: restart continuous recognition once Mickey finishes speaking,
   * if hands-free mode is still unmuted.
   */
  const resumeAfterTTS = useCallback(() => {
    pausedForSpeakingRef.current = false;
    if (!continuousMode || !isHandsFreeRef.current) return;

    clearTimers();
    restartTimerRef.current = window.setTimeout(() => {
      restartTimerRef.current = null;
      if (isHandsFreeRef.current && !isAvatarSpeakingRef.current && !pausedForSpeakingRef.current) {
        startRecognitionSession(false);
      }
    }, 180);
  }, [clearTimers, continuousMode, startRecognitionSession]);

  const toggleListening = useCallback(() => {
    if (continuousMode) {
      if (isHandsFreeRef.current) {
        stopListening();
      } else {
        startListening();
      }
      return;
    }

    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [continuousMode, isListening, startListening, stopListening]);

  const dismissMicError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  return {
    isSupported,
    isListening,
    isHandsFreeActive,
    interimTranscript,
    errorMessage,
    locale,
    localeNote,
    startListening,
    stopListening,
    pauseForTTS,
    resumeAfterTTS,
    toggleListening,
    dismissMicError,
  };
}
