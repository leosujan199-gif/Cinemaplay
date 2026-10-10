import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useCinema } from "@/store/cinema-store";
import { isActive } from "@/lib/effects";
import { softDotTexture } from "@/lib/textures";

function Particles({ count, box, size, color, update, visible }) {
  const ref = useRef();
  const { geo, data } = useMemo(() => {
    const p = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      p[i * 3] = box[0][0] + Math.random() * (box[1][0] - box[0][0]);
      p[i * 3 + 1] = box[0][1] + Math.random() * (box[1][1] - box[0][1]);
      p[i * 3 + 2] = box[0][2] + Math.random() * (box[1][2] - box[0][2]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return { geo: g, data: p };
  }, [count, box]);
  const tex = useMemo(() => softDotTexture(), []);
  useEffect(() => () => { geo.dispose(); tex.dispose(); }, [geo, tex]);
  useFrame((_, dt) => {
    const v = visible();
    ref.current.material.opacity = THREE.MathUtils.damp(ref.current.material.opacity, v, 3, dt);
    ref.current.visible = ref.current.material.opacity > 0.01;
    if (!ref.current.visible) return;
    update(data, dt, box);
    geo.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial map={tex} size={size} color={color} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} sizeAttenuation />
    </points>
  );
}

// Simulated 4DX effects (visual only). Seat motion/vibration is applied to the camera in CinemaCamera.
export function Effects4DX({ theatre, quality }) {
  const { width: W, depth: D } = theatre.room;
  const box = useMemo(() => [[-W / 2, 0.2, 1], [W / 2, 3.2, D - 1]], [W, D]);
  const windBox = useMemo(() => [[-W / 3, 0.8, 0], [W / 3, 4.5, D]], [W, D]);
  const fogOn = () => {
    const s = useCinema.getState();
    return s.effects.enabled && s.effects.fog ? 0.12 * s.effects.intensity + 0.04 : 0;
  };
  const windOn = () => {
    const s = useCinema.getState();
    return s.effects.enabled && s.effects.wind && isActive(s.fxActive, "wind") ? 0.7 : 0;
  };
  const drift = (p, dt) => {
    for (let i = 0; i < p.length; i += 3) {
      p[i] += Math.sin(p[i + 2] + performance.now() * 0.0002) * dt * 0.08;
      p[i + 2] += dt * 0.05;
      if (p[i + 2] > box[1][2]) p[i + 2] = box[0][2];
    }
  };
  const blow = (p, dt, b) => {
    for (let i = 0; i < p.length; i += 3) {
      p[i + 2] += dt * 9;
      if (p[i + 2] > b[1][2]) p[i + 2] = b[0][2];
    }
  };
  return (
    <group>
      <Particles count={Math.round(quality.particles * 0.6)} box={box} size={1.6} color="#9fb4cc" update={drift} visible={fogOn} />
      <Particles count={Math.round(quality.particles * 0.4)} box={windBox} size={0.06} color="#ffffff" update={blow} visible={windOn} />
    </group>
  );
}
