import type { AvatarActivityState, AvatarExpression, AvatarPersonaMode } from '../../types/avatar';

interface AvatarStatusPillProps {
  state: AvatarActivityState;
  personaMode?: AvatarPersonaMode;
  isMicMuted?: boolean;
  className?: string;
}

const STATE_CONFIG: Record<
  AvatarActivityState,
  { label: string; interviewerLabel: string; bg: string; dot: string }
> = {
  idle: {
    label: 'Ready',
    interviewerLabel: 'Ready',
    bg: 'bg-[var(--bg-surface)]/95 text-[#40343A] border-[#D9CFC4]',
    dot: 'bg-[#7A6B72]',
  },
  listening: {
    label: 'Listening...',
    interviewerLabel: 'Listening to your answer',
    bg: 'bg-[#DDEBE2] text-[#2B4D38] border-[#B2CEBC]',
    dot: 'bg-[#366B4B] animate-pulse',
  },
  thinking: {
    label: 'Thinking...',
    interviewerLabel: 'Reviewing response',
    bg: 'bg-[#E8DDF7] text-[#45325E] border-[#CBB8E6]',
    dot: 'bg-[#63488C] animate-pulse',
  },
  speaking: {
    label: 'Speaking...',
    interviewerLabel: 'Speaking',
    bg: 'bg-[#F5DDE5] text-[#6B2F44] border-[#E0B8C7]',
    dot: 'bg-[#8F3F5B]',
  },
};

export function AvatarStatusPill({
  state,
  personaMode = 'companion',
  isMicMuted = false,
  className = '',
}: AvatarStatusPillProps) {
  const cfg = STATE_CONFIG[state];
  const text =
    state === 'idle' && isMicMuted
      ? 'Mic Muted'
      : personaMode === 'interviewer'
        ? cfg.interviewerLabel
        : cfg.label;

  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold shadow-2xs ${cfg.bg} ${className}`}
    >
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${cfg.dot}`} />
      <span>{text}</span>
      {state === 'speaking' && (
        <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
          <span className="voice-wave-bar w-0.5 h-2 rounded-full bg-current" style={{ animationDelay: '0ms' }} />
          <span className="voice-wave-bar w-0.5 h-3 rounded-full bg-current" style={{ animationDelay: '160ms' }} />
          <span className="voice-wave-bar w-0.5 h-2 rounded-full bg-current" style={{ animationDelay: '320ms' }} />
        </span>
      )}
    </span>
  );
}

export function getExpressionHint(expression: AvatarExpression): string {
  switch (expression) {
    case 'attentive':
      return 'Focused & attentive';
    case 'thinking':
      return 'Reflecting thoughtfully';
    case 'encouraging':
      return 'Warm & encouraging';
    case 'neutral':
      return 'Calm & composed';
    case 'warm':
    default:
      return 'Warm & friendly';
  }
}
