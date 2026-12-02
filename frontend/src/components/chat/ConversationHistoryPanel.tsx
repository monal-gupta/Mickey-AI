import { MessageSquare, Sparkles, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { HistoryItem } from '../../types/history';
import { getLanguageOption } from '../../services/languages';

interface ConversationHistoryPanelProps {
  items: HistoryItem[];
  onQuickPrompt: (prompt: string) => void;
  onSelectThread?: (conversationId: string) => void;
  onClearConversation: () => void;
}

const STARTER_PROMPTS = [
  'Explain recursion simply with an everyday example.',
  'Mere resume ko internship ke liye improve karne ke tips do.',
  'मैं इंटरव्यू में आत्मविश्वास से कैसे बोल सकता हूँ?',
];

export function ConversationHistoryPanel({
  items,
  onQuickPrompt,
  onSelectThread,
  onClearConversation,
}: ConversationHistoryPanelProps) {
  const recentChats = items.filter((item) => item.kind === 'conversation').slice(0, 5);

  return (
    <aside
      aria-label="Conversation history and quick topics"
      className="flex flex-col gap-4 rounded-[1.75rem] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 shadow-[var(--shadow-card)]"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
          Your Corner
        </h2>
        <button
          type="button"
          onClick={onClearConversation}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-1 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--tint-blush)]/70 cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>New chat</span>
        </button>
      </div>

      {/* Gentle Conversation Starters */}
      <div className="space-y-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Try a prompt</span>
        </p>
        <div className="flex flex-col gap-2">
          {STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => onQuickPrompt(prompt)}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2.5 text-left text-xs sm:text-sm text-[var(--ink-primary)] transition-colors hover:bg-[var(--tint-lavender)]/45 cursor-pointer"
            >
              &ldquo;{prompt}&rdquo;
            </button>
          ))}
        </div>
      </div>

      {/* Recent Conversation History Panel */}
      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Recent threads</span>
          </p>
          <Link
            to="/history"
            className="text-xs font-semibold text-[var(--accent-ink)] underline underline-offset-4 hover:opacity-80"
          >
            View all
          </Link>
        </div>

        <ul className="space-y-2">
          {recentChats.map((entry) => {
            const canResume = !entry.isSampleData && Boolean(onSelectThread);
            return (
              <li key={entry.id}>
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-[var(--ink-primary)]">
                      {entry.title}
                    </p>
                    <span className="shrink-0 rounded-full bg-[var(--tint-lavender)] px-2 py-0.5 text-[10px] font-semibold text-[#40343A]">
                      {getLanguageOption(entry.language).name}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-[var(--ink-secondary)] leading-relaxed">
                    {entry.preview}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-[var(--ink-secondary)]">
                    <span>
                      {entry.updatedAt} &bull; {entry.isSampleData ? 'Sample' : 'Saved'}
                    </span>
                    {canResume && (
                      <button
                        type="button"
                        onClick={() => onSelectThread?.(entry.id)}
                        className="font-semibold text-[var(--accent-ink)] underline underline-offset-2 hover:opacity-80 cursor-pointer"
                      >
                        Resume
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </aside>
  );
}
