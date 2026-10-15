import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useCinema } from "@/store/cinema-store";
import { getVideo } from "@/lib/video-element";
import { makeScreenGeometry, fitAspect } from "@/lib/screen-geometry";
import { idleScreenTexture } from "@/lib/textures";
import { BRAND } from "@/lib/brand";
import { EmbedSurface } from "./EmbedSurface";
import { movieColorReaction } from "@/lib/movie-color-reaction";
import { ProjectorBoothBeam } from "./ProjectorBoothBeam";

/**
 * Dynamic dark velvet aspect-ratio masking curtains that frame the active movie picture.
 */
function VelvetAspectMasking({ screenWidth, screenHeight, picWidth, picHeight }) {
  const m = 0.45;
  const borderX = Math.max(0, (screenWidth - picWidth) / 2);
  const borderY = Math.max(0, (screenHeight - picHeight) / 2);

  return (
    <group position={[0, 0, 0.022]}>
      {/* Top Black Velvet Mask */}
      {borderY > 0.02 && (
        <mesh position={[0, screenHeight / 2 - borderY / 2, 0]}>
          <boxGeometry args={[screenWidth + m * 2, borderY, 0.05]} />
          <meshStandardMaterial color="#050505" roughness={0.98} />
        </mesh>
      )}
      {/* Bottom Black Velvet Mask */}
      {borderY > 0.02 && (
        <mesh position={[0, -screenHeight / 2 + borderY / 2, 0]}>
          <boxGeometry args={[screenWidth + m * 2, borderY, 0.05]} />
          <meshStandardMaterial color="#050505" roughness={0.98} />
        </mesh>
      )}
      {/* Left Black Velvet Mask */}
      {borderX > 0.02 && (
        <mesh position={[-screenWidth / 2 + borderX / 2, 0, 0]}>
          <boxGeometry args={[borderX, screenHeight, 0.05]} />
          <meshStandardMaterial color="#050505" roughness={0.98} />
        </mesh>
      )}
      {/* Right Black Velvet Mask */}
      {borderX > 0.02 && (
        <mesh position={[screenWidth / 2 - borderX / 2, 0, 0]}>
          <boxGeometry args={[borderX, screenHeight, 0.05]} />
          <meshStandardMaterial color="#050505" roughness={0.98} />
        </mesh>
      )}
    </group>
  );
}

export function ProjectionScreen({ theatre, shadows, shadowMap }) {
  const baseScreen = theatre.screen;
  const { width: W, depth: D, height: H } = theatre.room;
  const source = useCinema((st) => st.source);
  const vw = useCinema((st) => st.playback.videoWidth);
  const vh = useCinema((st) => st.playback.videoHeight);
  const screenConfig = useCinema((st) => st.screenConfig || {});
  const immersion = useCinema((st) => st.immersion || {});

  // Screen scale & position customizations
  const scale = screenConfig.scale || 1.0;
  const screenZ = screenConfig.distance || 0.0;
  const effWidth = baseScreen.width * scale;
  const effHeight = baseScreen.height * scale;
  const cy = baseScreen.bottom + effHeight / 2;

  const embedded = source?.kind === "youtube" || source?.kind === "vimeo";
  const hasVideo = (source?.kind === "file" || source?.kind === "direct") && vw > 0;

  const texture = useMemo(() => {
    if (!hasVideo) return null;
    const t = new THREE.VideoTexture(getVideo());
    t.colorSpace = THREE.SRGBColorSpace;
    t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasVideo, vw, vh, source?.key]);

  const idle = useMemo(() => idleScreenTexture(BRAND.name, "Load a film to begin the screening"), []);

  // Determine aspect ratio with masking preset support
  const aspect = useMemo(() => {
    const mask = screenConfig.aspectMask || "auto";
    if (mask === "16:9") return 16 / 9;
    if (mask === "1.85:1") return 1.85;
    if (mask === "2.39:1") return 2.39;
    return hasVideo ? vw / vh : embedded ? 16 / 9 : effWidth / effHeight;
  }, [hasVideo, vw, vh, embedded, effWidth, effHeight, screenConfig.aspectMask]);

  const [pw, ph] = fitAspect(effWidth, effHeight, aspect);
  const curveRadius = screenConfig.curvature ? effWidth / (2 * Math.sin(screenConfig.curvature)) : baseScreen.curveRadius;

  const screenGeo = useMemo(() => makeScreenGeometry(effWidth, effHeight, curveRadius), [effWidth, effHeight, curveRadius]);
  const picGeo = useMemo(() => makeScreenGeometry(pw, ph, curveRadius), [pw, ph, curveRadius]);

  useEffect(() => () => texture?.dispose(), [texture]);
  useEffect(() => () => idle.dispose(), [idle]);
  useEffect(() => () => screenGeo.dispose(), [screenGeo]);
  useEffect(() => () => picGeo.dispose(), [picGeo]);

  // Real-Time Dynamic Screen Bounce Lighting Refs:
  const frontSeatsLight = useRef();
  const frontSeatsTarget = useMemo(() => new THREE.Object3D(), []);

  const stageLight = useRef();
  const stageTarget = useMemo(() => new THREE.Object3D(), []);

  const curtainLeft = useRef();
  const curtainRight = useRef();

  const leftWallBounce = useRef();
  const rightWallBounce = useRef();
  const ceilingBounce = useRef();

  const lastFrame = useRef(-1);

  useFrame((_, dt) => {
    const v = getVideo();
    if (texture && v.readyState >= 2 && v.videoWidth && v.currentTime !== lastFrame.current) {
      lastFrame.current = v.currentTime;
      texture.needsUpdate = true;
    }

    // Sample video throttled at 15-20Hz (~60ms)
    movieColorReaction.samplePeriodically(performance.now());
    // Damps color and luminance over time directly on Three.js objects (no React re-renders)
    movieColorReaction.update(dt);

    const sState = useCinema.getState();
    const isReactionEnabled = sState.settings?.colorReaction !== false;
    const bounceMultiplier = (sState.settings?.screenBounceIntensity ?? 1.0) * (sState.lightingConfig?.wallSeatBounceIntensity ?? 1.0);
    const playing = sState.playback.status === "playing" || sState.playback.status === "buffering";
    const reaction = movieColorReaction.getState();

    const active = isReactionEnabled && hasVideo && (playing || sState.playback.status === "paused") && reaction.active;

    const screenCol = active ? reaction.color : embedded ? new THREE.Color(0.35, 0.35, 0.38) : new THREE.Color(0.08, 0.08, 0.08);
    const lum = active ? reaction.luminance : embedded ? 0.25 : 0.03;

    // 1. Front Seats Illumination (reaches front seating rows, falls off before middle/back)
    const frontTarget = (active ? Math.max(0.4, lum * lum * effWidth * 24 + lum * 8) : (embedded ? 12 : 1.2)) * bounceMultiplier;
    if (frontSeatsLight.current) {
      frontSeatsLight.current.color.copy(screenCol);
      frontSeatsLight.current.intensity = THREE.MathUtils.damp(frontSeatsLight.current.intensity, frontTarget, 2.2, dt);
    }

    // 2. Stage Floor & Apron Illumination
    const stageTargetInt = (active ? Math.max(0.2, lum * lum * effWidth * 14 + lum * 6) : (embedded ? 8 : 1.0)) * bounceMultiplier;
    if (stageLight.current) {
      stageLight.current.color.copy(screenCol);
      stageLight.current.intensity = THREE.MathUtils.damp(stageLight.current.intensity, stageTargetInt, 2.2, dt);
    }

    // 3. Proscenium Curtains Perimeter Wash
    const curtainTargetInt = (active ? Math.max(0.1, lum * effHeight * 1.8) : (embedded ? 2 : 0.3)) * bounceMultiplier;
    if (curtainLeft.current) {
      curtainLeft.current.color.copy(active && reaction.leftWallColor ? reaction.leftWallColor : screenCol);
      curtainLeft.current.intensity = THREE.MathUtils.damp(curtainLeft.current.intensity, curtainTargetInt, 2.2, dt);
    }
    if (curtainRight.current) {
      curtainRight.current.color.copy(active && reaction.rightWallColor ? reaction.rightWallColor : screenCol);
      curtainRight.current.intensity = THREE.MathUtils.damp(curtainRight.current.intensity, curtainTargetInt, 2.2, dt);
    }

    // 4. Real-Time Left Wall Bounce (Synchronous Left Scene Color)
    const wallTargetInt = (active ? Math.max(0.1, lum * effHeight * 2.6 + 0.35) : 0.05) * bounceMultiplier;
    if (leftWallBounce.current) {
      leftWallBounce.current.color.copy(active && reaction.leftWallColor ? reaction.leftWallColor : screenCol);
      leftWallBounce.current.intensity = THREE.MathUtils.damp(leftWallBounce.current.intensity, wallTargetInt, 2.2, dt);
    }

    // 5. Real-Time Right Wall Bounce (Synchronous Right Scene Color)
    if (rightWallBounce.current) {
      rightWallBounce.current.color.copy(active && reaction.rightWallColor ? reaction.rightWallColor : screenCol);
      rightWallBounce.current.intensity = THREE.MathUtils.damp(rightWallBounce.current.intensity, wallTargetInt, 2.2, dt);
    }

    // 6. Real-Time Ceiling Bounce (Synchronous Top Scene Color)
    const ceilTargetInt = (active ? Math.max(0.1, lum * effWidth * 1.5 + 0.3) : 0.05) * bounceMultiplier;
    if (ceilingBounce.current) {
      ceilingBounce.current.color.copy(active && reaction.ceilingColor ? reaction.ceilingColor : screenCol);
      ceilingBounce.current.intensity = THREE.MathUtils.damp(ceilingBounce.current.intensity, ceilTargetInt, 2.2, dt);
    }
  });

  return (
    <group position={[0, cy, screenZ]}>
      {/* Screen Frame & White Surface */}
      <mesh geometry={screenGeo} receiveShadow>
        <meshStandardMaterial color="#9a9a9a" roughness={0.95} />
      </mesh>

      {(hasVideo || embedded) && (
        <mesh geometry={screenGeo} position={[0, 0, 0.008]}>
          <meshBasicMaterial color="#030303" />
        </mesh>
      )}

      {/* Main Video Picture Surface */}
      {!embedded && (
        <mesh geometry={picGeo} position={[0, 0, 0.015]}>
          <meshBasicMaterial map={texture || idle} toneMapped={false} />
        </mesh>
      )}

      {embedded && <EmbedSurface source={source} width={pw} height={ph} zOffset={0.02} />}

      {/* Dynamic Dark Velvet Aspect-Ratio Masking */}
      <VelvetAspectMasking
        screenWidth={effWidth}
        screenHeight={effHeight}
        picWidth={pw}
        picHeight={ph}
      />

      {/* Projector Booth Light Beam */}
      {immersion.projectorBeam !== false && (
        <ProjectorBoothBeam
          theatre={theatre}
          screenWidth={effWidth}
          screenHeight={effHeight}
          screenZ={screenZ}
        />
      )}

      {/* Front Seats Illumination */}
      <primitive object={frontSeatsTarget} position={[0, -cy + 0.8, theatre.seating.firstZ + 0.5]} />
      <spotLight
        ref={frontSeatsLight}
        position={[0, 0, 0.5]}
        target={frontSeatsTarget}
        angle={1.1}
        penumbra={0.95}
        distance={theatre.seating.firstZ + 3.0}
        decay={1.8}
        intensity={2}
        castShadow={shadows}
        shadow-mapSize={[shadowMap, shadowMap]}
        shadow-bias={-0.0008}
      />

      {/* Stage Floor Illumination */}
      <primitive object={stageTarget} position={[0, -cy + 0.25, 1.4]} />
      <spotLight
        ref={stageLight}
        position={[0, -effHeight / 2 + 0.4, 0.4]}
        target={stageTarget}
        angle={1.25}
        penumbra={0.9}
        distance={baseScreen.bottom + 3.5}
        decay={2.0}
        intensity={1}
      />

      {/* Curtain / Proscenium Border Illumination */}
      <pointLight
        ref={curtainLeft}
        position={[-effWidth / 2 + 0.2, 0, 0.25]}
        distance={effHeight * 0.75}
        decay={2.0}
        intensity={0.3}
      />
      <pointLight
        ref={curtainRight}
        position={[effWidth / 2 - 0.2, 0, 0.25]}
        distance={effHeight * 0.75}
        decay={2.0}
        intensity={0.3}
      />

      {/* Dynamic Left Wall Bounce Light */}
      <pointLight
        ref={leftWallBounce}
        position={[-W / 2 + 0.8, H * 0.35, D * 0.25]}
        distance={W * 0.85}
        decay={1.8}
        intensity={0.2}
      />

      {/* Dynamic Right Wall Bounce Light */}
      <pointLight
        ref={rightWallBounce}
        position={[W / 2 - 0.8, H * 0.35, D * 0.25]}
        distance={W * 0.85}
        decay={1.8}
        intensity={0.2}
      />

      {/* Dynamic Ceiling Bounce Light */}
      <pointLight
        ref={ceilingBounce}
        position={[0, H * 0.82, D * 0.2]}
        distance={H * 1.3}
        decay={1.85}
        intensity={0.2}
      />
    </group>
  );
}
