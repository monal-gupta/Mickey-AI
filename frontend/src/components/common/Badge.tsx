import type { ReactNode } from 'react';

type BadgeTone = 'neutral' | 'lavender' | 'blush' | 'sage' | 'cream';

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

const TONE_MAP: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--bg-surface-subtle)] text-[var(--ink-primary)] border-[var(--border-subtle)]',
  lavender: 'bg-[var(--tint-lavender)] text-[#40343A] border-[#D3C2EB]',
  blush: 'bg-[var(--tint-blush)] text-[#40343A] border-[#E5C1CE]',
  sage: 'bg-[var(--tint-sage)] text-[#40343A] border-[#BED8C8]',
  cream: 'bg-[var(--bg-surface-soft)] text-[var(--ink-secondary)] border-[var(--border-subtle)]',
};

export function Badge({ tone = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide ${TONE_MAP[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
