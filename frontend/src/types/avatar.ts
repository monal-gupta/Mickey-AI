export type AvatarActivityState = 'idle' | 'listening' | 'thinking' | 'speaking';

export type AvatarExpression =
  | 'neutral'
  | 'warm'
  | 'attentive'
  | 'encouraging'
  | 'thinking';

export type AvatarPersonaMode = 'companion' | 'interviewer';

export type AvatarRendererMode = 'editorial-portrait' | 'three-stage-preview';

export interface AvatarLipSyncFrame {
  /** Viseme identifier (e.g. 'sil', 'aa', 'ee', 'oh', 'mp') for speech TTS sync */
  viseme: string;
  /** Mouth openness in [0, 1] */
  openness: number;
  /** Frame timestamp in milliseconds */
  timestamp: number;
}

export interface AvatarMorphTargetInfo {
  index: number;
  name: string;
}

export interface AvatarDiagnostics {
  morphMeshCount: number;
  morphTargetCount: number;
  mouthValue: number;
  autoMouthIndex: number | null;
  autoBlinkIndex: number | null;
  morphTargets?: AvatarMorphTargetInfo[];
}

export interface AvatarIntegrationProps {
  state: AvatarActivityState;
  expression?: AvatarExpression;
  personaMode?: AvatarPersonaMode;
  rendererMode?: AvatarRendererMode;
  /** Normalized audio amplitude [0, 1] for voice-driven animation */
  audioLevel?: number;
  /** Optional explicit mouth openness [0, 1] hook for Day 3 speech synthesis */
  mouthOpenness?: number;
  /** Optional lip-sync cue for future TTS viseme stream */
  lipSyncFrame?: AvatarLipSyncFrame | null;
  /** Optional subtle gaze vector target for head/eye tracking */
  lookTarget?: { x: number; y: number } | null;
  enableIdleMotion?: boolean;
  subtitleText?: string;
  isMicMuted?: boolean;
  isSpeaking?: boolean;
  fullStage?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  mouthMorphIndex?: number | null;
  blinkMorphIndex?: number | null;
  testBlinkTrigger?: number;
  onDiagnostics?: (info: AvatarDiagnostics) => void;
}

export interface AvatarControllerHandle {
  /** WebGL blendshape / viseme updates */
  pushVisemeFrame: (frame: AvatarLipSyncFrame) => void;
  setExpression: (expression: AvatarExpression) => void;
}
