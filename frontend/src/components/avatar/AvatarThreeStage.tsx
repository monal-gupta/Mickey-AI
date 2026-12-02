import {
  Component,
  Suspense,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinnedScene } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type {
  AvatarActivityState,
  AvatarExpression,
  AvatarLipSyncFrame,
  AvatarPersonaMode,
} from '../../types/avatar';

const MODEL_PATH = '/models/mickey.glb';

interface AvatarThreeStageProps {
  state: AvatarActivityState;
  expression?: AvatarExpression;
  personaMode?: AvatarPersonaMode;
  audioLevel: number;
  mouthOpenness?: number;
  lipSyncFrame?: AvatarLipSyncFrame | null;
  lookTarget?: { x: number; y: number } | null;
  enableIdleMotion: boolean;
  onDiagnostics?: (info: { morphMeshCount: number; mouthValue: number }) => void;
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

interface RigRefs {
  spine: THREE.Object3D | null;
  upperChest: THREE.Object3D | null;
  neck: THREE.Object3D | null;
  head: THREE.Object3D | null;
  leftEye: THREE.Object3D | null;
  rightEye: THREE.Object3D | null;
  leftUpperArm: THREE.Object3D | null;
  rightUpperArm: THREE.Object3D | null;
  leftLowerArm: THREE.Object3D | null;
  rightLowerArm: THREE.Object3D | null;
  morphMeshes: THREE.Mesh[];
}

function setMorphWeight(
  meshes: THREE.Mesh[],
  targetKeySubstring: string,
  targetValue: number,
  speed: number,
  delta: number,
) {
  for (const mesh of meshes) {
    const dict = mesh.morphTargetDictionary;
    const influences = mesh.morphTargetInfluences;
    if (!dict || !influences) continue;
    for (const key of Object.keys(dict)) {
      if (!key.includes(targetKeySubstring)) continue;
      const index = dict[key];
      if (index === undefined || index < 0 || index >= influences.length) continue;
      influences[index] = THREE.MathUtils.damp(influences[index], targetValue, speed, delta);
    }
  }
}

function MickeyModel({
  state,
  expression = 'warm',
  personaMode = 'companion',
  audioLevel,
  mouthOpenness,
  lipSyncFrame,
  lookTarget,
  enableIdleMotion,
  onDiagnostics,
}: Omit<AvatarThreeStageProps, 'fallback'>) {
  const gltf = useGLTF(MODEL_PATH);
  const blinkStateRef = useRef({ nextBlinkAt: 3.1, blinkProgress: -1 });
  const diagRef = useRef({ lastSentAt: 0, lastMouth: -1 });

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
      leftEye: null,
      rightEye: null,
      leftUpperArm: null,
      rightUpperArm: null,
      leftLowerArm: null,
      rightLowerArm: null,
      morphMeshes: [],
    };

    root.traverse((obj) => {
      if (obj.name === 'J_Bip_C_Spine') refs.spine = obj;
      if (obj.name === 'J_Bip_C_UpperChest') refs.upperChest = obj;
      if (obj.name === 'J_Bip_C_Neck') refs.neck = obj;
      if (obj.name === 'J_Bip_C_Head') refs.head = obj;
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
            // Chocolate-brown hair (#4A352F / #40343A look under pastel lights)
            const hairMat = new THREE.MeshStandardMaterial({
              name: mat.name,
              map: baseMap,
              color: new THREE.Color('#5A3D36'),
              roughness: 0.6,
              metalness: 0.04,
              alphaTest: mat.name.includes('HairBack') ? 0.25 : 0.45,
              transparent: false,
              side: THREE.DoubleSide,
            });
            materialsToDispose.push(hairMat);
            mesh.material = hairMat;
          } else if (mat.name.includes('SKIN')) {
            const skinMat = new THREE.MeshStandardMaterial({
              name: mat.name,
              map: baseMap,
              color: new THREE.Color('#FFF8F3'),
              emissive: new THREE.Color('#FFE8DC'),
              emissiveIntensity: 0.24,
              roughness: 0.78,
              metalness: 0.0,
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

        // Collect ALL morph-enabled meshes/primitives without name filtering and recompile shader targets
        if (
          mesh.morphTargetDictionary &&
          mesh.morphTargetInfluences &&
          mesh.morphTargetInfluences.length > 0
        ) {
          mesh.updateMorphTargets();
          const finalMat = mesh.material;
          if (Array.isArray(finalMat)) {
            finalMat.forEach((m) => {
              m.needsUpdate = true;
            });
          } else if (finalMat) {
            finalMat.needsUpdate = true;
          }
          refs.morphMeshes.push(mesh);
        }
      }
    });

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
    onDiagnostics?.({ morphMeshCount: rig.morphMeshes.length, mouthValue: 0 });
  }, [rig.morphMeshes.length, onDiagnostics]);

  useEffect(() => {
    return () => {
      createdTextures.forEach((tex) => tex.dispose());
      createdMaterials.forEach((mat) => mat.dispose());
    };
  }, [createdTextures, createdMaterials]);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const clampedDelta = Math.min(delta, 0.05);

    // 1. Periodic natural eye blink (~every 3-5 seconds)
    const blink = blinkStateRef.current;
    let blinkWeight = 0;
    if (t >= blink.nextBlinkAt && blink.blinkProgress < 0) {
      blink.blinkProgress = 0;
    }
    if (blink.blinkProgress >= 0) {
      blink.blinkProgress += clampedDelta / 0.16;
      if (blink.blinkProgress >= 1) {
        blink.blinkProgress = -1;
        blink.nextBlinkAt = t + 3.0 + Math.random() * 2.0;
      } else {
        blinkWeight = Math.sin(blink.blinkProgress * Math.PI);
      }
    }

    // 2. Smooth state postures (VRM 0.x local forward is -Z: +rotX tilts head/gaze UP)
    let spineX = 0;
    let chestX = 0;
    let headX = 0;
    let headY = 0;
    let headZ = 0;
    let eyeX = 0;
    let eyeY = 0;

    if (enableIdleMotion) {
      chestX += Math.sin(t * 1.45) * 0.015;
      headY += Math.sin(t * 0.72) * 0.04;
      headZ += Math.sin(t * 0.55) * 0.02;
    }

    if (state === 'listening') {
      // Attentive slight forward lean & friendly head tilt
      spineX -= 0.045;
      chestX -= 0.03;
      headX -= 0.03;
      headZ -= 0.095;
      headY += 0.03;
    } else if (state === 'thinking') {
      // Thoughtful upward/side glance + pondering motion
      headX += 0.085;
      headY -= 0.14;
      headZ += 0.07;
      eyeX += 0.055;
      eyeY -= 0.06;
      if (enableIdleMotion) {
        headY += Math.sin(t * 1.15) * 0.03;
      }
    } else if (state === 'speaking') {
      chestX -= 0.02;
      // Subtle syllable-synced micro-nods even if idle motion is minimal
      headX += Math.sin(t * 10.5) * 0.022;
      if (enableIdleMotion) {
        headX += Math.sin(t * 3.4) * 0.024;
        headY += Math.sin(t * 1.8) * 0.055;
        headZ += Math.cos(t * 2.1) * 0.032;
      }
    }

    if (lookTarget) {
      headY += THREE.MathUtils.clamp(lookTarget.x * 0.14, -0.2, 0.2);
      headX += THREE.MathUtils.clamp(lookTarget.y * 0.1, -0.15, 0.15);
    }

    if (rig.spine) {
      rig.spine.rotation.x = THREE.MathUtils.damp(rig.spine.rotation.x, spineX, 5.5, clampedDelta);
    }
    if (rig.upperChest) {
      rig.upperChest.rotation.x = THREE.MathUtils.damp(rig.upperChest.rotation.x, chestX, 5.5, clampedDelta);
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

    const armBreath = enableIdleMotion ? Math.sin(t * 1.45) * 0.025 : 0;
    const armGesture = state === 'speaking' && enableIdleMotion ? Math.sin(t * 2.4) * 0.04 : 0;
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

    // 3. Facial morph targets: blinking, smile, and lip-sync vowel shapes
    const morphs = rig.morphMeshes;
    const explicitOpenness = Math.max(
      typeof mouthOpenness === 'number' ? THREE.MathUtils.clamp(mouthOpenness, 0, 1) : 0,
      typeof lipSyncFrame?.openness === 'number'
        ? THREE.MathUtils.clamp(lipSyncFrame.openness, 0, 1)
        : 0,
      THREE.MathUtils.clamp(audioLevel, 0, 1),
    );

    let mouthA = 0;
    let mouthO = 0;
    let mouthE = 0;
    let mouthI = 0;
    let mouthU = 0;

    if (state === 'speaking') {
      // High-visibility syllable cadence (0.85 - 1.0 peak) so mouth movement is unmistakable
      const syllablePulse = 0.5 + 0.5 * Math.sin(t * 14.0);
      const secondaryPulse = 0.5 + 0.5 * Math.sin(t * 9.0 + 1.35);
      const cadenceAmplitude = 0.72 + 0.28 * syllablePulse;
      const amplitude = Math.min(
        1.0,
        Math.max(
          cadenceAmplitude,
          explicitOpenness > 0.02 ? 0.6 + explicitOpenness * 0.4 : 0,
        ),
      );

      const viseme = lipSyncFrame?.viseme;
      if (viseme === 'oh') {
        mouthO = amplitude;
        mouthA = amplitude * 0.35 * syllablePulse;
        mouthU = amplitude * 0.25 * secondaryPulse;
      } else if (viseme === 'ee') {
        mouthE = amplitude * 0.96;
        mouthI = amplitude * 0.4 * secondaryPulse;
        mouthA = amplitude * 0.25 * syllablePulse;
      } else {
        const cycle = (t * 4.6) % 3;
        if (cycle < 1.2) {
          mouthA = amplitude;
          mouthO = amplitude * 0.28 * secondaryPulse;
        } else if (cycle < 2.1) {
          mouthO = amplitude * 0.95;
          mouthU = amplitude * 0.32 * syllablePulse;
        } else {
          mouthE = amplitude * 0.92;
          mouthA = amplitude * 0.35 * syllablePulse;
        }
      }
    }

    // Keep Fcl_MTH_Joy at 0 while speaking so it does not pull the lips shut against vowel shapes
    const smileJoy =
      state === 'speaking'
        ? 0
        : state === 'thinking'
          ? 0.04
          : expression === 'encouraging'
            ? 0.32
            : expression === 'warm' || state === 'idle' || state === 'listening'
              ? 0.22
              : 0.08;

    const browLift = state === 'listening' || expression === 'encouraging' ? 0.35 : 0.12;
    const thinkBrow = state === 'thinking' ? 0.25 : 0;

    setMorphWeight(morphs, 'Fcl_EYE_Close', blinkWeight, 24, clampedDelta);
    setMorphWeight(morphs, 'Fcl_MTH_Joy', smileJoy, 14, clampedDelta);
    setMorphWeight(morphs, 'Fcl_BRW_Fun', browLift, 7, clampedDelta);
    setMorphWeight(morphs, 'Fcl_BRW_Surprised', thinkBrow, 6, clampedDelta);
    setMorphWeight(morphs, 'Fcl_MTH_A', mouthA, 26, clampedDelta);
    setMorphWeight(morphs, 'Fcl_MTH_O', mouthO, 26, clampedDelta);
    setMorphWeight(morphs, 'Fcl_MTH_E', mouthE, 26, clampedDelta);
    setMorphWeight(morphs, 'Fcl_MTH_I', mouthI, 26, clampedDelta);
    setMorphWeight(morphs, 'Fcl_MTH_U', mouthU, 26, clampedDelta);

    if (onDiagnostics) {
      const activeMouth = Math.max(mouthA, mouthO, mouthE);
      if (
        t - diagRef.current.lastSentAt > 0.1 ||
        (activeMouth === 0 && diagRef.current.lastMouth !== 0)
      ) {
        diagRef.current.lastSentAt = t;
        diagRef.current.lastMouth = activeMouth;
        onDiagnostics({
          morphMeshCount: morphs.length,
          mouthValue: activeMouth,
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
 * with self-contained pastel studio lighting, periodic blinking, state postures, and Day-3 lip-sync hooks.
 */
export function AvatarThreeStage({
  state,
  expression = 'warm',
  personaMode = 'companion',
  audioLevel,
  mouthOpenness,
  lipSyncFrame,
  lookTarget,
  enableIdleMotion,
  onDiagnostics,
  fallback,
}: AvatarThreeStageProps) {
  const backdropClass =
    state === 'listening'
      ? 'from-[#FBF8F4] via-[#EEF6F0] to-[#DDEBE2]'
      : state === 'thinking'
        ? 'from-[#FBF8F4] via-[#F2ECFA] to-[#E8DDF7]'
        : state === 'speaking'
          ? 'from-[#FBF8F4] via-[#FAEDF2] to-[#F5DDE5]'
          : 'from-[#FBF8F4] via-[#F5EFF9] to-[#EDE4FA]';

  return (
    <WebGLErrorBoundary fallback={fallback}>
      <div
        className={`relative h-full w-full overflow-hidden rounded-[1.85rem] bg-gradient-to-b ${backdropClass} transition-colors duration-500`}
      >
        <Canvas
          shadows
          dpr={[1, 1.75]}
          camera={{ position: [0, 0.05, 0.88], fov: 35, near: 0.1, far: 25 }}
          gl={{ antialias: true, alpha: true }}
        >
          {/* Soft Pastel Three-Point Studio Lighting */}
          <ambientLight intensity={0.95} color="#FFF8F2" />
          <directionalLight
            position={[1.5, 2.2, 2.1]}
            intensity={1.15}
            color="#FFF4EA"
            castShadow
            shadow-mapSize-width={512}
            shadow-mapSize-height={512}
          />
          <directionalLight position={[-1.8, 1.0, 1.3]} intensity={0.6} color="#E8DDF7" />
          <directionalLight position={[0.2, 1.3, -1.8]} intensity={0.65} color="#F5DDE5" />

          {/* Self-contained procedural pastel studio environment (no external HDRI network calls) */}
          <Environment resolution={64}>
            <Lightformer
              form="rect"
              intensity={1.4}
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
              form="circle"
              intensity={0.85}
              color="#F5DDE5"
              position={[3, 1, -1]}
              scale={[3, 3, 1]}
              rotation={[0, -Math.PI / 2, 0]}
            />
          </Environment>

          <Suspense fallback={null}>
            <MickeyModel
              state={state}
              expression={expression}
              personaMode={personaMode}
              audioLevel={audioLevel}
              mouthOpenness={mouthOpenness}
              lipSyncFrame={lipSyncFrame}
              lookTarget={lookTarget}
              enableIdleMotion={enableIdleMotion}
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
