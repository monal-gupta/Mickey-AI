import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { LanguageSelector } from '../common/LanguageSelector';

interface NavItem {
  to: string;
  label: string;
  matchPrefix?: string;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home' },
  { to: '/assistant', label: 'Talk' },
  { to: '/interview/setup', label: 'Interview', matchPrefix: '/interview/setup' },
  { to: '/interview/report', label: 'Results' },
  { to: '/history', label: 'History' },
  { to: '/settings', label: 'Settings' },
];

export function Navbar() {
  const { activeLanguage, setActiveLanguage } = useAppContext();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to content
      </a>

      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand Logo (human-warm editorial mark, never a mouse) */}
        <Link
          to="/"
          className="group flex shrink-0 items-center gap-2.5 rounded-full py-1 pr-2 transition-opacity hover:opacity-90"
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[var(--tint-lavender)] text-[#40343A] shadow-xs ring-1 ring-[#D5C5EC] transition-transform duration-200 group-hover:-rotate-3"
          >
            <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none">
              <circle cx="16" cy="16" r="11" fill="#F7F2EC" />
              <path
                d="M10.5 21V11.5L16 17.5L21.5 11.5V21"
                stroke="#40343A"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="flex flex-col">
            <span className="font-display text-lg font-bold tracking-tight text-[var(--ink-primary)] leading-none">
              MICKEY AI
            </span>
            <span className="hidden sm:block text-[11px] font-medium text-[var(--ink-secondary)] mt-0.5">
              Your little corner of conversations
            </span>
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav aria-label="Primary" className="hidden lg:flex items-center">
          <ul className="flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-2xs">
            {NAV_ITEMS.map((item) => {
              const isInterviewRoom =
                item.to === '/interview/setup' && location.pathname === '/interview/room';
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) => {
                      const active = isActive || isInterviewRoom;
                      return `inline-flex min-h-[36px] items-center rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[var(--accent-fill)] text-[#40343A] font-semibold ring-1 ring-[var(--border-subtle)]'
                          : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-surface-soft)] hover:text-[var(--ink-primary)]'
                      }`;
                    }}
                  >
                    {item.label}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Language Selector + Mobile Trigger */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:block w-44 md:w-48">
            <LanguageSelector
              compact
              value={activeLanguage}
              onChange={setActiveLanguage}
              label="Active language"
            />
          </div>

          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-panel"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex lg:hidden min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-surface-soft)] cursor-pointer"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Menu</span>
          </button>
        </div>
      </div>

      {/* Responsive Mobile Menu Panel */}
      {mobileOpen && (
        <div
          id="mobile-nav-panel"
          className="lg:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-4 shadow-[var(--shadow-soft)]"
        >
          <nav aria-label="Mobile Primary">
            <ul className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const isInterviewRoom =
                  item.to === '/interview/setup' && location.pathname === '/interview/room';
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) => {
                        const active = isActive || isInterviewRoom;
                        return `flex min-h-[44px] items-center justify-center rounded-2xl px-3 py-2 text-sm font-medium transition-colors ${
                          active
                            ? 'bg-[var(--accent-fill)] text-[#40343A] font-semibold ring-1 ring-[var(--border-subtle)]'
                            : 'bg-[var(--bg-surface-soft)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface-subtle)]'
                        }`;
                      }}
                    >
                      {item.label}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] sm:hidden">
            <LanguageSelector
              value={activeLanguage}
              onChange={setActiveLanguage}
              label="Language"
            />
          </div>
        </div>
      )}
    </header>
  );
}
