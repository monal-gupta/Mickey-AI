import { Pause, Play, Square, Volume2, VolumeX } from 'lucide-react';
import type { AudioPlaybackState } from '../../types/chat';

interface AudioPlaybackControlsProps {
  playback: AudioPlaybackState;
  onPlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onToggleMute: () => void;
  onRateChange: (rate: number) => void;
}

const RATES = [0.85, 1, 1.15, 1.3];

export function AudioPlaybackControls({
  playback,
  onPlay,
  onPause,
  onResume,
  onStop,
  onToggleMute,
  onRateChange,
}: AudioPlaybackControlsProps) {
  const isSpeaking = playback.status === 'speaking';
  const isPaused = playback.status === 'paused';

  return (
    <div className="space-y-2">
      <div
        role="group"
        aria-label="Voice playback controls"
        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] px-3.5 py-2"
      >
        <div className="flex flex-wrap items-center gap-2">
          {isSpeaking ? (
            <button
              type="button"
              onClick={onPause}
              disabled={!playback.isSupported}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--border-control)] bg-[var(--tint-blush)]/75 px-3.5 py-1 text-xs font-semibold text-[#40343A] hover:bg-[var(--tint-blush)] disabled:opacity-50 cursor-pointer"
            >
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pause</span>
            </button>
          ) : isPaused ? (
            <button
              type="button"
              onClick={onResume}
              disabled={!playback.isSupported}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--border-control)] bg-[var(--tint-lavender)]/80 px-3.5 py-1 text-xs font-semibold text-[#40343A] hover:bg-[var(--tint-lavender)] disabled:opacity-50 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Resume</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onPlay}
              disabled={!playback.isSupported}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--border-control)] bg-[var(--bg-surface)] px-3.5 py-1 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--tint-lavender)]/50 disabled:opacity-50 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Play Reply</span>
            </button>
          )}

          {(isSpeaking || isPaused) && (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--tint-blush)]/60 cursor-pointer"
            >
              <Square className="h-3 w-3" aria-hidden="true" />
              <span>Stop</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-pressed={playback.isMuted}
            aria-label={playback.isMuted ? 'Unmute auto-speak voice' : 'Mute auto-speak voice'}
            title={playback.isMuted ? 'Auto-speak muted' : 'Auto-speak enabled'}
            className={`inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
              playback.isMuted
                ? 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
                : 'border-[#B2CEBC] bg-[#DDEBE2]/65 text-[#2B4D38]'
            }`}
          >
            {playback.isMuted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-1">
          <span className="text-[11px] font-medium text-[var(--ink-secondary)] mr-1">Speed:</span>
          {RATES.map((rate) => {
            const active = Math.abs(playback.playbackRate - rate) < 0.03;
            return (
              <button
                key={rate}
                type="button"
                onClick={() => onRateChange(rate)}
                aria-pressed={active}
                className={`min-h-[30px] rounded-full px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-fill)] text-[#40343A] ring-1 ring-[var(--border-subtle)]'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-surface)]'
                }`}
              >
                {rate}x
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[var(--ink-secondary)]">
        <span>
          {playback.activeVoiceLabel
            ? `Voice: ${playback.activeVoiceLabel}`
            : playback.isSupported
              ? 'Loading device voices...'
              : 'Browser voice unavailable'}
        </span>
        {playback.availabilityNotice && (
          <span className="text-[11px] text-[var(--ink-secondary)]">
            {playback.availabilityNotice}
          </span>
        )}
      </div>
    </div>
  );
}
