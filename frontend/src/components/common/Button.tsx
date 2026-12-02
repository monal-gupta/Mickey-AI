import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--accent-brand-solid)] text-[var(--accent-brand-text)] hover:bg-[var(--accent-brand-solid-hover)] border border-transparent shadow-sm',
  secondary:
    'bg-[var(--bg-surface)] text-[var(--ink-primary)] border border-[var(--border-control)] hover:bg-[var(--bg-surface-soft)]',
  soft:
    'bg-[var(--accent-fill)] text-[var(--ink-on-accent)] border border-transparent hover:brightness-95',
  ghost:
    'bg-transparent text-[var(--ink-primary)] border border-transparent hover:bg-[var(--bg-surface-subtle)]',
  danger:
    'bg-[#F5DDE5] text-[#6E2C42] border border-[#D4A7B6] hover:bg-[#EDD0DA]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[38px] px-3.5 py-1.5 text-sm',
  md: 'min-h-[44px] px-5 py-2.5 text-sm sm:text-[15px]',
  lg: 'min-h-[50px] px-7 py-3 text-base',
};

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-200 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
