import type { ReactNode } from 'react';
import { Card } from '../common/Card';

interface SettingsSectionCardProps {
  title: string;
  subtitle: string;
  icon: ReactNode;
  accent?: 'lavender' | 'blush' | 'sage' | 'cream';
  children: ReactNode;
}

export function SettingsSectionCard({
  title,
  subtitle,
  icon,
  accent = 'lavender',
  children,
}: SettingsSectionCardProps) {
  const pillBg =
    accent === 'blush'
      ? 'bg-[var(--tint-blush)]'
      : accent === 'sage'
        ? 'bg-[var(--tint-sage)]'
        : accent === 'cream'
          ? 'bg-[var(--bg-surface-subtle)]'
          : 'bg-[var(--tint-lavender)]';

  return (
    <Card tone="white" className="p-5 sm:p-7">
      <div className="mb-5 flex items-start gap-3.5">
        <span
          aria-hidden="true"
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[#40343A] ${pillBg}`}
        >
          {icon}
        </span>
        <div>
          <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
            {title}
          </h2>
          <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">{subtitle}</p>
        </div>
      </div>

      <div className="space-y-3.5">{children}</div>
    </Card>
  );
}
