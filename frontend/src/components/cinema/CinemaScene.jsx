import { Suspense, useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { Canvas, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { useCinema, selectedSeatFor } from "@/store/cinema-store";
import { THEATRES } from "@/lib/theatre-config";
import { getSeats } from "@/lib/seat-geometry";
import { PRESETS, gpuInfo } from "@/lib/graphics";
import { engine } from "@/components/audio/AudioEngine";
import { RoomShell } from "./RoomShell";
import { TheatreDetails } from "./TheatreDetails";
import { CinemaSeats } from "./CinemaSeat";
import { ProjectionScreen } from "./ProjectionScreen";
import { SpeakerSystem } from "./SpeakerSystem";
import { TheatreLighting } from "./TheatreLighting";
import { Effects4DX } from "./Effects4DX";
import { CinemaCamera } from "./CinemaCamera";
import { AudienceMembers } from "./AudienceMembers";
import { PaperConfettiCelebration } from "./PaperConfettiCelebration";
import { CharacterAvatar } from "./CharacterAvatar";
import { SeatHighlightRing } from "./InteractiveSeatPrompt";
import { useCharacterController } from "@/hooks/useCharacterController";

export const rendererInfo = { geometries: 0, textures: 0, programs: 0, calls: 0 };

function InfoProbe() {
  const { gl } = useThree();
  useEffect(() => {
    const id = setInterval(() => {
      rendererInfo.geometries = gl.info.memory.geometries;
      rendererInfo.textures = gl.info.memory.textures;
      rendererInfo.programs = gl.info.programs?.length || 0;
      rendererInfo.calls = gl.info.render.calls;
    }, 1000);
    return () => clearInterval(id);
  }, [gl]);
  return null;
}

// The auditorium is static, so the shadow map is re-rendered only when the scene changes.
function ShadowRefresh({ deps }) {
  const { gl } = useThree();
  useEffect(() => {
    const id = setTimeout(() => { gl.shadowMap.needsUpdate = true; }, 300);
    return () => clearTimeout(id);
  }, [deps, gl]);
  return null;
}

function TheatreEnvironment({ theatre, quality, mode }) {
  const seats = getSeats(theatre.id);
  const seat = useCinema((s) => selectedSeatFor(s, theatre.id));

  // Initialize character navigation & collision controller for the theater
  useCharacterController(theatre);

  return (
    <group>
      <RoomShell theatre={theatre} />
      <TheatreDetails theatre={theatre} quality={quality} />
      <CinemaSeats theatre={theatre} seats={seats} segments={quality.segments} shadows={quality.shadows} highlightId={mode === "overview" ? seat.id : null} />
      <AudienceMembers theatre={theatre} seats={seats} currentSeatId={seat.id} />
      <PaperConfettiCelebration theatre={theatre} />
      <ProjectionScreen theatre={theatre} shadows={quality.shadows} shadowMap={quality.shadowMap} />
      <SpeakerSystem theatre={theatre} />
      <TheatreLighting theatre={theatre} />
      {theatre.effects && <Effects4DX theatre={theatre} quality={quality} />}
      <CharacterAvatar />
      <SeatHighlightRing />
    </group>
  );
}

export function WebGLFallback() {
  return (
    <div data-testid="webgl-fallback" className="absolute inset-0 flex items-center justify-center p-8 text-center bg-[#070709]">
      <div className="max-w-md">
        <p className="font-heading text-3xl uppercase tracking-wide text-gray-100">3D isn't available on this device</p>
        <p className="mt-3 text-sm text-gray-400">WebGL is disabled or unsupported in this browser. Enable hardware acceleration or try a recent Chrome, Edge, Firefox or Safari.</p>
      </div>
    </div>
  );
}

export function CinemaScene({ mode = "seated", theatreId: forced, listen = false, className = "" }) {
  const storeTheatre = useCinema((s) => s.theatreId);
  const theatre = THEATRES[forced || storeTheatre];
  const graphics = useCinema((s) => s.settings.graphics);
  const cameraMode = useCinema((s) => s.cameraMode);
  const seat = useCinema((s) => selectedSeatFor(s, theatre.id));
  const quality = PRESETS[graphics] || PRESETS.medium;
  const [dpr, setDpr] = useState(quality.dpr);
  useEffect(() => setDpr(quality.dpr), [quality.dpr]);
  useEffect(() => {
    if (listen) engine.setSpeakers(theatre.speakers);
  }, [listen, theatre]);
  const camMode = mode === "hero" ? "hero" : cameraMode;
  const glProps = useMemo(() => ({ antialias: quality.aa, powerPreference: "high-performance" }), [quality.aa]);
  if (!gpuInfo().webgl) return <WebGLFallback />;
  return (
    <div className={`absolute inset-0 ${className}`} data-testid={`cinema-canvas-${mode}`} data-theatre={theatre.id}>
      <Canvas
        key={`${quality.aa}-${quality.shadows}`}
        shadows={quality.shadows ? "soft" : false}
        dpr={dpr}
        gl={glProps}
        camera={{ fov: 52, near: 0.05, far: 300, position: seat.eye }}
        onCreated={({ gl }) => {
          gl.shadowMap.autoUpdate = false;
          gl.shadowMap.needsUpdate = true;
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
        }}
        style={{ touchAction: "none" }}
      >
        <color attach="background" args={["#020202"]} />
        <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.75, d - 0.25))} onIncline={() => setDpr((d) => Math.min(quality.dpr, d + 0.25))} />
        <Suspense fallback={null}>
          <TheatreEnvironment key={theatre.id} theatre={theatre} quality={quality} mode={camMode} />
        </Suspense>
        <CinemaCamera key={`cam-${theatre.id}-${camMode === "overview"}`} theatre={theatre} seat={seat} mode={camMode} listen={listen} />
        <InfoProbe />
        <ShadowRefresh deps={`${theatre.id}-${seat.id}-${camMode}`} />
      </Canvas>
    </div>
  );
}
