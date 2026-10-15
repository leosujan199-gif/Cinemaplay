import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useCinema } from "@/store/cinema-store";
import { movieColorReaction } from "@/lib/movie-color-reaction";

/**
 * Translucent volumetric dust light beam projecting from the rear projector booth
 * window onto the movie screen, tinted dynamically by the video's dominant color.
 */
export function ProjectorBoothBeam({ theatre, screenWidth, screenHeight, screenZ }) {
  const meshRef = useRef();
  const matRef = useRef();
  const { width: W, depth: D, height: H } = theatre.room;
  const s = theatre.screen;
  const cy = s.bottom + screenHeight / 2;

  // Projector window origin at top-rear of auditorium
  const projOrigin = useMemo(() => new THREE.Vector3(0, H - 0.75, D - 0.35), [H, D]);
  const screenTarget = useMemo(() => new THREE.Vector3(0, cy, screenZ), [cy, screenZ]);

  // Build a tapered pyramid geometry from projector aperture to screen
  const beamGeometry = useMemo(() => {
    const geo = new THREE.CylinderGeometry(
      Math.max(screenWidth, screenHeight) * 0.58, // Bottom radius (screen side)
      0.14,                                       // Top radius (aperture side)
      projOrigin.distanceTo(screenTarget),        // Height
      16,                                         // Radial segments
      1,                                          // Height segments
      true                                        // Open-ended
    );

    // Rotate so cylinder axis points down -Z
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, [screenWidth, screenHeight, projOrigin, screenTarget]);

  useFrame((state, dt) => {
    if (!matRef.current || !meshRef.current) return;
    const sState = useCinema.getState();
    const playing = sState.playback.status === "playing" || sState.playback.status === "buffering";
    const reaction = movieColorReaction.getState();
    const lum = reaction.active && playing ? reaction.luminance : 0.08;

    // Orient beam from projector origin towards screen center
    const dir = screenTarget.clone().sub(projOrigin);
    const midPoint = projOrigin.clone().add(screenTarget).multiplyScalar(0.5);
    meshRef.current.position.copy(midPoint);
    meshRef.current.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());

    // Color and dynamic flicker
    const targetColor = reaction.active && playing ? reaction.color : new THREE.Color(0.8, 0.85, 0.95);
    matRef.current.color.lerp(targetColor, THREE.MathUtils.damp(0, 1, 2.5, dt));

    // Subtle atmospheric dust flicker
    const flicker = 1.0 + Math.sin(state.clock.elapsedTime * 6.5) * 0.04;
    const targetOpacity = playing ? Math.min(0.18, Math.max(0.04, lum * 0.22)) * flicker : 0.02;
    matRef.current.opacity = THREE.MathUtils.damp(matRef.current.opacity, targetOpacity, 2.0, dt);
  });

  return (
    <mesh ref={meshRef} geometry={beamGeometry}>
      <meshBasicMaterial
        ref={matRef}
        color="#ffffff"
        transparent
        opacity={0.05}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}
