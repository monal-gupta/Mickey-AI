import { useId } from 'react';

interface AccessibleSwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function AccessibleSwitch({
  label,
  description,
  checked,
  onChange,
}: AccessibleSwitchProps) {
  const inputId = useId();
  const descId = `${inputId}-desc`;

  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-4 py-3.5">
      <div className="space-y-0.5">
        <label
          htmlFor={inputId}
          className="block cursor-pointer text-sm font-semibold text-[var(--ink-primary)]"
        >
          {label}
        </label>
        {description && (
          <p id={descId} className="text-xs text-[var(--ink-secondary)] leading-relaxed">
            {description}
          </p>
        )}
      </div>

      <label
        htmlFor={inputId}
        className="relative inline-flex shrink-0 cursor-pointer items-center pt-0.5"
      >
        <input
          id={inputId}
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-describedby={description ? descId : undefined}
          className="peer visually-hidden"
        />
        <span
          aria-hidden="true"
          className={`flex h-7 w-12 items-center rounded-full border p-1 transition-colors peer-focus-visible:outline-3 peer-focus-visible:outline-[var(--focus-ring)] peer-focus-visible:outline-offset-2 ${
            checked
              ? 'justify-end border-[#4D3B66] bg-[var(--accent-brand-solid)]'
              : 'justify-start border-[var(--border-control)] bg-[var(--bg-surface)]'
          }`}
        >
          <span
            className={`h-5 w-5 rounded-full shadow-xs transition-transform ${
              checked ? 'bg-[var(--accent-brand-text)]' : 'bg-[var(--ink-secondary)]'
            }`}
          />
        </span>
      </label>
    </div>
  );
}
