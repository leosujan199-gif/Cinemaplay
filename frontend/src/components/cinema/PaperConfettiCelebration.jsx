import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useCinema } from "@/store/cinema-store";

const CONFETTI_COUNT = 650;

const FESTIVE_PALETTE = [
  "#F59E0B", // Cinema gold
  "#FBBF24", // Warm gold
  "#FFFFFF", // Ticker-tape white
  "#F1F5F9", // Bright paper white
  "#EF4444", // Cinema crimson
  "#DC2626", // Red carpet
  "#3B82F6", // Royal blue
  "#60A5FA", // Sky blue
  "#10B981", // Emerald green
  "#34D399", // Mint green
  "#EC4899", // Festive magenta
  "#FACC15", // Bright yellow
];

export function PaperConfettiCelebration({ theatre }) {
  const celebrating = useCinema((s) => s.celebrating);
  const celebrationNonce = useCinema((s) => s.celebrationNonce);

  const meshRef = useRef();

  // Particle state buffers (fixed typed arrays for zero GC)
  const particles = useMemo(() => {
    return {
      pos: new Float32Array(CONFETTI_COUNT * 3),
      vel: new Float32Array(CONFETTI_COUNT * 3),
      rot: new Float32Array(CONFETTI_COUNT * 3),
      spin: new Float32Array(CONFETTI_COUNT * 3),
      baseScale: new Float32Array(CONFETTI_COUNT * 3),
      flutterPhase: new Float32Array(CONFETTI_COUNT),
      landed: new Uint8Array(CONFETTI_COUNT),
      active: false,
      elapsed: 0,
    };
  }, []);

  // Geometry: lightweight double-sided quad
  const geometry = useMemo(() => {
    return new THREE.PlaneGeometry(0.12, 0.08);
  }, []);

  // Material: double-sided standard paper material responding to theater lighting
  const material = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide,
      roughness: 0.65,
      metalness: 0.15,
      shadowSide: THREE.DoubleSide,
    });
  }, []);

  // Scratch objects for zero per-frame object allocation
  const scratch = useMemo(() => ({
    obj: new THREE.Object3D(),
    color: new THREE.Color(),
  }), []);

  // Setup random festive colors and initial base scale variation
  useLayoutEffect(() => {
    if (!meshRef.current) return;
    const { obj, color } = scratch;

    for (let i = 0; i < CONFETTI_COUNT; i++) {
      // Pick random festive color
      const hex = FESTIVE_PALETTE[Math.floor(Math.random() * FESTIVE_PALETTE.length)];
      color.set(hex);
      meshRef.current.setColorAt(i, color);

      // Random aspect ratio: mix of square scraps and ribbon strips
      const isRibbon = Math.random() < 0.35;
      const sx = isRibbon ? 0.6 + Math.random() * 0.4 : 0.8 + Math.random() * 0.5;
      const sy = isRibbon ? 1.4 + Math.random() * 0.8 : 0.8 + Math.random() * 0.5;
      const sz = 1.0;

      particles.baseScale[i * 3 + 0] = sx;
      particles.baseScale[i * 3 + 1] = sy;
      particles.baseScale[i * 3 + 2] = sz;

      particles.flutterPhase[i] = Math.random() * Math.PI * 2;

      // Initially place off-screen / scaled to 0
      obj.position.set(0, -100, 0);
      obj.scale.set(0, 0, 0);
      obj.updateMatrix();
      meshRef.current.setMatrixAt(i, obj.matrix);
    }

    if (meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true;
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
    meshRef.current.visible = false;
  }, [particles, scratch]);

  // Compute floor height at given Z inside theater seating tiers
  const getFloorY = (z) => {
    const st = theatre.seating;
    if (!st) return 0;
    const row = Math.max(0, Math.min(st.rows - 1, (z - st.firstZ) / st.rowSpacing));
    return row * st.rise;
  };

  // Launch confetti burst on celebration trigger
  useEffect(() => {
    if (!celebrating && celebrationNonce === 0) return;

    const st = theatre.seating;
    const room = theatre.room;
    const W = room.width;
    const D = room.depth;
    const firstZ = st?.firstZ || 6;
    const lastZ = D - 1.2;

    const lateralSpread = Math.min(W * 0.40, 6.5);

    // Initialize all particles above audience seating rows
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      const idx = i * 3;

      // Spawn position across audience seating area
      const x = (Math.random() - 0.5) * 2 * lateralSpread;
      const z = firstZ + Math.random() * (lastZ - firstZ);
      const floor = getFloorY(z);
      // Spawn at spectator shoulder / raised hand height (0.9m - 1.6m above tier floor)
      const y = floor + 0.9 + Math.random() * 0.7;

      particles.pos[idx + 0] = x;
      particles.pos[idx + 1] = y;
      particles.pos[idx + 2] = z;

      // Launch velocity: high upward toss + outward spread
      const tossPower = 4.5 + Math.random() * 4.2; // 4.5 - 8.7 m/s upward
      const tossAngle = (Math.random() - 0.5) * Math.PI * 0.5; // lateral fan
      particles.vel[idx + 0] = Math.sin(tossAngle) * (1.8 + Math.random() * 2.2);
      particles.vel[idx + 1] = tossPower;
      // Z velocity: slight forward/rear drift, kept strictly away from movie screen
      particles.vel[idx + 2] = (Math.random() - 0.35) * 2.2;

      // Random tumbling angles and rotation velocity (spin)
      particles.rot[idx + 0] = Math.random() * Math.PI * 2;
      particles.rot[idx + 1] = Math.random() * Math.PI * 2;
      particles.rot[idx + 2] = Math.random() * Math.PI * 2;

      particles.spin[idx + 0] = (Math.random() - 0.5) * 16;
      particles.spin[idx + 1] = (Math.random() - 0.5) * 16;
      particles.spin[idx + 2] = (Math.random() - 0.5) * 16;

      particles.landed[i] = 0;
    }

    particles.active = true;
    particles.elapsed = 0;

    if (meshRef.current) {
      meshRef.current.visible = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [celebrating, celebrationNonce, theatre]);

  // Physics animation loop using delta time
  useFrame((state, delta) => {
    if (!particles.active || !meshRef.current) return;

    const dt = Math.min(delta, 0.08); // protect against huge lag spikes
    particles.elapsed += dt;

    const totalDuration = 7.8;
    const fadeStart = 5.6;

    // Gradual cleanup after duration ends
    if (particles.elapsed >= totalDuration) {
      particles.active = false;
      meshRef.current.visible = false;
      return;
    }

    const { obj } = scratch;
    const time = state.clock.getElapsedTime();
    const st = theatre.seating;
    const minZ = (st?.firstZ || 6) - 0.5; // strictly keep particles behind front row to never obscure screen
    const ceilY = theatre.room.height - 0.3;

    // Scale fade multiplier near end of celebration
    const scaleMul = particles.elapsed > fadeStart
      ? Math.max(0, (totalDuration - particles.elapsed) / (totalDuration - fadeStart))
      : 1.0;

    for (let i = 0; i < CONFETTI_COUNT; i++) {
      const idx = i * 3;

      if (!particles.landed[i]) {
        // Gravity: gentle paper acceleration (-5.2 m/s^2)
        particles.vel[idx + 1] -= 5.2 * dt;

        // Air drag: exponential decay on velocity
        const drag = Math.pow(0.965, dt * 60);
        particles.vel[idx + 0] *= drag;
        particles.vel[idx + 2] *= drag;

        // Terminal fall velocity clamp (fluttering paper falls gracefully, max -2.2 m/s)
        if (particles.vel[idx + 1] < -2.2) {
          particles.vel[idx + 1] = -2.2;
        }

        // Horizontal flutter drift (aerodynamic leaf-wobble effect)
        const phase = particles.flutterPhase[i];
        const flutter = Math.sin(time * 5.5 + phase) * 0.45 * dt;

        // Update positions
        particles.pos[idx + 0] += particles.vel[idx + 0] * dt + flutter;
        particles.pos[idx + 1] += particles.vel[idx + 1] * dt;
        particles.pos[idx + 2] += particles.vel[idx + 2] * dt;

        // Keep inside theater bounds and prevent particles from floating into the projection screen
        if (particles.pos[idx + 2] < minZ) {
          particles.pos[idx + 2] = minZ;
          particles.vel[idx + 2] = Math.abs(particles.vel[idx + 2]) * 0.5;
        }
        if (particles.pos[idx + 1] > ceilY) {
          particles.pos[idx + 1] = ceilY;
          particles.vel[idx + 1] = -0.5;
        }

        // Tumbling rotation
        particles.rot[idx + 0] += particles.spin[idx + 0] * dt;
        particles.rot[idx + 1] += particles.spin[idx + 1] * dt;
        particles.rot[idx + 2] += particles.spin[idx + 2] * dt;

        // Floor / seating landing detection
        const floorY = getFloorY(particles.pos[idx + 2]);
        if (particles.pos[idx + 1] <= floorY + 0.05) {
          particles.pos[idx + 1] = floorY + 0.05;
          particles.landed[i] = 1;
          particles.vel[idx + 0] = 0;
          particles.vel[idx + 1] = 0;
          particles.vel[idx + 2] = 0;
          // Flatten paper slightly on floor
          particles.rot[idx + 0] = Math.PI * 0.5 + (Math.random() - 0.5) * 0.3;
        }
      }

      // Update instance transform
      const px = particles.pos[idx + 0];
      const py = particles.pos[idx + 1];
      const pz = particles.pos[idx + 2];

      const sx = particles.baseScale[idx + 0] * scaleMul;
      const sy = particles.baseScale[idx + 1] * scaleMul;
      const sz = particles.baseScale[idx + 2] * scaleMul;

      obj.position.set(px, py, pz);
      obj.rotation.set(particles.rot[idx + 0], particles.rot[idx + 1], particles.rot[idx + 2]);
      obj.scale.set(sx, sy, sz);
      obj.updateMatrix();

      meshRef.current.setMatrixAt(i, obj.matrix);
    }

    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, CONFETTI_COUNT]}
      name="paper-confetti-celebration"
      frustumCulled={false}
      raycast={() => null}
      castShadow
    />
  );
}
