import { Info } from 'lucide-react';

interface DemoNoticeProps {
  title?: string;
  message: string;
  tone?: 'cream' | 'lavender' | 'sage';
  className?: string;
}

export function DemoNotice({
  title = 'Phase 1 UI Demonstration',
  message,
  tone = 'cream',
  className = '',
}: DemoNoticeProps) {
  const toneClass =
    tone === 'lavender'
      ? 'bg-[var(--tint-lavender)]/65 border-[#D3C2EB] text-[#40343A]'
      : tone === 'sage'
        ? 'bg-[var(--tint-sage)]/70 border-[#BED8C8] text-[#40343A]'
        : 'bg-[var(--bg-surface-soft)] border-[var(--border-subtle)] text-[var(--ink-primary)]';

  return (
    <aside
      aria-label={title}
      className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${toneClass} ${className}`}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="space-y-0.5">
        <p className="font-semibold leading-snug">{title}</p>
        <p className="text-xs sm:text-sm opacity-90 leading-relaxed">{message}</p>
      </div>
    </aside>
  );
}
