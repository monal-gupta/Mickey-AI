import { useId } from 'react';
import { Globe } from 'lucide-react';
import type { LanguageCode, LanguageOption } from '../../types/language';
import { SUPPORTED_LANGUAGES } from '../../services/languages';

interface LanguageSelectorProps {
  value: LanguageCode;
  onChange: (code: LanguageCode) => void;
  options?: LanguageOption[];
  label?: string;
  compact?: boolean;
  showStatusHint?: boolean;
  className?: string;
}

export function LanguageSelector({
  value,
  onChange,
  options = SUPPORTED_LANGUAGES,
  label = 'Conversation language',
  compact = false,
  showStatusHint = false,
  className = '',
}: LanguageSelectorProps) {
  const selectId = useId();
  const hintId = `${selectId}-hint`;
  const selected = options.find((item) => item.code === value) ?? options[0];

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label
        htmlFor={selectId}
        className={compact ? 'visually-hidden' : 'text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]'}
      >
        {label}
      </label>
      <div className="relative inline-flex items-center">
        <Globe
          className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--ink-secondary)]"
          aria-hidden="true"
        />
        <select
          id={selectId}
          name="language"
          value={value}
          onChange={(e) => onChange(e.target.value as LanguageCode)}
          aria-describedby={showStatusHint ? hintId : undefined}
          className={`w-full appearance-none rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--ink-primary)] font-medium transition-colors hover:bg-[var(--bg-surface-soft)] cursor-pointer ${
            compact ? 'min-h-[38px] pl-9 pr-8 py-1.5 text-xs sm:text-sm' : 'min-h-[44px] pl-10 pr-9 py-2 text-sm'
          }`}
        >
          {options.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {lang.name === lang.nativeName
                ? lang.name
                : `${lang.name} (${lang.nativeName})`}
            </option>
          ))}
        </select>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3.5 text-xs text-[var(--ink-secondary)]"
        >
          ▾
        </span>
      </div>
      {showStatusHint && (
        <p id={hintId} className="text-xs text-[var(--ink-secondary)] leading-relaxed">
          Selected: <strong className="font-semibold text-[var(--ink-primary)]">{selected.name}</strong> — Used for Gemini responses, browser voice selection, and speech recognition.
        </p>
      )}
    </div>
  );
}
