import { useEffect, useRef } from 'react';
import { Square, Volume2 } from 'lucide-react';
import type { ChatMessage } from '../../types/chat';
import type { LanguageCode } from '../../types/language';
import { getLanguageOption } from '../../services/languages';

interface ChatMessageListProps {
  messages: ChatMessage[];
  isThinking: boolean;
  autoScroll?: boolean;
  speakingMessageId?: string | null;
  isSpeechSupported?: boolean;
  onSpeakMessage?: (text: string, messageId: string, language: LanguageCode) => void;
  onStopSpeaking?: () => void;
}

export function ChatMessageList({
  messages,
  isThinking,
  autoScroll = true,
  speakingMessageId = null,
  isSpeechSupported = false,
  onSpeakMessage,
  onStopSpeaking,
}: ChatMessageListProps) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoScroll || !listRef.current) return;
    // Scroll only the internal log container — never scroll the browser viewport away from the 3D avatar
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages.length, isThinking, autoScroll]);

  return (
    <div
      ref={listRef}
      role="log"
      aria-label="Conversation messages"
      aria-live="polite"
      className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6"
    >
      {messages.map((msg) => {
        const isUser = msg.role === 'user';
        const effectiveLang = msg.detectedLanguage ?? msg.language;
        const langLabel = getLanguageOption(effectiveLang).name;
        const isThisSpeaking = !isUser && speakingMessageId === msg.id;

        return (
          <article
            key={msg.id}
            className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
          >
            <div className="mb-1 flex items-center gap-2 px-1 text-[11px] font-medium text-[var(--ink-secondary)]">
              <span>{isUser ? 'You' : 'Mickey'}</span>
              <span aria-hidden="true">&middot;</span>
              <span>{msg.timestamp}</span>
              <span className="rounded-full bg-[var(--bg-surface-subtle)] px-2 py-0.5 text-[10px]">
                {langLabel}
              </span>
              {!isUser && isSpeechSupported && onSpeakMessage && (
                <button
                  type="button"
                  onClick={() => {
                    if (isThisSpeaking) {
                      onStopSpeaking?.();
                    } else {
                      onSpeakMessage(msg.content, msg.id, effectiveLang);
                    }
                  }}
                  aria-label={isThisSpeaking ? 'Stop speaking this reply' : 'Speak this reply aloud'}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                    isThisSpeaking
                      ? 'bg-[#F5DDE5] text-[#6B2F44]'
                      : 'bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] border border-[var(--border-subtle)]'
                  }`}
                >
                  {isThisSpeaking ? (
                    <>
                      <Square className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3 w-3" aria-hidden="true" />
                      <span>Speak</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div
              className={`max-w-[88%] sm:max-w-[78%] rounded-[1.45rem] px-4 py-3 text-sm sm:text-[15px] leading-relaxed shadow-2xs ${
                isUser
                  ? 'rounded-br-md bg-[var(--tint-sage)] text-[#40343A] border border-[#C3D8CA]'
                  : 'rounded-bl-md bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-subtle)]'
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.content}</p>
            </div>
          </article>
        );
      })}

      {isThinking && (
        <div className="flex flex-col items-start">
          <span className="mb-1 px-1 text-[11px] font-medium text-[var(--ink-secondary)]">
            Mickey is thinking...
          </span>
          <div className="rounded-[1.45rem] rounded-bl-md border border-[#D4C4EC] bg-[var(--tint-lavender)]/65 px-4 py-3 text-sm text-[#40343A]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#5D4482] animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="h-2 w-2 rounded-full bg-[#5D4482] animate-bounce" style={{ animationDelay: '140ms' }} />
              <span className="h-2 w-2 rounded-full bg-[#5D4482] animate-bounce" style={{ animationDelay: '280ms' }} />
            </span>
          </div>
        </div>
      )}

    </div>
  );
}
