import { useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useCinema } from "@/store/cinema-store";

/**
 * Stylized 3D Character Avatar for third-person auditorium exploration.
 * Automatically hidden in seated mode so it NEVER blocks the movie screen.
 */
export function CharacterAvatar() {
  const cameraMode = useCinema((s) => s.cameraMode);
  const character = useCinema((s) => s.character);
  const group = useRef();
  const leftLeg = useRef();
  const rightLeg = useRef();
  const leftArm = useRef();
  const rightArm = useRef();
  const head = useRef();

  useFrame((state, dt) => {
    if (!group.current) return;
    const char = useCinema.getState().character;
    if (!char || !char.position) return;
    const { position, yaw, moving, running } = char;

    // Smoothly position and orient avatar
    group.current.position.set(position[0], position[1], position[2]);
    group.current.rotation.y = yaw;

    // Procedural walk cycle animation
    const t = state.clock.elapsedTime * (running ? 14 : moving ? 9 : 2);

    if (moving) {
      const legAngle = Math.sin(t) * (running ? 0.65 : 0.45);
      if (leftLeg.current) leftLeg.current.rotation.x = legAngle;
      if (rightLeg.current) rightLeg.current.rotation.x = -legAngle;

      const armAngle = -Math.sin(t) * (running ? 0.7 : 0.45);
      if (leftArm.current) leftArm.current.rotation.x = armAngle;
      if (rightArm.current) rightArm.current.rotation.x = -armAngle;

      // Subtle torso bobbing
      group.current.position.y += Math.abs(Math.sin(t * 2)) * 0.04;
    } else {
      // Idle breathing and relaxed pose
      if (leftLeg.current) leftLeg.current.rotation.x = THREE.MathUtils.damp(leftLeg.current.rotation.x, 0, 4, dt);
      if (rightLeg.current) rightLeg.current.rotation.x = THREE.MathUtils.damp(rightLeg.current.rotation.x, 0, 4, dt);
      if (leftArm.current) leftArm.current.rotation.x = THREE.MathUtils.damp(leftArm.current.rotation.x, 0.05, 4, dt);
      if (rightArm.current) rightArm.current.rotation.x = THREE.MathUtils.damp(rightArm.current.rotation.x, 0.05, 4, dt);

      if (head.current) {
        head.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.8) * 0.08;
      }
    }
  });

  // Only render avatar when in Third-Person Walk mode or Overview mode
  const visible = cameraMode === "walk-third" || cameraMode === "overview";
  if (!visible) return null;

  return (
    <group ref={group}>
      {/* Head */}
      <group ref={head} position={[0, 1.55, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.16, 16, 16]} />
          <meshStandardMaterial color="#f0d5be" roughness={0.6} />
        </mesh>
        {/* Stylized 3D Cinema Glasses / Hair */}
        <mesh position={[0, 0.08, -0.04]}>
          <boxGeometry args={[0.3, 0.12, 0.32]} />
          <meshStandardMaterial color="#1a1a24" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.02, -0.16]}>
          <boxGeometry args={[0.24, 0.06, 0.04]} />
          <meshStandardMaterial color="#0f172a" roughness={0.2} metalness={0.8} />
        </mesh>
      </group>

      {/* Torso / Jacket */}
      <mesh position={[0, 1.05, 0]} castShadow>
        <boxGeometry args={[0.38, 0.58, 0.22]} />
        <meshStandardMaterial color="#b91c1c" roughness={0.7} />
      </mesh>

      {/* Left Arm */}
      <group ref={leftArm} position={[-0.24, 1.25, 0]}>
        <mesh position={[0, -0.22, 0]} castShadow>
          <boxGeometry args={[0.09, 0.44, 0.1]} />
          <meshStandardMaterial color="#991b1b" roughness={0.7} />
        </mesh>
      </group>

      {/* Right Arm */}
      <group ref={rightArm} position={[0.24, 1.25, 0]}>
        <mesh position={[0, -0.22, 0]} castShadow>
          <boxGeometry args={[0.09, 0.44, 0.1]} />
          <meshStandardMaterial color="#991b1b" roughness={0.7} />
        </mesh>
      </group>

      {/* Left Leg */}
      <group ref={leftLeg} position={[-0.11, 0.76, 0]}>
        <mesh position={[0, -0.38, 0]} castShadow>
          <boxGeometry args={[0.13, 0.74, 0.14]} />
          <meshStandardMaterial color="#1e293b" roughness={0.85} />
        </mesh>
        {/* Shoe */}
        <mesh position={[0, -0.74, -0.05]} castShadow>
          <boxGeometry args={[0.14, 0.1, 0.22]} />
          <meshStandardMaterial color="#0f172a" roughness={0.4} />
        </mesh>
      </group>

      {/* Right Leg */}
      <group ref={rightLeg} position={[0.11, 0.76, 0]}>
        <mesh position={[0, -0.38, 0]} castShadow>
          <boxGeometry args={[0.13, 0.74, 0.14]} />
          <meshStandardMaterial color="#1e293b" roughness={0.85} />
        </mesh>
        {/* Shoe */}
        <mesh position={[0, -0.74, -0.05]} castShadow>
          <boxGeometry args={[0.14, 0.1, 0.22]} />
          <meshStandardMaterial color="#0f172a" roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}
