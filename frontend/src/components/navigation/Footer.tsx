import { Link } from 'react-router-dom';
import { useAppContext } from '../../context/AppContext';

export function Footer() {
  const { backendStatus } = useAppContext();

  return (
    <footer className="mt-auto border-t border-[var(--border-subtle)] bg-[var(--bg-surface-soft)]">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div>
          <p className="font-display text-sm font-semibold text-[var(--ink-primary)]">
            MICKEY AI — &ldquo;Your little corner of conversations.&rdquo;
          </p>
          <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
            {backendStatus.aiConnected
              ? 'Live Gemini Multilingual Chat • Browser Voice Input/Output & 3D Avatar Active'
              : 'UI & Browser Voice Ready • Start FastAPI backend for live Gemini chat.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ink-secondary)]">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1"
            title="FastAPI & Gemini backend status"
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                backendStatus.aiConnected
                  ? 'bg-[#4E8565]'
                  : backendStatus.reachable
                    ? 'bg-[#7A6B9B]'
                    : 'bg-[#B08D79]'
              }`}
            />
            {backendStatus.aiConnected
              ? 'Gemini AI Connected'
              : backendStatus.reachable
                ? 'FastAPI Connected'
                : 'Backend Offline'}
          </span>
          <Link to="/settings" className="font-medium underline underline-offset-4 hover:text-[var(--ink-primary)]">
            Preferences
          </Link>
        </div>
      </div>
    </footer>
  );
}
