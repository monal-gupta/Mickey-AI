import type {
  AvatarActivityState,
  AvatarExpression,
  AvatarLipSyncFrame,
  AvatarPersonaMode,
} from '../../types/avatar';

interface HumanPortraitArtworkProps {
  state: AvatarActivityState;
  expression: AvatarExpression;
  personaMode: AvatarPersonaMode;
  audioLevel: number;
  lipSyncFrame?: AvatarLipSyncFrame | null;
  lookTarget?: { x: number; y: number } | null;
  enableIdleMotion: boolean;
}

/**
 * Original editorial human portrait placeholder for Phase 1.
 * Intentionally crafted with natural human proportions and warm lighting —
 * never a cartoon animal, mascot, emoji, or robotic wireframe.
 */
export function HumanPortraitArtwork({
  state,
  expression,
  personaMode,
  audioLevel,
  lipSyncFrame,
  lookTarget,
  enableIdleMotion,
}: HumanPortraitArtworkProps) {
  const effectiveOpenness =
    lipSyncFrame?.openness ?? (state === 'speaking' ? Math.max(0.22, audioLevel) : 0);

  const mouthHeight = Math.min(8.5, Math.max(0, effectiveOpenness * 9));
  const gazeX = lookTarget ? Math.max(-2.2, Math.min(2.2, lookTarget.x * 2)) : state === 'thinking' ? 1.5 : 0;
  const gazeY = lookTarget ? Math.max(-1.5, Math.min(1.5, lookTarget.y * 1.5)) : state === 'thinking' ? -0.8 : 0;

  const browLift =
    expression === 'encouraging' || expression === 'warm'
      ? -1.2
      : expression === 'thinking'
        ? -0.6
        : 0;

  const motionClass = !enableIdleMotion
    ? ''
    : state === 'listening'
      ? 'avatar-motion-listening'
      : state === 'thinking'
        ? 'avatar-motion-thinking'
        : 'avatar-motion-idle';

  const outfitPrimary = personaMode === 'interviewer' ? '#584B66' : '#859F8E';
  const outfitAccent = personaMode === 'interviewer' ? '#E8DDF7' : '#DDEBE2';
  const backdropGlow =
    state === 'listening'
      ? '#DDEBE2'
      : state === 'thinking'
        ? '#E8DDF7'
        : state === 'speaking'
          ? '#F5DDE5'
          : '#F7F2EC';

  return (
    <svg
      viewBox="0 0 280 280"
      role="img"
      aria-label={`Mickey, virtual human ${personaMode === 'interviewer' ? 'interviewer' : 'assistant'} portrait (${state})`}
      className="h-full w-full select-none"
    >
      <defs>
        <radialGradient id="mickeyStudioGlow" cx="50%" cy="42%" r="58%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="62%" stopColor={backdropGlow} stopOpacity="0.72" />
          <stop offset="100%" stopColor="#EFE6DC" stopOpacity="0.9" />
        </radialGradient>
        <linearGradient id="mickeySkinTone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F5D3BE" />
          <stop offset="100%" stopColor="#E6B89D" />
        </linearGradient>
        <linearGradient id="mickeyHairTone" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4A3531" />
          <stop offset="100%" stopColor="#2F2120" />
        </linearGradient>
      </defs>

      {/* Soft Pastel Studio Backdrop */}
      <rect width="280" height="280" rx="34" fill="url(#mickeyStudioGlow)" />
      <circle cx="56" cy="54" r="34" fill="#E8DDF7" opacity="0.45" />
      <circle cx="232" cy="70" r="26" fill="#F5DDE5" opacity="0.48" />
      <circle cx="222" cy="220" r="38" fill="#DDEBE2" opacity="0.42" />

      {/* Subtle botanical arch framing */}
      <path
        d="M42 250C42 152 84 96 140 96C196 96 238 152 238 250"
        stroke="#DDD1C5"
        strokeWidth="1.5"
        strokeDasharray="4 6"
        fill="none"
      />

      {/* Torso & Shoulders */}
      <g className={motionClass} style={{ transformOrigin: '140px 230px' }}>
        {/* Cozy Knit Sweater or Smart Blazer */}
        <path
          d="M54 280C58 228 88 202 140 202C192 202 222 228 226 280H54Z"
          fill={outfitPrimary}
        />
        {/* Inner shirt / collar */}
        <path
          d="M114 203C121 217 131 224 140 224C149 224 159 217 166 203L156 196H124L114 203Z"
          fill={outfitAccent}
        />
        {personaMode === 'interviewer' && (
          <path
            d="M114 203L126 244L140 226L154 244L166 203"
            fill="none"
            stroke="#463850"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        )}

        {/* Neck & Soft Chin Shadow */}
        <path d="M124 176H156V208C156 216 149 221 140 221C131 221 124 216 124 208V176Z" fill="#DFAD90" />
        <ellipse cx="140" cy="186" rx="18" ry="8" fill="#C99276" opacity="0.45" />

        {/* Head & Natural Jawline */}
        <g>
          {/* Back Hair Volume */}
          <path
            d="M89 124C88 80 112 58 140 58C168 58 192 80 191 124C191 140 186 154 180 164H100C94 154 89 140 89 124Z"
            fill="url(#mickeyHairTone)"
          />

          {/* Ears */}
          <ellipse cx="95" cy="134" rx="7" ry="12" fill="#E4B397" />
          <ellipse cx="185" cy="134" rx="7" ry="12" fill="#E4B397" />

          {/* Human Face Contour */}
          <path
            d="M97 118C97 86 115 72 140 72C165 72 183 86 183 118C183 149 167 183 140 185C113 183 97 149 97 118Z"
            fill="url(#mickeySkinTone)"
          />

          {/* Gentle warm cheek blush */}
          <ellipse cx="114" cy="143" rx="9" ry="5" fill="#E89A94" opacity="0.28" />
          <ellipse cx="166" cy="143" rx="9" ry="5" fill="#E89A94" opacity="0.28" />

          {/* Natural Eyebrows */}
          <path
            d={`M110 ${114 + browLift}Q120 ${110 + browLift} 130 ${113 + browLift}`}
            stroke="#3C2926"
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={`M150 ${113 + browLift}Q160 ${110 + browLift} 170 ${114 + browLift}`}
            stroke="#3C2926"
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
          />

          {/* Expressive Human Eyes with natural blinking */}
          <g className="avatar-eye-blink">
            <ellipse cx="121" cy="126" rx="8" ry="5.5" fill="#FFFFFF" />
            <circle cx={121 + gazeX} cy={126 + gazeY} r="4.1" fill="#46322E" />
            <circle cx={122.4 + gazeX} cy={124.7 + gazeY} r="1.3" fill="#FFFFFF" />
            <path
              d="M112.5 124.5C116 120.5 125.5 120.5 129 124.5"
              stroke="#3B2825"
              strokeWidth="1.9"
              strokeLinecap="round"
              fill="none"
            />

            <ellipse cx="159" cy="126" rx="8" ry="5.5" fill="#FFFFFF" />
            <circle cx={159 + gazeX} cy={126 + gazeY} r="4.1" fill="#46322E" />
            <circle cx={160.4 + gazeX} cy={124.7 + gazeY} r="1.3" fill="#FFFFFF" />
            <path
              d="M151 124.5C154.5 120.5 164 120.5 167.5 124.5"
              stroke="#3B2825"
              strokeWidth="1.9"
              strokeLinecap="round"
              fill="none"
            />
          </g>

          {/* Soft Natural Nose */}
          <path
            d="M140 124C140 132 138.5 139 136.5 143C138.5 144.8 142.5 144.8 144.5 143"
            stroke="#C78F72"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />

          {/* Expressive Mouth (lip-sync openness reactive when speaking) */}
          {mouthHeight > 1.2 ? (
            <g>
              <ellipse
                cx="140"
                cy="161"
                rx="11"
                ry={Math.max(2.5, mouthHeight * 0.62)}
                fill="#7D3E3E"
              />
              <path
                d="M132 158.5C136.5 157.5 143.5 157.5 148 158.5"
                stroke="#FFF7F4"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M128 159.5C134 156 146 156 152 159.5"
                stroke="#B86B66"
                strokeWidth="1.5"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          ) : (
            <g>
              <path
                d={
                  expression === 'thinking'
                    ? 'M131 160.5C136 161.2 144 160.5 149 159.5'
                    : expression === 'neutral'
                      ? 'M129 160C135 162 145 162 151 160'
                      : 'M127 158.5C134 165 146 165 153 158.5'
                }
                stroke="#A55C57"
                strokeWidth="2.3"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M134 166.5C138 167.8 142 167.8 146 166.5"
                stroke="#D49C84"
                strokeWidth="1.4"
                strokeLinecap="round"
                fill="none"
              />
            </g>
          )}

          {/* Front Layered Human Hair */}
          <path
            d="M95 117C96 86 116 64 142 64C167 64 186 84 185 116C180 100 170 89 154 86C141 95 124 98 106 94C100 101 97 109 95 117Z"
            fill="url(#mickeyHairTone)"
          />
          <path
            d="M112 80C128 73 149 74 165 84"
            stroke="#6C4E47"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.55"
            fill="none"
          />
        </g>
      </g>
    </svg>
  );
}
