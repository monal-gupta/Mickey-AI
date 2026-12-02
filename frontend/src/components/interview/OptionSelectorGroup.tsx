import { useId } from 'react';

export interface OptionChoice<T extends string | number> {
  value: T;
  label: string;
  description?: string;
}

interface OptionSelectorGroupProps<T extends string | number> {
  legend: string;
  name: string;
  options: OptionChoice<T>[];
  value: T;
  onChange: (value: T) => void;
  columnsClassName?: string;
}

export function OptionSelectorGroup<T extends string | number>({
  legend,
  name,
  options,
  value,
  onChange,
  columnsClassName = 'grid-cols-1 sm:grid-cols-2',
}: OptionSelectorGroupProps<T>) {
  const groupId = useId();

  return (
    <fieldset className="space-y-2.5">
      <legend className="text-sm font-semibold text-[var(--ink-primary)]">
        {legend}
      </legend>
      <div className={`grid gap-2.5 ${columnsClassName}`}>
        {options.map((opt) => {
          const inputId = `${groupId}-${String(opt.value)}`;
          const checked = opt.value === value;
          return (
            <label
              key={String(opt.value)}
              htmlFor={inputId}
              className={`group relative flex min-h-[48px] cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 transition-all ${
                checked
                  ? 'border-[#6E578C] bg-[var(--tint-lavender)]/70 text-[#40343A] shadow-2xs ring-1 ring-[#6E578C]/40'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] text-[var(--ink-primary)] hover:border-[var(--border-control)] hover:bg-[var(--bg-surface)]'
              }`}
            >
              <input
                id={inputId}
                type="radio"
                name={name}
                value={String(opt.value)}
                checked={checked}
                onChange={() => onChange(opt.value)}
                className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent-brand-solid)]"
              />
              <span className="flex flex-col">
                <span className="text-sm font-semibold leading-snug">{opt.label}</span>
                {opt.description && (
                  <span className="mt-0.5 text-xs text-[var(--ink-secondary)] leading-relaxed">
                    {opt.description}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
