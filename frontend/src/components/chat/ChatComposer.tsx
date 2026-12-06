import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Mic, Send, X } from 'lucide-react';
import { MicrophoneButton } from '../voice/MicrophoneButton';

interface ChatComposerProps {
  onSend: (text: string) => void;
  isBusy: boolean;
  isMicActive: boolean;
  onToggleMic: () => void;
  interimTranscript?: string;
  micError?: string | null;
  onDismissMicError?: () => void;
  micLocaleNote?: string | null;
  isMicSupported?: boolean;
  enterToSend?: boolean;
  placeholder?: string;
}

export function ChatComposer({
  onSend,
  isBusy,
  isMicActive,
  onToggleMic,
  interimTranscript = '',
  micError = null,
  onDismissMicError,
  micLocaleNote = null,
  isMicSupported = true,
  enterToSend = true,
  placeholder = 'Write or speak to Mickey... (Try English, Hindi, or Hinglish)',
}: ChatComposerProps) {
  const [text, setText] = useState('');
  const inputId = useId();
  const hintId = `${inputId}-hint`;
  const formRef = useRef<HTMLFormElement>(null);
  const lastCompositionEndRef = useRef<number | null>(null);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || isBusy) return;
    onSend(trimmed);
    setText('');
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!enterToSend) return;
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();

      // IME-safe submit guard (handles native isComposing, keyCode 229, and Safari timing)
      const nativeEvt = event.nativeEvent as unknown as {
        isComposing?: boolean;
        keyCode?: number;
        timeStamp?: number;
      };
      if (nativeEvt.isComposing || nativeEvt.keyCode === 229) {
        return;
      }
      if (
        lastCompositionEndRef.current !== null &&
        typeof nativeEvt.timeStamp === 'number' &&
        Math.abs(nativeEvt.timeStamp - lastCompositionEndRef.current) < 50
      ) {
        return;
      }

      formRef.current?.requestSubmit();
    }
  };

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:p-4 rounded-b-[1.75rem]"
    >
      <label htmlFor={inputId} className="visually-hidden">
        Message to Mickey
      </label>

      <div className="flex flex-col gap-2.5">
        {isMicActive && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2.5 rounded-2xl border border-[#B2CEBC] bg-[#DDEBE2]/75 px-3.5 py-2 text-xs sm:text-sm text-[#264733]"
          >
            <Mic className="h-4 w-4 shrink-0 animate-pulse" aria-hidden="true" />
            <p className="flex-1 leading-snug">
              {interimTranscript ? (
                <span>
                  <strong className="font-semibold">Listening:</strong> &ldquo;{interimTranscript}&rdquo;
                </span>
              ) : (
                <span>Hands-free listening — speak naturally; pauses of ~1.3s auto-send to Mickey.</span>
              )}
            </p>
          </div>
        )}

        {micError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 rounded-2xl border border-[#DFABB9] bg-[#F5DDE5]/80 px-3.5 py-2 text-xs text-[#5E2438]"
          >
            <span>{micError}</span>
            {onDismissMicError && (
              <button
                type="button"
                onClick={onDismissMicError}
                aria-label="Dismiss microphone notice"
                className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-[#FFFFFF]/70 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        <textarea
          id={inputId}
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          onCompositionEnd={(e) => {
            lastCompositionEndRef.current = e.nativeEvent.timeStamp;
          }}
          aria-describedby={hintId}
          placeholder={placeholder}
          className="w-full resize-y min-h-[58px] max-h-40 rounded-2xl border border-[var(--border-control)] bg-[var(--bg-surface-soft)] px-4 py-3 text-sm sm:text-[15px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/85 focus:bg-[var(--bg-surface)]"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p id={hintId} className="text-[11px] text-[var(--ink-secondary)]">
            {!isMicSupported
              ? 'Browser mic unsupported here — type with Enter to send.'
              : micLocaleNote
                ? micLocaleNote
                : enterToSend
                  ? 'Press Enter to send, Shift + Enter for a new line'
                  : 'Use Send button or Speak mic to reply'}
          </p>

          <div className="flex items-center gap-2">
            <MicrophoneButton
              isActive={isMicActive}
              onToggle={onToggleMic}
              disabled={isBusy}
              label={isMicActive ? 'Mute hands-free microphone' : 'Unmute hands-free microphone'}
              idleText="Mic Muted"
              activeText="Hands-Free On"
            />
            <button
              type="submit"
              disabled={!text.trim() || isBusy}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[var(--accent-brand-solid)] px-5 py-2 text-sm font-semibold text-[var(--accent-brand-text)] transition-all hover:bg-[var(--accent-brand-solid-hover)] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              <span>Send</span>
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
