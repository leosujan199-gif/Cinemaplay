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

function ScreenMasking({ s }) {
  if (s.curveRadius) return null;
  const m = 0.35;
  const mat = <meshBasicMaterial color="#020202" />;
  return (
    <group position={[0, 0, 0.02]}>
      <mesh position={[0, s.height / 2 + m / 2, 0]}><boxGeometry args={[s.width + m * 2, m, 0.05]} />{mat}</mesh>
      <mesh position={[0, -s.height / 2 - m / 2, 0]}><boxGeometry args={[s.width + m * 2, m, 0.05]} />{mat}</mesh>
      <mesh position={[-s.width / 2 - m / 2, 0, 0]}><boxGeometry args={[m, s.height, 0.05]} />{mat}</mesh>
      <mesh position={[s.width / 2 + m / 2, 0, 0]}><boxGeometry args={[m, s.height, 0.05]} />{mat}</mesh>
    </group>
  );
}

export function ProjectionScreen({ theatre, shadows, shadowMap }) {
  const s = theatre.screen;
  const cy = s.bottom + s.height / 2;
  const source = useCinema((st) => st.source);
  const vw = useCinema((st) => st.playback.videoWidth);
  const vh = useCinema((st) => st.playback.videoHeight);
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
  const aspect = hasVideo ? vw / vh : embedded ? 16 / 9 : s.width / s.height;
  const [pw, ph] = fitAspect(s.width, s.height, aspect);
  const screenGeo = useMemo(() => makeScreenGeometry(s.width, s.height, s.curveRadius), [s]);
  const picGeo = useMemo(() => makeScreenGeometry(pw, ph, s.curveRadius), [pw, ph, s.curveRadius]);
  useEffect(() => () => texture?.dispose(), [texture]);
  useEffect(() => () => idle.dispose(), [idle]);
  useEffect(() => () => screenGeo.dispose(), [screenGeo]);
  useEffect(() => () => picGeo.dispose(), [picGeo]);

  // SCREEN / MOVIE LIGHT LAYER:
  // Subtle localized illumination around the screen itself:
  // SCREEN -> Stage, Curtains/perimeter, Front seats.
  // The existing ambient system remains untouched.
  const frontSeatsLight = useRef();
  const frontSeatsTarget = useMemo(() => new THREE.Object3D(), []);

  const stageLight = useRef();
  const stageTarget = useMemo(() => new THREE.Object3D(), []);

  const curtainLeft = useRef();
  const curtainRight = useRef();

  const lastFrame = useRef(-1);

  useFrame((_, dt) => {
    const v = getVideo();
    if (texture && v.readyState >= 2 && v.videoWidth && v.currentTime !== lastFrame.current) {
      lastFrame.current = v.currentTime;
      texture.needsUpdate = true;
    }

    // Periodic sampling: samples 32x18 every 750-1000ms (does NOT sample every frame)
    movieColorReaction.samplePeriodically(performance.now());
    // Smooth interpolation: damps color and luminance over time (no flashing)
    movieColorReaction.update(dt);

    const sState = useCinema.getState();
    const isReactionEnabled = sState.settings?.colorReaction !== false;
    const playing = sState.playback.status === "playing" || sState.playback.status === "buffering";
    const reaction = movieColorReaction.getState();

    // Localized screen light active during playback
    const active = isReactionEnabled && hasVideo && (playing || sState.playback.status === "paused") && reaction.active;

    // Color:
    // Bright/warm scene -> warm/bright color
    // Blue scene -> subtle blue color
    // Dark scene -> dark color
    const screenCol = active ? reaction.color : embedded ? new THREE.Color(0.35, 0.35, 0.38) : new THREE.Color(0.08, 0.08, 0.08);
    const lum = active ? reaction.luminance : embedded ? 0.25 : 0.03;

    // Bright movie scene: warm/bright light -> Stage, Curtains, Front seats
    // Dark movie scene: low light -> dark theater
    // Front seats subtle illumination (reaches front seats, falls off before back of house):
    const frontTarget = active ? Math.max(0.4, lum * lum * s.width * 24 + lum * 8) : (embedded ? 12 : 1.2);
    if (frontSeatsLight.current) {
      frontSeatsLight.current.color.copy(screenCol);
      frontSeatsLight.current.intensity = THREE.MathUtils.damp(frontSeatsLight.current.intensity, frontTarget, 2.2, dt);
    }

    // Stage subtle illumination (floor and apron directly below/in front of screen):
    const stageTargetInt = active ? Math.max(0.2, lum * lum * s.width * 14 + lum * 6) : (embedded ? 8 : 1.0);
    if (stageLight.current) {
      stageLight.current.color.copy(screenCol);
      stageLight.current.intensity = THREE.MathUtils.damp(stageLight.current.intensity, stageTargetInt, 2.2, dt);
    }

    // Curtains / proscenium subtle perimeter wash:
    const curtainTargetInt = active ? Math.max(0.1, lum * s.height * 1.8) : (embedded ? 2 : 0.3);
    if (curtainLeft.current) {
      curtainLeft.current.color.copy(screenCol);
      curtainLeft.current.intensity = THREE.MathUtils.damp(curtainLeft.current.intensity, curtainTargetInt, 2.2, dt);
    }
    if (curtainRight.current) {
      curtainRight.current.color.copy(screenCol);
      curtainRight.current.intensity = THREE.MathUtils.damp(curtainRight.current.intensity, curtainTargetInt, 2.2, dt);
    }
  });

  return (
    <group position={[0, cy, 0]}>
      <mesh geometry={screenGeo} receiveShadow>
        <meshStandardMaterial color="#9a9a9a" roughness={0.95} />
      </mesh>
      {(hasVideo || embedded) && (
        <mesh geometry={screenGeo} position={[0, 0, 0.008]}>
          <meshBasicMaterial color="#030303" />
        </mesh>
      )}
      {!embedded && (
        <mesh geometry={picGeo} position={[0, 0, 0.015]}>
          <meshBasicMaterial map={texture || idle} toneMapped={false} />
        </mesh>
      )}
      {embedded && <EmbedSurface source={source} width={pw} height={ph} zOffset={0.02} />}
      <ScreenMasking s={s} />

      {/* Target for front seats illumination */}
      <primitive object={frontSeatsTarget} position={[0, -cy + 0.8, theatre.seating.firstZ + 0.5]} />
      {/* Front seats light: reaches front seats only, fades out before middle/back rows */}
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

      {/* Target for stage floor / apron right in front of screen */}
      <primitive object={stageTarget} position={[0, -cy + 0.25, 1.4]} />
      {/* Stage light: subtle downward illumination onto stage */}
      <spotLight
        ref={stageLight}
        position={[0, -s.height / 2 + 0.4, 0.4]}
        target={stageTarget}
        angle={1.25}
        penumbra={0.9}
        distance={s.bottom + 3.5}
        decay={2.0}
        intensity={1}
      />

      {/* Curtain / proscenium border illumination flanking the screen */}
      <pointLight
        ref={curtainLeft}
        position={[-s.width / 2 + 0.2, 0, 0.25]}
        distance={s.height * 0.75}
        decay={2.0}
        intensity={0.3}
      />
      <pointLight
        ref={curtainRight}
        position={[s.width / 2 - 0.2, 0, 0.25]}
        distance={s.height * 0.75}
        decay={2.0}
        intensity={0.3}
      />
    </group>
  );
}
