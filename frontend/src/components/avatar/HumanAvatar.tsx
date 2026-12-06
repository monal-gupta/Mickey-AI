import { forwardRef, lazy, Suspense, useImperativeHandle, useState } from 'react';
import type {
  AvatarControllerHandle,
  AvatarExpression,
  AvatarIntegrationProps,
  AvatarLipSyncFrame,
} from '../../types/avatar';
import { AvatarStatusPill, getExpressionHint } from './AvatarStatusPill';
import { HumanPortraitArtwork } from './HumanPortraitArtwork';

const AvatarThreeStage = lazy(() =>
  import('./AvatarThreeStage').then((m) => ({ default: m.AvatarThreeStage })),
);

const SIZE_CLASSES: Record<NonNullable<AvatarIntegrationProps['size']>, string> = {
  sm: 'h-60 w-60 sm:h-64 sm:w-64',
  md: 'h-[360px] w-full max-w-[480px] sm:h-[420px]',
  lg: 'h-[420px] w-full max-w-[540px] sm:h-[480px]',
};

/**
 * Dedicated Human Avatar Integration Component.
 *
 * Uses Mickey's 3D cartoon girl `.glb` avatar (`AvatarThreeStage`) by default,
 * with `HumanPortraitArtwork` preserved as a graceful WebGL / error fallback.
 */
export const HumanAvatar = forwardRef<AvatarControllerHandle, AvatarIntegrationProps>(
  function HumanAvatar(
    {
      state,
      expression = 'warm',
      personaMode = 'companion',
      rendererMode = 'three-stage-preview',
      audioLevel = 0,
      mouthOpenness,
      lipSyncFrame = null,
      lookTarget = null,
      enableIdleMotion = true,
      subtitleText,
      isMicMuted = false,
      isSpeaking,
      fullStage = false,
      size = 'lg',
      className = '',
      mouthMorphIndex,
      blinkMorphIndex,
      testBlinkTrigger,
      onDiagnostics,
    },
    ref,
  ) {
    const [overrideExpression, setOverrideExpression] = useState<AvatarExpression | null>(null);
    const [liveFrame, setLiveFrame] = useState<AvatarLipSyncFrame | null>(null);

    useImperativeHandle(
      ref,
      () => ({
        pushVisemeFrame: (frame) => setLiveFrame(frame),
        setExpression: (nextExpression) => setOverrideExpression(nextExpression),
      }),
      [],
    );

    const activeExpression = overrideExpression ?? expression;
    const activeFrame = liveFrame ?? lipSyncFrame;

    const ringBorder =
      state === 'listening'
        ? 'ring-[#A6CEB6] bg-[#DDEBE2]/40'
        : state === 'thinking'
          ? 'ring-[#C9B3E9] bg-[#E8DDF7]/45'
          : state === 'speaking'
            ? 'ring-[#E2B5C5] bg-[#F5DDE5]/45'
            : 'ring-[var(--border-subtle)] bg-[var(--bg-surface-soft)]';

    const portraitFallback = (
      <HumanPortraitArtwork
        state={state}
        expression={activeExpression}
        personaMode={personaMode}
        audioLevel={audioLevel}
        lipSyncFrame={
          activeFrame ??
          (typeof mouthOpenness === 'number'
            ? { viseme: 'aa', openness: mouthOpenness, timestamp: Date.now() }
            : null)
        }
        lookTarget={lookTarget}
        enableIdleMotion={enableIdleMotion}
      />
    );

    if (fullStage) {
      return (
        <div className={`relative h-full w-full ${className}`}>
          {rendererMode === 'three-stage-preview' ? (
            <Suspense fallback={portraitFallback}>
              <AvatarThreeStage
                state={state}
                isSpeaking={Boolean(isSpeaking ?? state === 'speaking')}
                expression={activeExpression}
                personaMode={personaMode}
                audioLevel={audioLevel}
                mouthOpenness={mouthOpenness}
                lipSyncFrame={activeFrame}
                lookTarget={lookTarget}
                enableIdleMotion={enableIdleMotion}
                showExpandToggle={false}
                mouthMorphIndex={mouthMorphIndex}
                blinkMorphIndex={blinkMorphIndex}
                testBlinkTrigger={testBlinkTrigger}
                onDiagnostics={onDiagnostics}
                fallback={portraitFallback}
              />
            </Suspense>
          ) : (
            <div className="flex h-full w-full items-center justify-center p-6">
              {portraitFallback}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className={`flex flex-col items-center gap-3 ${className}`}>
        <div
          className={`relative flex items-center justify-center rounded-[2.25rem] p-2.5 ring-4 transition-all duration-300 shadow-[var(--shadow-soft)] ${ringBorder} ${SIZE_CLASSES[size]}`}
        >
          <div className="h-full w-full overflow-hidden rounded-[1.85rem]">
            {rendererMode === 'three-stage-preview' ? (
              <Suspense fallback={portraitFallback}>
                <AvatarThreeStage
                  state={state}
                  isSpeaking={Boolean(isSpeaking ?? state === 'speaking')}
                  expression={activeExpression}
                  personaMode={personaMode}
                  audioLevel={audioLevel}
                  mouthOpenness={mouthOpenness}
                  lipSyncFrame={activeFrame}
                  lookTarget={lookTarget}
                  enableIdleMotion={enableIdleMotion}
                  mouthMorphIndex={mouthMorphIndex}
                  blinkMorphIndex={blinkMorphIndex}
                  testBlinkTrigger={testBlinkTrigger}
                  onDiagnostics={onDiagnostics}
                  fallback={portraitFallback}
                />
              </Suspense>
            ) : (
              portraitFallback
            )}
          </div>

          <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap">
            <AvatarStatusPill state={state} personaMode={personaMode} isMicMuted={isMicMuted} />
          </div>
        </div>

        <div className="mt-2 text-center">
          <p className="text-xs font-medium text-[var(--ink-secondary)]">
            {personaMode === 'interviewer' ? 'Mickey • Mock Interviewer' : 'Mickey • Virtual Companion'} &middot;{' '}
            <span>{getExpressionHint(activeExpression)}</span>
          </p>
        </div>

        {subtitleText && (
          <div
            aria-live="polite"
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-center text-sm text-[var(--ink-primary)] shadow-2xs"
          >
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)] mb-0.5">
              Live Subtitles
            </span>
            <p className="leading-relaxed">{subtitleText}</p>
          </div>
        )}
      </div>
    );
  },
);
