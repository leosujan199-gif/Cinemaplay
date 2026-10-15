import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useCinema } from "@/store/cinema-store";
import { isActive } from "@/lib/effects";

export function effectiveHouse(s) {
  // Explicit user override
  if (s.lightsOn === true) return Math.max(0.95, s.lightingConfig?.preShowBrightness ?? 0.95);
  if (s.lightsOn === false || s.lightsOff === true) return s.lightingConfig?.movieHouseLights ?? 0.03;

  const status = s.playback?.status || "idle";
  const playing = status === "playing" || status === "buffering";
  const paused = status === "paused";
  const smartIntermission = s.lightingConfig?.smartIntermission !== false;
  const preShow = s.lightingConfig?.preShowBrightness ?? 0.95;
  const movieLevel = s.lightingConfig?.movieHouseLights ?? 0.03;

  // 1. Movie playing: smoothly dim to cinema darkness
  if (playing) {
    return movieLevel;
  }

  // 2. Smart Intermission: paused video softly brings warm house lights back up to ~38%
  if (paused && smartIntermission) {
    return 0.38;
  }

  // 3. Pre-Movie / Lobby / Exploration State: Brightly and warmly lit (85-100%)
  return preShow;
}

export function TheatreLighting({ theatre }) {
  const l = theatre.lighting;
  const { width: W, depth: D, height: H } = theatre.room;
  const hemi = useRef();
  const fills = useRef([]);
  const ceilingDownlights = useRef([]);
  const flash = useRef();
  const level = useRef(0.95);
  const accent = useCinema((s) => s.accent);
  const fillCount = Math.max(2, Math.min(4, l.sconceCount || 2));
  const fillColor = theatre.customLighting && accent ? accent : l.sconce;

  useFrame((_, dt) => {
    const s = useCinema.getState();
    const target = effectiveHouse(s);

    // Smooth cinematic 3-4s fade between pre-movie and playback
    level.current = THREE.MathUtils.damp(level.current, target, 0.85, dt);
    const v = level.current;

    // Architectural ambient & ceiling downlight intensities
    if (hemi.current) hemi.current.intensity = l.ambientIntensity * (0.15 + v * 1.05);

    // Wall sconces
    fills.current.forEach((p) => {
      if (p) p.intensity = v * W * 1.75;
    });

    // Overhead ceiling downlights (bright pre-show auditorium illumination)
    ceilingDownlights.current.forEach((p) => {
      if (p) p.intensity = v * 14.0;
    });

    // 4DX strobe effect
    if (flash.current) {
      const on = s.theatreId === "4dx" && isActive(s.fxActive, "lights") && s.effects.lights && Math.random() > 0.55;
      flash.current.intensity = on ? 220 * s.effects.intensity : 0;
    }
  });

  return (
    <group>
      {/* Warm Ambient Fill */}
      <hemisphereLight ref={hemi} args={[l.ambient, "#141010", l.ambientIntensity]} />

      {/* Warm Wall Sconces flanking auditorium */}
      {Array.from({ length: fillCount }).map((_, i) => {
        const z = 2 + ((i + 0.5) / fillCount) * (D - 3);
        return (
          <pointLight
            key={`sconce-${i}`}
            ref={(r) => (fills.current[i] = r)}
            position={[0, H * 0.82, z]}
            color={fillColor}
            distance={W * 1.6}
            decay={1.6}
            intensity={W * 1.75}
          />
        );
      })}

      {/* Overhead Ceiling Downlights for Bright Pre-Movie Auditorium */}
      {Array.from({ length: 3 }).map((_, i) => {
        const z = 4 + i * (D * 0.28);
        return (
          <pointLight
            key={`downlight-${i}`}
            ref={(r) => (ceilingDownlights.current[i] = r)}
            position={[0, H - 0.4, z]}
            color="#ffe2ba"
            distance={H * 1.8}
            decay={1.8}
            intensity={14.0}
          />
        );
      })}

      {theatre.id === "4dx" && (
        <pointLight ref={flash} position={[0, H - 0.5, 4]} color="#dfeaff" distance={40} decay={1.2} intensity={0} />
      )}
    </group>
  );
}
