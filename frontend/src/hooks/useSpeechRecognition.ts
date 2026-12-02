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
}: {
  language: LanguageCode;
  onFinalTranscript: (transcript: string) => void;
  onBeforeStart?: () => void;
}) {
  const RecognitionCtor = useMemo(() => getSpeechRecognitionConstructor(), []);
  const isSupported = Boolean(RecognitionCtor);

  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const finalBufferRef = useRef('');
  const interimBufferRef = useRef('');
  const submittedRef = useRef(false);
  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;

  const { locale, note: localeNote } = useMemo(
    () => mapLanguageToRecognitionLocale(language),
    [language],
  );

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
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore abort cleanup error
      }
      cleanupInstance();
    };
  }, [cleanupInstance]);

  const stopListening = useCallback(() => {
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
  }, []);

  const startListening = useCallback(() => {
    if (!RecognitionCtor) {
      setErrorMessage(
        'Voice input is not supported in this browser (try Chrome or Edge). You can type your message below anytime.',
      );
      return;
    }

    setErrorMessage(null);
    setInterimTranscript('');
    finalBufferRef.current = '';
    interimBufferRef.current = '';
    submittedRef.current = false;

    onBeforeStart?.();

    try {
      recognitionRef.current?.abort();
    } catch {
      // Ignore prior instance abort errors
    }
    cleanupInstance();

    const recognition = new RecognitionCtor();
    recognition.lang = locale;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      let finals = '';
      let interims = '';
      for (let i = 0; i < event.results.length; i += 1) {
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
      setInterimTranscript(trimmedInterim || trimmedFinal);
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      switch (event.error) {
        case 'not-allowed':
        case 'service-not-allowed':
          setErrorMessage(
            'Microphone permission was denied. Allow mic access in your browser bar to talk, or type below.',
          );
          break;
        case 'no-speech':
          setErrorMessage(
            'No speech was detected. Click the microphone again when you are ready to speak.',
          );
          break;
        case 'audio-capture':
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
          setErrorMessage(`Voice input stopped (${event.error}). You can try again or type below.`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimTranscript('');
      cleanupInstance();

      const combined = (finalBufferRef.current || interimBufferRef.current).trim();
      if (combined && !submittedRef.current) {
        submittedRef.current = true;
        onFinalRef.current(combined);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setErrorMessage('Could not start the microphone right now. Please try again.');
    }
  }, [RecognitionCtor, cleanupInstance, locale, onBeforeStart]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  const dismissMicError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  return {
    isSupported,
    isListening,
    interimTranscript,
    errorMessage,
    locale,
    localeNote,
    startListening,
    stopListening,
    toggleListening,
    dismissMicError,
  };
}
