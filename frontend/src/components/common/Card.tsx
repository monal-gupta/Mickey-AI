import type { ReactNode } from 'react';

type CardTone = 'white' | 'cream' | 'lavender' | 'blush' | 'sage';

interface CardProps {
  tone?: CardTone;
  className?: string;
  children: ReactNode;
}

const TONE_CLASSES: Record<CardTone, string> = {
  white: 'bg-[var(--bg-surface)] text-[var(--ink-primary)] border-[var(--border-subtle)]',
  cream: 'bg-[var(--bg-surface-soft)] text-[var(--ink-primary)] border-[var(--border-subtle)]',
  lavender: 'bg-[var(--tint-lavender)] text-[var(--ink-on-accent)] border-transparent',
  blush: 'bg-[var(--tint-blush)] text-[var(--ink-on-accent)] border-transparent',
  sage: 'bg-[var(--tint-sage)] text-[var(--ink-on-accent)] border-transparent',
};

export function Card({ tone = 'white', className = '', children }: CardProps) {
  return (
    <div
      className={`rounded-[1.75rem] border transition-shadow duration-200 shadow-[var(--shadow-card)] ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </div>
  );
}
