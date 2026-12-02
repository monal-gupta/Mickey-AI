import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, MessageCircle, Search, Trash2 } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import {
  deleteConversationApi,
  deleteInterviewReportApi,
} from '../services/apiClient';
import { getLanguageOption } from '../services/languages';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';
import { DemoNotice } from '../components/common/DemoNotice';
import type { HistoryItem, HistoryItemKind } from '../types/history';

type FilterTab = 'all' | HistoryItemKind;

export function History() {
  useDocumentTitle('Conversation History');
  const {
    historyItems,
    refreshHistory,
    removeLocalHistoryEntry,
    deleteInterviewReportLocal,
  } = useAppContext();
  const [filter, setFilter] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const searchId = useId();

  const handleDeleteItem = async (item: HistoryItem) => {
    if (item.isSampleData || deletingId) return;
    setDeletingId(item.id);
    try {
      if (item.kind === 'interview') {
        const targetId = item.reportId ?? item.id;
        await deleteInterviewReportApi(targetId);
        deleteInterviewReportLocal(targetId);
      } else {
        await deleteConversationApi(item.id);
      }
      removeLocalHistoryEntry(item.id);
      await refreshHistory();
    } finally {
      setDeletingId(null);
    }
  };

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return historyItems.filter((item) => {
      if (filter !== 'all' && item.kind !== filter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.preview.toLowerCase().includes(q) ||
        getLanguageOption(item.language).name.toLowerCase().includes(q)
      );
    });
  }, [historyItems, filter, query]);

  return (
    <div className="mx-auto max-w-5xl space-y-7 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--ink-primary)]">
            Conversation History
          </h1>
          <p className="mt-1.5 text-sm sm:text-base text-[var(--ink-secondary)]">
            Revisit your cozy study chats, career questions, and mock interview practice rounds.
          </p>
        </div>

        <Link
          to="/assistant"
          className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[var(--accent-brand-solid)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-brand-text)] hover:bg-[var(--accent-brand-solid-hover)]"
        >
          New Conversation
        </Link>
      </div>

      <DemoNotice
        tone="cream"
        title="Saved Chats & Sample Previews"
        message="Real Gemini conversations are saved locally in SQLite (and synced with this browser) alongside clearly labeled sample demonstration entries."
      />

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="group" aria-label="Filter history entries" className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'All Activity' },
              { id: 'conversation', label: 'Conversations' },
              { id: 'interview', label: 'Mock Interviews' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              aria-pressed={filter === tab.id}
              className={`min-h-[38px] rounded-full px-4 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-[var(--accent-fill)] text-[#40343A] ring-1 ring-[var(--border-subtle)]'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <label htmlFor={searchId} className="visually-hidden">
            Search conversation history
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]"
            aria-hidden="true"
          />
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search topics or languages..."
            className="w-full min-h-[42px] rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)] pl-10 pr-4 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/80"
          />
        </div>
      </div>

      {/* History List */}
      {filteredItems.length === 0 ? (
        <Card tone="white" className="p-8 text-center space-y-2">
          <p className="font-display text-lg font-semibold text-[var(--ink-primary)]">
            No matching threads found
          </p>
          <p className="text-sm text-[var(--ink-secondary)]">
            Try clearing your search filter or start a fresh chat with Mickey.
          </p>
        </Card>
      ) : (
        <ul className="space-y-4">
          {filteredItems.map((item) => {
            const isInterview = item.kind === 'interview';
            const langName = getLanguageOption(item.language).name;
            return (
              <li key={item.id}>
                <Card tone="white" className="p-5 sm:p-6 space-y-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-[#40343A] ${
                          isInterview ? 'bg-[var(--tint-sage)]' : 'bg-[var(--tint-lavender)]'
                        }`}
                      >
                        {isInterview ? (
                          <Briefcase className="h-5 w-5" />
                        ) : (
                          <MessageCircle className="h-5 w-5" />
                        )}
                      </span>
                      <div>
                        <h2 className="font-display text-lg sm:text-xl font-semibold text-[var(--ink-primary)]">
                          {item.title}
                        </h2>
                        <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                          {item.updatedAt} &bull; {item.messageCount} messages
                          {item.durationLabel ? ` • ${item.durationLabel}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {typeof item.sampleScore === 'number' && (
                        <Badge tone="lavender">Score: {item.sampleScore}/100</Badge>
                      )}
                      <Badge tone={isInterview ? 'sage' : 'lavender'}>{langName}</Badge>
                      <Badge tone={item.isSampleData ? 'cream' : 'blush'}>
                        {item.isSampleData ? 'Sample Data' : 'Saved'}
                      </Badge>
                    </div>
                  </div>

                  <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                    {item.preview}
                  </p>

                  {item.snippetMessages && item.snippetMessages.length > 0 && (
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-3.5 space-y-2 text-xs sm:text-sm">
                      {item.snippetMessages.map((line, index) => (
                        <p key={index} className="text-[var(--ink-primary)]">
                          <strong className="font-semibold">{line.speaker}:</strong> {line.text}
                        </p>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    {!item.isSampleData ? (
                      <button
                        type="button"
                        onClick={() => void handleDeleteItem(item)}
                        disabled={deletingId === item.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3 py-1 text-xs font-semibold text-[#7A2E3F] hover:bg-[var(--tint-blush)]/60 disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{deletingId === item.id ? 'Deleting...' : 'Delete'}</span>
                      </button>
                    ) : (
                      <span />
                    )}

                    <Link
                      to={
                        isInterview
                          ? item.isSampleData
                            ? '/interview/report'
                            : `/interview/report/${encodeURIComponent(item.reportId ?? item.id)}`
                          : '/assistant'
                      }
                      className="text-xs sm:text-sm font-semibold text-[var(--accent-ink)] underline underline-offset-4 hover:opacity-80"
                    >
                      {isInterview
                        ? item.isSampleData
                          ? 'Open Sample Feedback Report'
                          : 'View Evaluation Report'
                        : 'Continue in Talk with Mickey'}
                    </Link>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
