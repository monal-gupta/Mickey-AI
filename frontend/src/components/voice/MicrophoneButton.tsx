import { Mic, MicOff } from 'lucide-react';

interface MicrophoneButtonProps {
  isActive: boolean;
  onToggle: () => void;
  disabled?: boolean;
  label?: string;
  idleText?: string;
  activeText?: string;
}

export function MicrophoneButton({
  isActive,
  onToggle,
  disabled = false,
  label = 'Toggle microphone voice input',
  idleText = 'Speak',
  activeText = 'Listening...',
}: MicrophoneButtonProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-pressed={isActive}
      aria-label={label}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-all cursor-pointer disabled:opacity-50 ${
        isActive
          ? 'border-[#72A887] bg-[#DDEBE2] text-[#264733] shadow-xs ring-2 ring-[#9CC7AD]/60'
          : 'border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-surface-soft)]'
      }`}
    >
      {isActive ? (
        <>
          <Mic className="h-4 w-4 animate-pulse" aria-hidden="true" />
          <span>{activeText}</span>
        </>
      ) : (
        <>
          <MicOff className="h-4 w-4 text-[var(--ink-secondary)]" aria-hidden="true" />
          <span className="hidden sm:inline">{idleText}</span>
        </>
      )}
    </button>
  );
}
