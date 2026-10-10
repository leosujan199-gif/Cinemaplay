import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useCinema } from "@/store/cinema-store";
import { isActive } from "@/lib/effects";

export function effectiveHouse(s) {
  // If user explicitly turned lights on:
  if (s.lightsOn === true) return Math.max(0.95, s.houseLevel ?? 0.85);
  // If user explicitly turned lights off:
  if (s.lightsOn === false || s.lightsOff === true) return 0.03;

  // Default automatic cinema behavior: dim while playing
  const playing = s.playback.status === "playing" || s.playback.status === "buffering";
  return s.autoDim && playing ? (s.houseLevel ?? 0.8) * 0.15 : (s.houseLevel ?? 0.8);
}

// EXISTING AMBIENT SYSTEM: Untouched architectural ambient and house lighting
export function TheatreLighting({ theatre }) {
  const l = theatre.lighting;
  const { width: W, depth: D, height: H } = theatre.room;
  const hemi = useRef();
  const fills = useRef([]);
  const flash = useRef();
  const level = useRef(1);
  const accent = useCinema((s) => s.accent);
  const fillCount = Math.max(2, Math.min(4, l.sconceCount || 2));
  const fillColor = theatre.customLighting && accent ? accent : l.sconce;

  useFrame((_, dt) => {
    const s = useCinema.getState();
    level.current = THREE.MathUtils.damp(level.current, effectiveHouse(s), 2.8, dt);
    const v = level.current;
    if (hemi.current) hemi.current.intensity = l.ambientIntensity * (0.2 + v * 0.9);
    fills.current.forEach((p) => p && (p.intensity = v * W * 1.8));
    if (flash.current) {
      const on = s.theatreId === "4dx" && isActive(s.fxActive, "lights") && s.effects.lights && Math.random() > 0.55;
      flash.current.intensity = on ? 220 * s.effects.intensity : 0;
    }
  });

  return (
    <group>
      <hemisphereLight ref={hemi} args={[l.ambient, "#181414", l.ambientIntensity]} />
      {Array.from({ length: fillCount }).map((_, i) => {
        const z = 2 + ((i + 0.5) / fillCount) * (D - 3);
        return <pointLight key={i} ref={(r) => (fills.current[i] = r)} position={[0, H * 0.82, z]} color={fillColor} distance={W * 1.6} decay={1.6} />;
      })}
      {theatre.id === "4dx" && <pointLight ref={flash} position={[0, H - 0.5, 4]} color="#dfeaff" distance={40} decay={1.2} intensity={0} />}
    </group>
  );
}


