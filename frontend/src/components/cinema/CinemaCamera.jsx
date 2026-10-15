import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useCinema } from "@/store/cinema-store";
import { engine } from "@/components/audio/AudioEngine";
import { isActive } from "@/lib/effects";

const MAX_YAW = 1.25;
const MAX_PITCH = 0.55;

function useLookDrag(enabled) {
  const { gl } = useThree();
  const look = useRef({ yaw: 0, pitch: 0, hx: 0, hy: 0 });
  useEffect(() => {
    if (!enabled) return;
    const el = gl.domElement;
    let down = null;
    const onDown = (e) => { down = { x: e.clientX, y: e.clientY }; el.setPointerCapture?.(e.pointerId); };
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      look.current.hx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      look.current.hy = ((e.clientY - r.top) / r.height - 0.5) * 2;
      if (!down) return;
      const k = 0.0035 * useCinema.getState().settings.sensitivity;
      look.current.yaw = THREE.MathUtils.clamp(look.current.yaw + (e.clientX - down.x) * k, -MAX_YAW, MAX_YAW);
      look.current.pitch = THREE.MathUtils.clamp(look.current.pitch + (e.clientY - down.y) * k, -MAX_PITCH, MAX_PITCH);
      down = { x: e.clientX, y: e.clientY };
    };
    const onUp = () => { down = null; };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [enabled, gl]);
  return look;
}

const tmpF = new THREE.Vector3();
const tmpU = new THREE.Vector3();

export function CinemaCamera({ theatre, seat, mode, listen }) {
  const { camera } = useThree();
  const viewNonce = useCinema((s) => s.viewNonce);
  const seated = mode === "seated";
  const isWalking = mode === "walk-first" || mode === "walk-third";
  const look = useLookDrag(seated);
  const lookPt = useRef(new THREE.Vector3(...theatre.screenCenter));
  const transition = useRef(0);
  const { width: W, depth: D, height: H } = theatre.room;
  const overview = useMemo(() => ({ pos: new THREE.Vector3(W * 0.36, H * 0.72, D * 0.92), target: new THREE.Vector3(0, H * 0.3, D * 0.35) }), [W, D, H]);

  useEffect(() => {
    look.current.yaw = 0;
    look.current.pitch = 0;
  }, [viewNonce, seat?.id, look]);

  useEffect(() => {
    transition.current = 1.6;
  }, [mode]);

  useFrame((state, dt) => {
    const s = useCinema.getState();
    const reduce = s.settings.reduceMotion;
    const camCfg = s.cameraConfig || {};

    // Dynamic FOV update
    const targetFov = camCfg.fov || 52;
    if (Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 0.08);
      camera.updateProjectionMatrix();
    }

    if (mode === "overview") {
      if (transition.current > 0) {
        transition.current -= dt;
        camera.position.lerp(overview.pos, 1 - Math.exp(-dt * 3));
      }
      camera.position.x = THREE.MathUtils.clamp(camera.position.x, -W / 2 + 0.3, W / 2 - 0.3);
      camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.5, H - 0.3);
      camera.position.z = THREE.MathUtils.clamp(camera.position.z, 0.5, D - 0.2);
    } else if (mode === "walk-first") {
      // First-Person Walk Mode: camera is placed directly at player's eye level
      const char = s.character;
      const eyeY = char.position[1] + 1.55;
      const charPos = new THREE.Vector3(char.position[0], eyeY, char.position[2]);

      // Subtle walking head-bob
      if (char.moving && !reduce) {
        const bob = Math.sin(state.clock.elapsedTime * (char.running ? 14 : 9)) * 0.035;
        charPos.y += bob;
      }

      const k = 1 - Math.exp(-dt * 12);
      camera.position.lerp(charPos, k);

      // Look direction according to character yaw & pitch
      const lookDir = new THREE.Vector3(
        -Math.sin(char.yaw) * Math.cos(char.pitch),
        Math.sin(char.pitch),
        -Math.cos(char.yaw) * Math.cos(char.pitch)
      );
      camera.lookAt(camera.position.clone().add(lookDir.multiplyScalar(10)));
    } else if (mode === "walk-third") {
      // Third-Person Character View: camera follows smoothly behind the avatar
      const char = s.character;
      const avatarPos = new THREE.Vector3(char.position[0], char.position[1] + 1.25, char.position[2]);
      const camDist = 2.4;
      const camHeight = 1.0;

      // Position camera behind avatar facing in character yaw direction
      const behindX = avatarPos.x + Math.sin(char.yaw) * camDist;
      const behindZ = avatarPos.z + Math.cos(char.yaw) * camDist;
      const behindY = THREE.MathUtils.clamp(avatarPos.y + camHeight - char.pitch * 1.5, 0.8, H - 0.5);

      const targetCamPos = new THREE.Vector3(
        THREE.MathUtils.clamp(behindX, -W / 2 + 0.4, W / 2 - 0.4),
        behindY,
        THREE.MathUtils.clamp(behindZ, 1.0, D - 0.4)
      );

      const k = 1 - Math.exp(-dt * 6.5);
      camera.position.lerp(targetCamPos, k);

      // Target slightly above avatar's head
      const targetLook = avatarPos.clone().add(new THREE.Vector3(0, 0.2, 0));
      camera.lookAt(targetLook);
    } else {
      // Seated Mode (Default Cinema Viewing Mode)
      const eyeH = camCfg.eyeHeight || 0;
      const defaultEye = [0, 1.2, 6];
      const eyeCoords = (seat && seat.eye) ? seat.eye : defaultEye;
      const eye = new THREE.Vector3(eyeCoords[0], eyeCoords[1] + eyeH, eyeCoords[2]);
      let target = eye;

      if (mode === "hero") {
        const t = state.clock.elapsedTime * 0.06;
        const lastY = (theatre.seating.rows - 1) * theatre.seating.rise;
        target = new THREE.Vector3(Math.sin(t) * W * 0.18, lastY + 2.4, Math.min(D - 1, theatre.seating.firstZ + theatre.seating.rows * theatre.seating.rowSpacing * 0.8));
      } else if (s.settings.headMotion && !reduce) {
        target = eye.clone().add(new THREE.Vector3(look.current.hx * 0.07, -look.current.hy * 0.04, 0));
      }

      // Subwoofer Bass Shake (Explosion & Low-End Vibration Hook)
      const bassEnergy = engine.getBassEnergy?.() || 0;
      const bassIntensity = s.immersion?.bassShakeIntensity ?? 0.4;
      if (bassIntensity > 0 && bassEnergy > 0.42 && !reduce) {
        const shakeMag = (bassEnergy - 0.42) * 0.035 * bassIntensity;
        target = target.clone().add(new THREE.Vector3(
          (Math.random() - 0.5) * shakeMag,
          (Math.random() - 0.5) * shakeMag * 0.7,
          (Math.random() - 0.5) * shakeMag
        ));
      }

      // 4DX vibration effect
      if (theatre.id === "4dx" && s.effects.enabled && s.effects.vibration && isActive(s.fxActive, "vibration")) {
        const a = (reduce ? 0.004 : 0.018) * s.effects.intensity;
        target = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * a, (Math.random() - 0.5) * a, (Math.random() - 0.5) * a));
      }

      const k = 1 - Math.exp(-dt * (reduce ? 2 : 3.4));
      camera.position.lerp(target, k);

      const c = new THREE.Vector3(...theatre.screenCenter);
      const d = c.clone().sub(camera.position);
      const yaw0 = Math.atan2(d.x, -d.z);
      const pitch0 = Math.atan2(d.y, Math.hypot(d.x, d.z));

      // Seated fine-tuning: pitch tilt & yaw
      const pitchFineTune = (camCfg.pitch || 0) * (Math.PI / 180);
      const yawFineTune = (camCfg.yaw || 0) * (Math.PI / 180);

      const yaw = yaw0 - (seated ? look.current.yaw : 0) + (seated ? yawFineTune : 0);
      const pitch = THREE.MathUtils.clamp(pitch0 + (seated ? look.current.pitch : 0) + (seated ? pitchFineTune : 0), -0.9, 1.0);
      const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));

      lookPt.current.lerp(camera.position.clone().add(dir.multiplyScalar(10)), k * 1.5);
      camera.lookAt(lookPt.current);
    }

    if (listen) {
      camera.getWorldDirection(tmpF);
      tmpU.set(0, 1, 0).applyQuaternion(camera.quaternion);
      engine.setListener(camera.position, tmpF, tmpU);
    }
  });

  if (mode !== "overview") return null;
  return <OrbitControls makeDefault target={overview.target} enableDamping dampingFactor={0.08} minDistance={2} maxDistance={Math.max(W, D) * 1.1} maxPolarAngle={Math.PI * 0.62} rotateSpeed={0.6} onStart={() => (transition.current = 0)} />;
}
