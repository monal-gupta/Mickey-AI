import {
  Component,
  Suspense,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  Lightformer,
  OrbitControls,
  useGLTF,
} from '@react-three/drei';
import { Maximize2, Minimize2 } from 'lucide-react';
import * as THREE from 'three';
import { clone as cloneSkinnedScene } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type {
  AvatarActivityState,
  AvatarDiagnostics,
  AvatarExpression,
  AvatarLipSyncFrame,
  AvatarMorphTargetInfo,
  AvatarPersonaMode,
} from '../../types/avatar';

const MODEL_PATH = '/models/mickey.glb';
const MOUTH_INDEX_STORAGE_KEY = 'mickey-ai-morph-mouth-index-v1';
const BLINK_INDEX_STORAGE_KEY = 'mickey-ai-morph-blink-index-v1';
let hasLoggedModelDiscovery = false;

function readStoredMorphIndex(storageKey: string): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === null) return null;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  } catch {
    return null;
  }
}

interface AvatarThreeStageProps {
  state: AvatarActivityState;
  isSpeaking?: boolean;
  expression?: AvatarExpression;
  personaMode?: AvatarPersonaMode;
  audioLevel: number;
  mouthOpenness?: number;
  lipSyncFrame?: AvatarLipSyncFrame | null;
  lookTarget?: { x: number; y: number } | null;
  enableIdleMotion: boolean;
  showExpandToggle?: boolean;
  mouthMorphIndex?: number | null;
  blinkMorphIndex?: number | null;
  testBlinkTrigger?: number;
  onDiagnostics?: (info: AvatarDiagnostics) => void;
  fallback: ReactNode;
}

class WebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

/**
 * Remaps the CC0 Vivi top texture's sage-green and peach accents into Mickey's soft
 * lavender (#E8DDF7 / #C9B6E8) & blush palette while keeping painted fabric folds crisp.
 */
function recolorOutfitTextureToLavender(
  sourceTexture: THREE.Texture,
  personaMode: AvatarPersonaMode,
): THREE.CanvasTexture | null {
  const image = sourceTexture.image as
    | HTMLImageElement
    | HTMLCanvasElement
    | ImageBitmap
    | undefined;
  if (!image || typeof document === 'undefined') return null;

  const width = 'naturalWidth' in image ? image.naturalWidth : image.width;
  const height = 'naturalHeight' in image ? image.naturalHeight : image.height;
  if (!width || !height) return null;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(image, 0, 0, width, height);
  const imgData = ctx.getImageData(0, 0, width, height);
  const pixels = imgData.data;

  // Companion wears soft pastel lavender (#C9B6E8); Interviewer wears richer muted plum-lavender
  const targetR = personaMode === 'interviewer' ? 148 : 200;
  const targetG = personaMode === 'interviewer' ? 130 : 180;
  const targetB = personaMode === 'interviewer' ? 186 : 236;

  for (let i = 0; i < pixels.length; i += 4) {
    const a = pixels[i + 3];
    if (a < 8) continue;

    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];

    if (g > r + 14 && g > b + 12) {
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const shade = 0.58 + lum * 0.55;
      pixels[i] = Math.min(255, Math.round(targetR * shade));
      pixels[i + 1] = Math.min(255, Math.round(targetG * shade));
      pixels[i + 2] = Math.min(255, Math.round(targetB * shade));
    } else if (r > 185 && g > 135 && g < r - 18 && b < g - 10) {
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      pixels[i] = Math.min(255, Math.round(238 * (0.74 + lum * 0.28)));
      pixels[i + 1] = Math.min(255, Math.round(218 * (0.74 + lum * 0.28)));
      pixels[i + 2] = Math.min(255, Math.round(244 * (0.74 + lum * 0.28)));
    }
  }

  ctx.putImageData(imgData, 0, 0);
  const nextTexture = new THREE.CanvasTexture(canvas);
  nextTexture.flipY = sourceTexture.flipY;
  nextTexture.colorSpace = THREE.SRGBColorSpace;
  nextTexture.needsUpdate = true;
  return nextTexture;
}

interface MorphBinding {
  mesh: THREE.Mesh;
  mouthA: number[];
  mouthI: number[];
  mouthU: number[];
  mouthE: number[];
  mouthO: number[];
  mouthOpen: number[];
  blink: number[];
  smileJoy: number[];
  browFun: number[];
  browSurprised: number[];
}

interface RigRefs {
  spine: THREE.Object3D | null;
  upperChest: THREE.Object3D | null;
  neck: THREE.Object3D | null;
  head: THREE.Object3D | null;
  jaw: THREE.Object3D | null;
  leftEye: THREE.Object3D | null;
  rightEye: THREE.Object3D | null;
  leftUpperArm: THREE.Object3D | null;
  rightUpperArm: THREE.Object3D | null;
  leftLowerArm: THREE.Object3D | null;
  rightLowerArm: THREE.Object3D | null;
  morphMeshes: THREE.Mesh[];
  morphBindings: MorphBinding[];
  morphTargets: AvatarMorphTargetInfo[];
  morphTargetCount: number;
  autoMouthIndex: number | null;
  autoBlinkIndex: number | null;
  autoBlinkPair: number[];
  hasMouthMorphs: boolean;
}

interface MorphGeoStats {
  index: number;
  movedCount: number;
  weightSum: number;
  sumY: number;
  sumY2: number;
  sumX: number;
  sumAbsX: number;
  sumDy: number;
  minDy: number;
  maxDisp: number;
}

function analyzeNumericMorphTargets(morphMeshes: THREE.Mesh[]): {
  morphTargetCount: number;
  autoMouthIndex: number | null;
  autoBlinkIndex: number | null;
  autoBlinkPair: number[];
} {
  let maxMorphCount = 0;
  for (const mesh of morphMeshes) {
    const posLen = mesh.geometry?.morphAttributes?.position?.length ?? 0;
    const infLen = mesh.morphTargetInfluences?.length ?? 0;
    maxMorphCount = Math.max(maxMorphCount, posLen, infLen);
  }

  if (maxMorphCount === 0) {
    return {
      morphTargetCount: 0,
      autoMouthIndex: null,
      autoBlinkIndex: null,
      autoBlinkPair: [],
    };
  }

  const stats: MorphGeoStats[] = Array.from({ length: maxMorphCount }, (_, index) => ({
    index,
    movedCount: 0,
    weightSum: 0,
    sumY: 0,
    sumY2: 0,
    sumX: 0,
    sumAbsX: 0,
    sumDy: 0,
    minDy: 0,
    maxDisp: 0,
  }));

  let movedMinY = Infinity;
  let movedMaxY = -Infinity;
  let movedMaxAbsX = 0;

  for (const mesh of morphMeshes) {
    const geom = mesh.geometry;
    const posAttr = geom?.attributes?.position;
    const morphPositions = geom?.morphAttributes?.position;
    if (!posAttr || !morphPositions || morphPositions.length === 0) continue;

    let meshMinY = Infinity;
    let meshMaxY = -Infinity;
    for (let v = 0; v < posAttr.count; v += 1) {
      const by = posAttr.getY(v);
      if (by < meshMinY) meshMinY = by;
      if (by > meshMaxY) meshMaxY = by;
    }
    const meshHeight = Math.max(1e-4, meshMaxY - meshMinY);
    const noiseThreshold = Math.max(1e-6, meshHeight * 0.0004);
    const isRelative = Boolean(geom.morphTargetsRelative);

    for (let idx = 0; idx < morphPositions.length; idx += 1) {
      const morphAttr = morphPositions[idx];
      if (!morphAttr) continue;
      const count = Math.min(posAttr.count, morphAttr.count);
      const target = stats[idx];

      for (let v = 0; v < count; v += 1) {
        const bx = posAttr.getX(v);
        const by = posAttr.getY(v);
        const bz = posAttr.getZ(v);

        const dx = isRelative ? morphAttr.getX(v) : morphAttr.getX(v) - bx;
        const dy = isRelative ? morphAttr.getY(v) : morphAttr.getY(v) - by;
        const dz = isRelative ? morphAttr.getZ(v) : morphAttr.getZ(v) - bz;
        const disp = Math.hypot(dx, dy, dz);

        if (disp <= noiseThreshold) continue;

        if (by < movedMinY) movedMinY = by;
        if (by > movedMaxY) movedMaxY = by;
        const absX = Math.abs(bx);
        if (absX > movedMaxAbsX) movedMaxAbsX = absX;

        target.movedCount += 1;
        target.weightSum += disp;
        target.sumY += by * disp;
        target.sumY2 += by * by * disp;
        target.sumX += bx * disp;
        target.sumAbsX += absX * disp;
        target.sumDy += dy * disp;
        if (dy < target.minDy) target.minDy = dy;
        if (disp > target.maxDisp) target.maxDisp = disp;
      }
    }
  }

  if (!Number.isFinite(movedMinY) || !Number.isFinite(movedMaxY)) {
    return {
      morphTargetCount: maxMorphCount,
      autoMouthIndex: 0,
      autoBlinkIndex: maxMorphCount > 1 ? 1 : 0,
      autoBlinkPair: maxMorphCount > 1 ? [1] : [0],
    };
  }

  const faceSpanY = Math.max(1e-5, movedMaxY - movedMinY);
  const faceSpanX = Math.max(1e-5, movedMaxAbsX);

  interface AnalyzedTarget {
    index: number;
    movedCount: number;
    yNorm: number;
    yStdNorm: number;
    xAbsNorm: number;
    xSignedNorm: number;
    xSymmetry: number;
    avgDyNorm: number;
    minDyNorm: number;
    maxDispNorm: number;
  }

  const analyzed: AnalyzedTarget[] = [];
  for (const s of stats) {
    if (s.weightSum <= 0 || s.movedCount < 4) continue;
    const avgY = s.sumY / s.weightSum;
    const yVar = Math.max(0, s.sumY2 / s.weightSum - avgY * avgY);
    const avgX = s.sumX / s.weightSum;
    const avgAbsX = s.sumAbsX / s.weightSum;
    const avgDy = s.sumDy / s.weightSum;

    analyzed.push({
      index: s.index,
      movedCount: s.movedCount,
      yNorm: (avgY - movedMinY) / faceSpanY,
      yStdNorm: Math.sqrt(yVar) / faceSpanY,
      xAbsNorm: avgAbsX / faceSpanX,
      xSignedNorm: avgX / faceSpanX,
      xSymmetry: 1 - Math.min(1, Math.abs(avgX) / Math.max(1e-6, avgAbsX)),
      avgDyNorm: avgDy / faceSpanY,
      minDyNorm: s.minDy / faceSpanY,
      maxDispNorm: s.maxDisp / faceSpanY,
    });
  }

  if (analyzed.length === 0) {
    return {
      morphTargetCount: maxMorphCount,
      autoMouthIndex: 0,
      autoBlinkIndex: maxMorphCount > 1 ? 1 : 0,
      autoBlinkPair: maxMorphCount > 1 ? [1] : [0],
    };
  }

  // 1. Auto-select Mouth Open: lower face (low Y), centered near X=0, moving downward (avgDy < 0)
  let bestMouth: AnalyzedTarget | null = null;
  let bestMouthScore = -Infinity;

  for (const item of analyzed) {
    if (item.yNorm > 0.56) continue;
    const downwardScore =
      item.avgDyNorm < 0
        ? 3.5 + -item.avgDyNorm * 28 + -item.minDyNorm * 8
        : -4.0 + -item.minDyNorm * 2;
    const lowYScore = (0.56 - item.yNorm) * 5.0;
    const centerXScore = (1 - item.xAbsNorm) * 3.0 + item.xSymmetry * 1.5;
    const localityScore = -item.yStdNorm * 6.0;
    const magnitudeScore = Math.min(1.5, item.maxDispNorm * 16) + Math.log1p(item.movedCount) * 0.2;

    const score = downwardScore + lowYScore + centerXScore + localityScore + magnitudeScore;
    if (score > bestMouthScore) {
      bestMouthScore = score;
      bestMouth = item;
    }
  }

  if (!bestMouth) {
    bestMouth = [...analyzed].sort((a, b) => a.yNorm - b.yNorm || a.xAbsNorm - b.xAbsNorm)[0];
  }

  // 2. Auto-select Eye Blink: higher up (eye-level Y), offset from X=0, moving downward
  let bestBlink: AnalyzedTarget | null = null;
  let bestBlinkScore = -Infinity;
  const mouthY = bestMouth ? bestMouth.yNorm : 0.25;

  for (const item of analyzed) {
    if (bestMouth && item.index === bestMouth.index) continue;
    if (item.yNorm <= mouthY + 0.08 || item.yNorm > 0.94) continue;

    const downwardScore =
      item.avgDyNorm < 0
        ? 4.0 + -item.avgDyNorm * 30 + -item.minDyNorm * 9
        : -5.0;
    const eyeBandScore = item.yNorm >= 0.4 && item.yNorm <= 0.85 ? 2.5 : -1.0;
    const eyeOffsetScore = item.xAbsNorm * 3.5;
    const bilateralBonus = item.xSymmetry * 5.5;
    const localityScore = -item.yStdNorm * 6.0;
    const magnitudeScore = Math.min(1.5, item.maxDispNorm * 20) + Math.log1p(item.movedCount) * 0.2;

    const score =
      downwardScore +
      eyeBandScore +
      eyeOffsetScore +
      bilateralBonus +
      localityScore +
      magnitudeScore;
    if (score > bestBlinkScore) {
      bestBlinkScore = score;
      bestBlink = item;
    }
  }

  if (!bestBlink) {
    const upperCandidates = analyzed
      .filter((item) => (!bestMouth || item.index !== bestMouth.index) && item.yNorm > mouthY)
      .sort((a, b) => a.avgDyNorm - b.avgDyNorm || b.xAbsNorm - a.xAbsNorm);
    bestBlink = upperCandidates[0] ?? analyzed.find((item) => item.index !== bestMouth?.index) ?? null;
  }

  // If the best eye blink is single-sided (e.g. Eye_Close_L), pair it with its opposite-X mirror
  const autoBlinkPair: number[] = [];
  if (bestBlink) {
    autoBlinkPair.push(bestBlink.index);
    if (bestBlink.xSymmetry < 0.45) {
      const mirror = analyzed.find(
        (item) =>
          item.index !== bestBlink!.index &&
          item.index !== bestMouth?.index &&
          item.xSymmetry < 0.45 &&
          item.xSignedNorm * bestBlink!.xSignedNorm < 0 &&
          Math.abs(item.yNorm - bestBlink!.yNorm) < 0.08 &&
          item.avgDyNorm < 0,
      );
      if (mirror) {
        autoBlinkPair.push(mirror.index);
      }
    }
  }

  return {
    morphTargetCount: maxMorphCount,
    autoMouthIndex: bestMouth ? bestMouth.index : 0,
    autoBlinkIndex: bestBlink ? bestBlink.index : null,
    autoBlinkPair,
  };
}

function getMeshMorphEntries(mesh: THREE.Mesh): Array<[string, number]> {
  const dict = mesh.morphTargetDictionary ?? {};
  const entries = Object.entries(dict).sort((a, b) => a[1] - b[1]);
  if (entries.length > 0) {
    return entries;
  }
  const count = mesh.morphTargetInfluences?.length ?? 0;
  return Array.from({ length: count }, (_, idx) => [`Morph_${idx}`, idx]);
}

function classifyMorphTargets(mesh: THREE.Mesh): MorphBinding {
  const entries = getMeshMorphEntries(mesh);
  const binding: MorphBinding = {
    mesh,
    mouthA: [],
    mouthI: [],
    mouthU: [],
    mouthE: [],
    mouthO: [],
    mouthOpen: [],
    blink: [],
    smileJoy: [],
    browFun: [],
    browSurprised: [],
  };

  const eyeIndices = new Set<number>();
  const blinkExplicit: number[] = [];
  const blinkEyeFallback: number[] = [];
  const browIndices = new Set<number>();

  // Pass 1: Detect eye/blink/close/wink and brow targets case-insensitively
  for (const [rawKey, idx] of entries) {
    const low = rawKey.toLowerCase().trim();
    const isBrow = low.includes('brow') || low.includes('brw');
    if (isBrow) {
      browIndices.add(idx);
      if (low.includes('fun')) binding.browFun.push(idx);
      if (low.includes('surprised')) binding.browSurprised.push(idx);
      continue;
    }

    const isMouthContext =
      low.includes('mouth') ||
      low.includes('mth') ||
      low.includes('lip') ||
      low.includes('jaw') ||
      low.includes('viseme');

    const hasEyeKeyword =
      low.includes('eye') ||
      low.includes('blink') ||
      low.includes('wink') ||
      low.includes('eyelid') ||
      (!isMouthContext && low.includes('close'));

    if (hasEyeKeyword) {
      eyeIndices.add(idx);
      if (
        low.includes('blink') ||
        low.includes('wink') ||
        low.includes('close') ||
        low.includes('shut') ||
        low.includes('eyelid')
      ) {
        blinkExplicit.push(idx);
      } else if (
        !low.includes('look') &&
        !low.includes('gaze') &&
        !low.includes('wide') &&
        !low.includes('open') &&
        !low.includes('angry') &&
        !low.includes('sad') &&
        !low.includes('sorrow') &&
        !low.includes('surprised')
      ) {
        blinkEyeFallback.push(idx);
      }
    }
  }

  if (blinkExplicit.length > 0) {
    binding.blink.push(...blinkExplicit);
  } else if (blinkEyeFallback.length > 0) {
    binding.blink.push(...blinkEyeFallback);
  } else if (eyeIndices.size > 0) {
    binding.blink.push(...Array.from(eyeIndices));
  }

  // Pass 2: Detect mouth/lip/vowel/open/jaw targets case-insensitively
  for (const [rawKey, idx] of entries) {
    if (eyeIndices.has(idx) || browIndices.has(idx)) continue;

    const low = rawKey.toLowerCase().trim();
    const shortName = (low.split('.').pop() ?? low).trim();
    const tokens = low.split(/[^a-z0-9]+/).filter(Boolean);
    const hasMouthContext =
      low.includes('mth') ||
      low.includes('mouth') ||
      low.includes('lip') ||
      low.includes('vowel') ||
      low.includes('viseme');

    let matchedSpecificVowel = false;

    if (
      low.includes('fcl_mth_a') ||
      low.includes('viseme_aa') ||
      low.includes('viseme_a') ||
      shortName === 'aa' ||
      shortName === 'ah' ||
      shortName === 'a' ||
      low.endsWith('_aa') ||
      low.endsWith('_a') ||
      tokens.includes('aa') ||
      tokens.includes('ah') ||
      (tokens.includes('a') && hasMouthContext)
    ) {
      binding.mouthA.push(idx);
      matchedSpecificVowel = true;
    }
    if (
      low.includes('fcl_mth_i') ||
      low.includes('viseme_ih') ||
      low.includes('viseme_i') ||
      shortName === 'ih' ||
      shortName === 'i' ||
      low.endsWith('_ih') ||
      low.endsWith('_i') ||
      tokens.includes('ih') ||
      (tokens.includes('i') && hasMouthContext)
    ) {
      binding.mouthI.push(idx);
      matchedSpecificVowel = true;
    }
    if (
      low.includes('fcl_mth_u') ||
      low.includes('viseme_ou') ||
      low.includes('viseme_u') ||
      shortName === 'ou' ||
      shortName === 'oo' ||
      shortName === 'u' ||
      low.endsWith('_ou') ||
      low.endsWith('_u') ||
      tokens.includes('ou') ||
      tokens.includes('oo') ||
      (tokens.includes('u') && hasMouthContext)
    ) {
      binding.mouthU.push(idx);
      matchedSpecificVowel = true;
    }
    if (
      low.includes('fcl_mth_e') ||
      low.includes('viseme_ee') ||
      low.includes('viseme_e') ||
      shortName === 'ee' ||
      shortName === 'eh' ||
      shortName === 'e' ||
      low.endsWith('_ee') ||
      low.endsWith('_e') ||
      tokens.includes('ee') ||
      tokens.includes('eh') ||
      (tokens.includes('e') && hasMouthContext)
    ) {
      binding.mouthE.push(idx);
      matchedSpecificVowel = true;
    }
    if (
      low.includes('fcl_mth_o') ||
      low.includes('viseme_oh') ||
      low.includes('viseme_o') ||
      shortName === 'oh' ||
      shortName === 'o' ||
      low.endsWith('_oh') ||
      low.endsWith('_o') ||
      tokens.includes('oh') ||
      (tokens.includes('o') && hasMouthContext)
    ) {
      binding.mouthO.push(idx);
      matchedSpecificVowel = true;
    }

    if (low.includes('fcl_mth_joy') || (hasMouthContext && low.includes('joy'))) {
      binding.smileJoy.push(idx);
      continue;
    }

    if (!matchedSpecificVowel) {
      const isNonOpenMouth =
        low.includes('close') ||
        low.includes('shut') ||
        low.includes('smile') ||
        low.includes('frown') ||
        low.includes('sad') ||
        low.includes('angry') ||
        low.includes('sorrow') ||
        low.includes('fun') ||
        low.includes('neutral') ||
        low.includes('basis') ||
        low.includes('sil');

      if (
        !isNonOpenMouth &&
        (low.includes('jaw') ||
          low.includes('open') ||
          low.includes('mouth') ||
          low.includes('lip') ||
          low.includes('vowel') ||
          low.includes('mth') ||
          low.includes('viseme') ||
          low.includes('talk') ||
          low.includes('speak') ||
          low.includes('speech'))
      ) {
        binding.mouthOpen.push(idx);
      }
    }
  }

  // Pass 3: Fallback for generic non-numeric target names (e.g. Key 1, Morph_0)
  // Numeric targets ("0".."40") are resolved via vertex displacement analysis across all morph meshes.
  const isAllNumeric =
    entries.length > 0 && entries.every(([key]) => /^\d+$/.test(key.trim()));

  const hasAnyMouthMatch =
    binding.mouthA.length > 0 ||
    binding.mouthI.length > 0 ||
    binding.mouthU.length > 0 ||
    binding.mouthE.length > 0 ||
    binding.mouthO.length > 0 ||
    binding.mouthOpen.length > 0;

  if (!isAllNumeric && !hasAnyMouthMatch && entries.length > 0) {
    const matName = Array.isArray(mesh.material)
      ? mesh.material.map((m) => m.name).join(' ')
      : (mesh.material?.name ?? '');
    const meshLabel = `${mesh.name} ${matName}`.toLowerCase();

    if (
      entries.length === 1 &&
      binding.blink.length === 0 &&
      (meshLabel.includes('eyelash') || meshLabel.includes('eyelid'))
    ) {
      binding.blink.push(entries[0][1]);
    } else {
      const zeroEntry = entries.find(([, idx]) => idx === 0);
      if (zeroEntry && !eyeIndices.has(0) && !browIndices.has(0)) {
        binding.mouthOpen.push(0);
      } else {
        const firstNonEye = entries.find(
          ([, idx]) => !eyeIndices.has(idx) && !browIndices.has(idx),
        );
        if (firstNonEye) {
          binding.mouthOpen.push(firstNonEye[1]);
        } else {
          const anyNonEye = entries.find(([, idx]) => !eyeIndices.has(idx));
          if (anyNonEye) {
            binding.mouthOpen.push(anyNonEye[1]);
          }
        }
      }
    }
  }

  return binding;
}

function dampIndices(
  influences: number[],
  indices: number[],
  targetValue: number,
  speed: number,
  delta: number,
) {
  for (const idx of indices) {
    if (idx < 0 || idx >= influences.length) continue;
    influences[idx] = THREE.MathUtils.damp(influences[idx], targetValue, speed, delta);
  }
}

function MickeyModel({
  state,
  isSpeaking = false,
  expression = 'warm',
  personaMode = 'companion',
  audioLevel,
  mouthOpenness,
  lipSyncFrame,
  lookTarget,
  enableIdleMotion,
  mouthMorphIndex,
  blinkMorphIndex,
  testBlinkTrigger = 0,
  onDiagnostics,
}: Omit<AvatarThreeStageProps, 'fallback' | 'showExpandToggle'>) {
  const gltf = useGLTF(MODEL_PATH);
  const blinkStateRef = useRef({
    nextBlinkAt: 3.5,
    blinkProgress: -1,
    lastTestTrigger: 0,
    isTestBlink: false,
  });
  const diagRef = useRef({ lastSentAt: 0, lastMouth: -1 });
  const cursorRef = useRef({ x: 0, y: 0 });

  // Live refs guarantee useFrame never reads stale React closures
  const isSpeakingRef = useRef(Boolean(isSpeaking || state === 'speaking'));
  isSpeakingRef.current = Boolean(isSpeaking || state === 'speaking');
  const stateRef = useRef(state);
  stateRef.current = state;
  const expressionRef = useRef(expression);
  expressionRef.current = expression;
  const enableIdleMotionRef = useRef(enableIdleMotion);
  enableIdleMotionRef.current = enableIdleMotion;
  const lookTargetRef = useRef(lookTarget);
  lookTargetRef.current = lookTarget;
  const lipSyncFrameRef = useRef<AvatarLipSyncFrame | null>(null);
  lipSyncFrameRef.current = lipSyncFrame ?? null;
  const mouthMorphIndexRef = useRef<number | null | undefined>(mouthMorphIndex);
  mouthMorphIndexRef.current = mouthMorphIndex;
  const blinkMorphIndexRef = useRef<number | null | undefined>(blinkMorphIndex);
  blinkMorphIndexRef.current = blinkMorphIndex;
  const testBlinkTriggerRef = useRef(testBlinkTrigger);
  testBlinkTriggerRef.current = testBlinkTrigger;
  const externalMouthRef = useRef(0);
  externalMouthRef.current = Math.max(
    typeof mouthOpenness === 'number' ? THREE.MathUtils.clamp(mouthOpenness, 0, 1) : 0,
    typeof lipSyncFrame?.openness === 'number'
      ? THREE.MathUtils.clamp(lipSyncFrame.openness, 0, 1)
      : 0,
    THREE.MathUtils.clamp(audioLevel, 0, 1),
  );
  const onDiagnosticsRef = useRef(onDiagnostics);
  onDiagnosticsRef.current = onDiagnostics;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
      cursorRef.current.x = THREE.MathUtils.clamp(nx, -1, 1);
      cursorRef.current.y = THREE.MathUtils.clamp(ny, -1, 1);
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, []);

  // Clone the skinned hierarchy per component instance so multiple mounts never collide
  const { sceneClone, rig, createdTextures, createdMaterials } = useMemo(() => {
    const root = cloneSkinnedScene(gltf.scene);
    const texturesToDispose: THREE.Texture[] = [];
    const materialsToDispose: THREE.Material[] = [];

    const refs: RigRefs = {
      spine: null,
      upperChest: null,
      neck: null,
      head: null,
      jaw: null,
      leftEye: null,
      rightEye: null,
      leftUpperArm: null,
      rightUpperArm: null,
      leftLowerArm: null,
      rightLowerArm: null,
      morphMeshes: [],
      morphBindings: [],
      morphTargets: [],
      morphTargetCount: 0,
      autoMouthIndex: null,
      autoBlinkIndex: null,
      autoBlinkPair: [],
      hasMouthMorphs: false,
    };

    const seenTargets = new Map<string, AvatarMorphTargetInfo>();
    const discoveredBoneNames = new Set<string>();

    root.traverse((obj) => {
      if ((obj as THREE.Bone).isBone || obj.name.startsWith('J_')) {
        discoveredBoneNames.add(obj.name || '(unnamed bone)');
      }
      if (obj.name === 'J_Bip_C_Spine') refs.spine = obj;
      if (obj.name === 'J_Bip_C_UpperChest') refs.upperChest = obj;
      if (obj.name === 'J_Bip_C_Neck') refs.neck = obj;
      if (obj.name === 'J_Bip_C_Head') refs.head = obj;
      if (!refs.jaw && obj.name.toLowerCase().includes('jaw')) refs.jaw = obj;
      if (obj.name === 'J_Adj_L_FaceEye') refs.leftEye = obj;
      if (obj.name === 'J_Adj_R_FaceEye') refs.rightEye = obj;
      if (obj.name === 'J_Bip_L_UpperArm') refs.leftUpperArm = obj;
      if (obj.name === 'J_Bip_R_UpperArm') refs.rightUpperArm = obj;
      if (obj.name === 'J_Bip_L_LowerArm') refs.leftLowerArm = obj;
      if (obj.name === 'J_Bip_R_LowerArm') refs.rightLowerArm = obj;

      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;

        const mat = mesh.material as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
        if (mat && mat.name) {
          const baseMap = 'map' in mat ? mat.map : null;

          if (mat.name.includes('Tops_01_CLOTH')) {
            const lavenderMap = baseMap
              ? recolorOutfitTextureToLavender(baseMap, personaMode)
              : null;
            if (lavenderMap) texturesToDispose.push(lavenderMap);

            const clothMat = new THREE.MeshStandardMaterial({
              name: mat.name,
              map: lavenderMap ?? baseMap,
              color: lavenderMap ? new THREE.Color('#FFFFFF') : new THREE.Color('#E8DDF7'),
              roughness: 0.84,
              metalness: 0.02,
              alphaTest: 0.45,
              side: THREE.DoubleSide,
            });
            materialsToDispose.push(clothMat);
            mesh.material = clothMat;
          } else if (mat.name.includes('Hair_00_HAIR_03')) {
            const ribbonMat = new THREE.MeshStandardMaterial({
              name: mat.name,
              map: baseMap,
              color: new THREE.Color('#D5C2F2'),
              roughness: 0.64,
              metalness: 0.05,
              alphaTest: 0.45,
              side: THREE.DoubleSide,
            });
            materialsToDispose.push(ribbonMat);
            mesh.material = ribbonMat;
          } else if (mat.name.includes('HAIR')) {
            // Chocolate-brown hair (#4A352F / #40343A look under 3-point studio lighting)
            const hairMat = new THREE.MeshStandardMaterial({
              name: mat.name,
              map: baseMap,
              color: new THREE.Color('#5A3D36'),
              roughness: 0.46,
              metalness: 0.08,
              alphaTest: mat.name.includes('HairBack') ? 0.25 : 0.45,
              transparent: false,
              side: THREE.DoubleSide,
            });
            materialsToDispose.push(hairMat);
            mesh.material = hairMat;
          } else if (mat.name.includes('SKIN')) {
            // Keep emissive very low so 3-point studio shadows sculpt real 3D facial depth
            const skinMat = new THREE.MeshStandardMaterial({
              name: mat.name,
              map: baseMap,
              color: new THREE.Color('#FFF6F0'),
              emissive: new THREE.Color('#FFE4D6'),
              emissiveIntensity: 0.06,
              roughness: 0.68,
              metalness: 0.02,
              alphaTest: mat.name.includes('Body') ? 0.4 : 0,
              side: THREE.FrontSide,
            });
            materialsToDispose.push(skinMat);
            mesh.material = skinMat;
          } else if (mat.name.includes('FaceBrow')) {
            const cloned = mat.clone();
            cloned.color = new THREE.Color('#4A352F');
            materialsToDispose.push(cloned);
            mesh.material = cloned;
          }
        }

        // Auto-discover EVERY Mesh & SkinnedMesh with morph targets without wiping GLTF target names
        const hasDict =
          Boolean(mesh.morphTargetDictionary) &&
          Object.keys(mesh.morphTargetDictionary ?? {}).length > 0;
        const hasInfluences =
          Boolean(mesh.morphTargetInfluences) &&
          (mesh.morphTargetInfluences?.length ?? 0) > 0;

        if (hasDict || hasInfluences) {
          if (!hasInfluences) {
            mesh.updateMorphTargets();
          }

          if (mesh.morphTargetInfluences && mesh.morphTargetInfluences.length > 0) {
            const finalMat = mesh.material;
            if (Array.isArray(finalMat)) {
              finalMat.forEach((m) => {
                m.needsUpdate = true;
              });
            } else if (finalMat) {
              finalMat.needsUpdate = true;
            }

            const entries = getMeshMorphEntries(mesh);
            for (const [name, index] of entries) {
              const key = `${index}:${name}`;
              if (!seenTargets.has(key)) {
                seenTargets.set(key, { index, name });
              }
            }

            const binding = classifyMorphTargets(mesh);
            if (
              binding.mouthA.length > 0 ||
              binding.mouthI.length > 0 ||
              binding.mouthU.length > 0 ||
              binding.mouthE.length > 0 ||
              binding.mouthO.length > 0 ||
              binding.mouthOpen.length > 0
            ) {
              refs.hasMouthMorphs = true;
            }
            refs.morphMeshes.push(mesh);
            refs.morphBindings.push(binding);
          }
        }
      }
    });

    refs.morphTargets = Array.from(seenTargets.values()).sort(
      (a, b) => a.index - b.index || a.name.localeCompare(b.name),
    );

    const hasNamedMorphKeywords = refs.morphBindings.some(
      (b) =>
        b.mouthA.length > 0 ||
        b.mouthI.length > 0 ||
        b.mouthU.length > 0 ||
        b.mouthE.length > 0 ||
        b.mouthO.length > 0 ||
        b.mouthOpen.length > 0 ||
        b.blink.length > 0,
    );

    const geoAnalysis = analyzeNumericMorphTargets(refs.morphMeshes);
    refs.morphTargetCount = Math.max(geoAnalysis.morphTargetCount, refs.morphTargets.length);
    refs.autoMouthIndex = geoAnalysis.autoMouthIndex;
    refs.autoBlinkIndex = geoAnalysis.autoBlinkIndex;
    refs.autoBlinkPair = geoAnalysis.autoBlinkPair;
    if (!hasNamedMorphKeywords && refs.autoMouthIndex !== null) {
      refs.hasMouthMorphs = true;
    }

    if (!hasLoggedModelDiscovery) {
      hasLoggedModelDiscovery = true;
      console.log('[AvatarThreeStage] Morph meshes:', refs.morphMeshes.length);
      console.log('[AvatarThreeStage] Auto-detected morph indices:', {
        morphTargetCount: refs.morphTargetCount,
        autoMouthIndex: refs.autoMouthIndex,
        autoBlinkIndex: refs.autoBlinkIndex,
        autoBlinkPair: refs.autoBlinkPair,
      });
      console.log('[AvatarThreeStage] Discovered bones:', Array.from(discoveredBoneNames));
    }

    // Relax arms from T-pose into natural standing posture
    if (refs.leftUpperArm) refs.leftUpperArm.rotation.set(0.06, 0.05, 1.18);
    if (refs.rightUpperArm) refs.rightUpperArm.rotation.set(0.06, -0.05, -1.18);
    if (refs.leftLowerArm) refs.leftLowerArm.rotation.set(0.0, 0.22, 0.14);
    if (refs.rightLowerArm) refs.rightLowerArm.rotation.set(0.0, -0.22, -0.14);

    return {
      sceneClone: root,
      rig: refs,
      createdTextures: texturesToDispose,
      createdMaterials: materialsToDispose,
    };
  }, [gltf.scene, personaMode]);

  useEffect(() => {
    onDiagnosticsRef.current?.({
      morphMeshCount: rig.morphMeshes.length,
      morphTargetCount: rig.morphTargetCount,
      mouthValue: 0,
      autoMouthIndex: rig.autoMouthIndex,
      autoBlinkIndex: rig.autoBlinkIndex,
      morphTargets: rig.morphTargets,
    });
  }, [
    rig.morphMeshes.length,
    rig.morphTargetCount,
    rig.autoMouthIndex,
    rig.autoBlinkIndex,
    rig.morphTargets,
  ]);

  useEffect(() => {
    return () => {
      createdTextures.forEach((tex) => tex.dispose());
      createdMaterials.forEach((mat) => mat.dispose());
    };
  }, [createdTextures, createdMaterials]);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const clampedDelta = Math.min(delta, 0.05);
    const currentState = stateRef.current;
    const speakingNow = isSpeakingRef.current;
    const activeExpr = expressionRef.current;
    const idleEnabled = enableIdleMotionRef.current;

    // 1. Independent natural eye blink controller (0 -> 1 -> 0 every 3.5s or on Test Blink)
    const blink = blinkStateRef.current;
    if (testBlinkTriggerRef.current !== blink.lastTestTrigger) {
      blink.lastTestTrigger = testBlinkTriggerRef.current;
      blink.blinkProgress = 0;
      blink.isTestBlink = true;
    } else if (t >= blink.nextBlinkAt && blink.blinkProgress < 0) {
      blink.blinkProgress = 0;
      blink.isTestBlink = false;
    }

    let blinkWeight = 0;
    if (blink.blinkProgress >= 0) {
      const blinkDuration = blink.isTestBlink ? 0.34 : 0.2;
      blink.blinkProgress += clampedDelta / blinkDuration;
      if (blink.blinkProgress >= 1) {
        blink.blinkProgress = -1;
        blink.isTestBlink = false;
        blink.nextBlinkAt = t + 3.5;
      } else {
        blinkWeight = Math.sin(blink.blinkProgress * Math.PI);
      }
    }

    // 2. Smooth state postures & cursor gaze tracking (VRM 0.x local forward is -Z)
    let spineX = 0;
    let spineZ = 0;
    let chestX = 0;
    let neckX = 0;
    let neckY = 0;
    let headX = 0;
    let headY = 0;
    let headZ = 0;
    let eyeX = 0;
    let eyeY = 0;

    if (idleEnabled) {
      chestX += Math.sin(t * 1.5) * 0.022;
      spineX += Math.sin(t * 1.5 - 0.4) * 0.008;
      headY += Math.sin(t * 0.65) * 0.03;
      headZ += Math.sin(t * 0.52) * 0.018;
    }

    if (currentState === 'listening') {
      const nodPulse = Math.pow(Math.max(0, Math.sin(t * 1.9)), 6);
      spineX -= 0.065;
      chestX -= 0.035;
      headX -= 0.025 + nodPulse * 0.065;
      headZ -= 0.08;
      headY += 0.025;
    } else if (currentState === 'thinking') {
      neckY -= 0.05;
      headX += 0.11;
      headY -= 0.16;
      headZ += 0.085;
      eyeX += 0.06;
      eyeY -= 0.06;
      if (idleEnabled) {
        headY += Math.sin(t * 1.15) * 0.03;
      }
    } else if (speakingNow) {
      chestX -= 0.025 + Math.sin(t * 3.6) * 0.014;
      spineZ += Math.sin(t * 1.8) * 0.022;
      headX += Math.sin(t * 10.5) * 0.024 + Math.sin(t * 3.6) * 0.035;
      headY += Math.sin(t * 2.1) * 0.065;
      headZ += Math.cos(t * 2.3) * 0.035;
    }

    const activeLookTarget = lookTargetRef.current;
    const gazeX = activeLookTarget ? activeLookTarget.x : cursorRef.current.x;
    const gazeY = activeLookTarget ? activeLookTarget.y : cursorRef.current.y;
    const gazeScale = currentState === 'thinking' ? 0.35 : 1.0;
    neckY += THREE.MathUtils.clamp(gazeX * 0.08, -0.1, 0.1) * gazeScale;
    neckX += THREE.MathUtils.clamp(gazeY * 0.05, -0.07, 0.07) * gazeScale;
    headY += THREE.MathUtils.clamp(gazeX * 0.14, -0.2, 0.2) * gazeScale;
    headX += THREE.MathUtils.clamp(gazeY * 0.09, -0.14, 0.14) * gazeScale;
    eyeY += THREE.MathUtils.clamp(gazeX * 0.05, -0.06, 0.06) * gazeScale;
    eyeX += THREE.MathUtils.clamp(gazeY * 0.04, -0.05, 0.05) * gazeScale;

    if (rig.spine) {
      rig.spine.rotation.x = THREE.MathUtils.damp(rig.spine.rotation.x, spineX, 5.5, clampedDelta);
      rig.spine.rotation.z = THREE.MathUtils.damp(rig.spine.rotation.z, spineZ, 5.0, clampedDelta);
    }
    if (rig.upperChest) {
      rig.upperChest.rotation.x = THREE.MathUtils.damp(rig.upperChest.rotation.x, chestX, 5.5, clampedDelta);
    }
    if (rig.neck) {
      rig.neck.rotation.x = THREE.MathUtils.damp(rig.neck.rotation.x, neckX, 6.0, clampedDelta);
      rig.neck.rotation.y = THREE.MathUtils.damp(rig.neck.rotation.y, neckY, 6.0, clampedDelta);
    }
    if (rig.head) {
      rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, headX, 6.0, clampedDelta);
      rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, headY, 6.0, clampedDelta);
      rig.head.rotation.z = THREE.MathUtils.damp(rig.head.rotation.z, headZ, 6.0, clampedDelta);
    }
    if (rig.leftEye) {
      rig.leftEye.rotation.x = THREE.MathUtils.damp(rig.leftEye.rotation.x, eyeX, 8, clampedDelta);
      rig.leftEye.rotation.y = THREE.MathUtils.damp(rig.leftEye.rotation.y, eyeY, 8, clampedDelta);
    }
    if (rig.rightEye) {
      rig.rightEye.rotation.x = THREE.MathUtils.damp(rig.rightEye.rotation.x, eyeX, 8, clampedDelta);
      rig.rightEye.rotation.y = THREE.MathUtils.damp(rig.rightEye.rotation.y, eyeY, 8, clampedDelta);
    }

    const armBreath = idleEnabled ? Math.sin(t * 1.45) * 0.025 : 0;
    const armGesture = speakingNow && idleEnabled ? Math.sin(t * 2.4) * 0.04 : 0;
    if (rig.leftUpperArm) {
      rig.leftUpperArm.rotation.z = THREE.MathUtils.damp(
        rig.leftUpperArm.rotation.z,
        1.18 + armBreath + armGesture,
        5,
        clampedDelta,
      );
    }
    if (rig.rightUpperArm) {
      rig.rightUpperArm.rotation.z = THREE.MathUtils.damp(
        rig.rightUpperArm.rotation.z,
        -1.18 - armBreath - armGesture,
        5,
        clampedDelta,
      );
    }

    // 3. Real-time procedural lip-sync (independent of Windows onboundary gaps)
    let mouthA = 0;
    let mouthI = 0;
    let mouthU = 0;
    let mouthE = 0;
    let mouthO = 0;
    let mouthOpen = 0;
    let jawTarget = 0;

    if (speakingNow) {
      // Multi-frequency 6-11 Hz overlapping waves modulated by phrase micro-pauses (~0.85 peak)
      const phraseGate = THREE.MathUtils.smoothstep(
        Math.sin(t * 2.2 + Math.sin(t * 0.85)),
        -0.75,
        0.35,
      );
      const wave6Hz = 0.5 + 0.5 * Math.sin(t * 2 * Math.PI * 6.2);
      const wave9Hz = 0.5 + 0.5 * Math.sin(t * 2 * Math.PI * 9.5 + 1.15);
      const wave11Hz = 0.5 + 0.5 * Math.sin(t * 2 * Math.PI * 10.8 + 2.4);
      const syllableWave = wave6Hz * 0.55 + wave9Hz * 0.3 + wave11Hz * 0.15;
      const baseOpen = (0.14 + 0.86 * syllableWave) * (0.28 + 0.72 * phraseGate);

      // Keep speech oscillation lively even when mouthOpenness is a steady test value (e.g. Test Lips 3s)
      const externalDrive = lipSyncFrameRef.current
        ? externalMouthRef.current * 0.85
        : externalMouthRef.current * (0.15 + 0.85 * syllableWave);

      const openAmount = THREE.MathUtils.clamp(
        Math.max(baseOpen * 0.85, externalDrive),
        0.0,
        0.85,
      );

      const vowelCycle = (t * 4.5) % 4;
      if (vowelCycle < 1.35) {
        mouthA = openAmount;
        mouthO = openAmount * 0.22;
      } else if (vowelCycle < 2.3) {
        mouthO = openAmount * 0.94;
        mouthU = openAmount * 0.28;
      } else if (vowelCycle < 3.25) {
        mouthE = openAmount * 0.9;
        mouthA = openAmount * 0.25;
      } else {
        mouthI = openAmount * 0.82;
        mouthU = openAmount * 0.32;
      }
      mouthOpen = openAmount;
      if (!rig.hasMouthMorphs) {
        jawTarget = openAmount * 0.22;
      }
    }

    if (rig.jaw) {
      rig.jaw.rotation.x = THREE.MathUtils.damp(rig.jaw.rotation.x, jawTarget, 24, clampedDelta);
    }

    const smileJoy = speakingNow
      ? 0
      : currentState === 'thinking'
        ? 0.04
        : activeExpr === 'encouraging'
          ? 0.32
          : activeExpr === 'warm' || currentState === 'idle' || currentState === 'listening'
            ? 0.22
            : 0.08;

    const browLift = currentState === 'listening' || activeExpr === 'encouraging' ? 0.35 : 0.12;
    const thinkBrow = currentState === 'thinking' ? 0.25 : 0;

    const resolvedMouthIdx =
      typeof mouthMorphIndexRef.current === 'number'
        ? mouthMorphIndexRef.current
        : (readStoredMorphIndex(MOUTH_INDEX_STORAGE_KEY) ?? rig.autoMouthIndex);
    const resolvedBlinkIdx =
      typeof blinkMorphIndexRef.current === 'number'
        ? blinkMorphIndexRef.current
        : (readStoredMorphIndex(BLINK_INDEX_STORAGE_KEY) ?? rig.autoBlinkIndex);

    // Apply blink & expression & mouth morph targets across ALL matched meshes simultaneously
    for (const b of rig.morphBindings) {
      const influences = b.mesh.morphTargetInfluences;
      if (!influences) continue;

      const hasNamedMouth =
        b.mouthA.length > 0 ||
        b.mouthI.length > 0 ||
        b.mouthU.length > 0 ||
        b.mouthE.length > 0 ||
        b.mouthO.length > 0 ||
        b.mouthOpen.length > 0;
      const useIndexedMouth =
        resolvedMouthIdx !== null &&
        resolvedMouthIdx >= 0 &&
        resolvedMouthIdx < influences.length &&
        (typeof mouthMorphIndexRef.current === 'number' || !hasNamedMouth);

      const activeBlinkTargets =
        resolvedBlinkIdx !== null &&
        resolvedBlinkIdx >= 0 &&
        resolvedBlinkIdx < influences.length
          ? resolvedBlinkIdx === rig.autoBlinkIndex && rig.autoBlinkPair.length > 1
            ? rig.autoBlinkPair
            : [resolvedBlinkIdx]
          : b.blink;

      // Relax any previously adjusted non-active indices cleanly back to 0
      const activeSet = new Set<number>(activeBlinkTargets);
      if (useIndexedMouth && resolvedMouthIdx !== null) {
        activeSet.add(resolvedMouthIdx);
      } else {
        b.mouthA.forEach((i) => activeSet.add(i));
        b.mouthI.forEach((i) => activeSet.add(i));
        b.mouthU.forEach((i) => activeSet.add(i));
        b.mouthE.forEach((i) => activeSet.add(i));
        b.mouthO.forEach((i) => activeSet.add(i));
        b.mouthOpen.forEach((i) => activeSet.add(i));
      }
      b.smileJoy.forEach((i) => activeSet.add(i));
      b.browFun.forEach((i) => activeSet.add(i));
      b.browSurprised.forEach((i) => activeSet.add(i));

      for (let i = 0; i < influences.length; i += 1) {
        if (!activeSet.has(i) && influences[i] > 0.0005) {
          influences[i] = THREE.MathUtils.damp(influences[i], 0, 22, clampedDelta);
        }
      }

      dampIndices(influences, activeBlinkTargets, blinkWeight, 65, clampedDelta);
      dampIndices(influences, b.smileJoy, smileJoy, 14, clampedDelta);
      dampIndices(influences, b.browFun, browLift, 7, clampedDelta);
      dampIndices(influences, b.browSurprised, thinkBrow, 6, clampedDelta);

      if (useIndexedMouth && resolvedMouthIdx !== null) {
        dampIndices(influences, [resolvedMouthIdx], mouthOpen, 30, clampedDelta);
      } else {
        dampIndices(influences, b.mouthA, mouthA, 30, clampedDelta);
        dampIndices(influences, b.mouthI, mouthI, 30, clampedDelta);
        dampIndices(influences, b.mouthU, mouthU, 30, clampedDelta);
        dampIndices(influences, b.mouthE, mouthE, 30, clampedDelta);
        dampIndices(influences, b.mouthO, mouthO, 30, clampedDelta);
        dampIndices(influences, b.mouthOpen, mouthOpen, 30, clampedDelta);
      }
    }

    if (onDiagnosticsRef.current) {
      const activeMouth = Math.max(mouthA, mouthO, mouthE, mouthI, mouthU, mouthOpen);
      const mouthChanged = Math.abs(activeMouth - diagRef.current.lastMouth) > 0.005;
      if (
        diagRef.current.lastMouth < 0 ||
        (activeMouth === 0 && diagRef.current.lastMouth !== 0) ||
        (mouthChanged && t - diagRef.current.lastSentAt > 0.08)
      ) {
        diagRef.current.lastSentAt = t;
        diagRef.current.lastMouth = activeMouth;
        onDiagnosticsRef.current({
          morphMeshCount: rig.morphMeshes.length,
          morphTargetCount: rig.morphTargetCount,
          mouthValue: activeMouth,
          autoMouthIndex: rig.autoMouthIndex,
          autoBlinkIndex: rig.autoBlinkIndex,
          morphTargets: rig.morphTargets,
        });
      }
    }
  });

  // Rotate 180° around Y so VRM 0.x (-Z forward) faces the camera (+Z)
  return (
    <group position={[0, -1.17, 0]} rotation={[0, Math.PI, 0]}>
      <primitive object={sceneClone} />
    </group>
  );
}

/**
 * Interactive 3D Stage rendering Mickey's CC0 stylized cartoon girl GLB model (`mickey.glb`)
 * with 3-point studio lighting, periodic blinking, state postures, and real-time lip-sync.
 */
export function AvatarThreeStage({
  state,
  isSpeaking,
  expression = 'warm',
  personaMode = 'companion',
  audioLevel,
  mouthOpenness,
  lipSyncFrame,
  lookTarget,
  enableIdleMotion,
  showExpandToggle = true,
  mouthMorphIndex,
  blinkMorphIndex,
  testBlinkTrigger,
  onDiagnostics,
  fallback,
}: AvatarThreeStageProps) {
  const [isFullViewport, setIsFullViewport] = useState(false);

  const backdropClass =
    state === 'listening'
      ? 'bg-[radial-gradient(circle_at_50%_35%,_#FFFFFF_0%,_#EEF6F0_55%,_#D7E8DD_100%)]'
      : state === 'thinking'
        ? 'bg-[radial-gradient(circle_at_50%_35%,_#FFFFFF_0%,_#F3EEF9_55%,_#E4D7F5_100%)]'
        : state === 'speaking'
          ? 'bg-[radial-gradient(circle_at_50%_35%,_#FFFFFF_0%,_#FAF0F4_55%,_#F3D6E1_100%)]'
          : 'bg-[radial-gradient(circle_at_50%_35%,_#FFFFFF_0%,_#F7F2EC_55%,_#E8DDF7_100%)]';

  return (
    <WebGLErrorBoundary fallback={fallback}>
      <div
        className={`${
          isFullViewport
            ? 'fixed inset-0 z-50 h-screen w-screen'
            : showExpandToggle
              ? 'relative h-full w-full rounded-[1.85rem]'
              : 'relative h-full w-full'
        } overflow-hidden ${backdropClass} transition-colors duration-500`}
      >
        {showExpandToggle && (
          <button
            type="button"
            onClick={() => setIsFullViewport((prev) => !prev)}
            aria-label={isFullViewport ? 'Exit full screen avatar' : 'Expand avatar to full screen'}
            title={isFullViewport ? 'Exit full screen' : 'Full screen portrait'}
            className="absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-white/80 text-[var(--ink-primary)] shadow-xs backdrop-blur-xs hover:bg-white cursor-pointer"
          >
            {isFullViewport ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}

        <Canvas
          shadows="soft"
          dpr={[1, 1.75]}
          camera={{ position: [0, 0.06, 1.32], fov: 36, near: 0.1, far: 25 }}
          gl={{
            antialias: true,
            alpha: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.04,
          }}
        >
          <OrbitControls
            target={[0, -0.02, 0]}
            enablePan={false}
            enableDamping
            dampingFactor={0.07}
            minDistance={0.95}
            maxDistance={1.85}
            minPolarAngle={Math.PI / 2 - 0.35}
            maxPolarAngle={Math.PI / 2 + 0.22}
            minAzimuthAngle={-0.5}
            maxAzimuthAngle={0.5}
          />
          {/* Three-Point Pastel Studio Lighting for 3D Depth & Silhouette */}
          <hemisphereLight args={['#FFF8F2', '#D8CBE8', 0.45]} />
          {/* Warm Key Light casting soft shadows */}
          <directionalLight
            position={[1.8, 2.5, 2.2]}
            intensity={1.85}
            color="#FFF4EA"
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
            shadow-bias={-0.0004}
            shadow-normalBias={0.02}
          />
          {/* Cool/Soft Fill Light */}
          <directionalLight position={[-2.2, 1.0, 1.4]} intensity={0.6} color="#E3D9F7" />
          {/* Dedicated Back/Rim Light to outline hair & shoulders */}
          <directionalLight position={[0.0, 1.9, -2.2]} intensity={1.7} color="#F7D8E6" />

          {/* Self-contained procedural pastel studio environment (no external HDRI network calls) */}
          <Environment resolution={128}>
            <Lightformer
              form="rect"
              intensity={1.5}
              color="#FFF8F2"
              position={[0, 3, 2]}
              scale={[6, 4, 1]}
              rotation={[Math.PI / 3, 0, 0]}
            />
            <Lightformer
              form="circle"
              intensity={0.95}
              color="#E8DDF7"
              position={[-3, 1, 1]}
              scale={[3, 3, 1]}
              rotation={[0, Math.PI / 2, 0]}
            />
            <Lightformer
              form="ring"
              intensity={1.2}
              color="#F5DDE5"
              position={[0, 1.8, -2.8]}
              scale={[3.2, 3.2, 1]}
              rotation={[0, 0, 0]}
            />
          </Environment>

          <Suspense fallback={null}>
            <MickeyModel
              state={state}
              isSpeaking={isSpeaking}
              expression={expression}
              personaMode={personaMode}
              audioLevel={audioLevel}
              mouthOpenness={mouthOpenness}
              lipSyncFrame={lipSyncFrame}
              lookTarget={lookTarget}
              enableIdleMotion={enableIdleMotion}
              mouthMorphIndex={mouthMorphIndex}
              blinkMorphIndex={blinkMorphIndex}
              testBlinkTrigger={testBlinkTrigger}
              onDiagnostics={onDiagnostics}
            />
          </Suspense>

          <ContactShadows
            position={[0, -0.35, 0]}
            opacity={0.22}
            scale={2.2}
            blur={2.4}
            color="#40343A"
          />
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  );
}

useGLTF.preload(MODEL_PATH);
