import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useCinema, setCinema, sitDown } from "@/store/cinema-store";
import { getSeats } from "@/lib/seat-geometry";

const WALK_SPEED = 2.4;
const RUN_SPEED = 4.4;

export function useCharacterController(theatre) {
  const { gl } = useThree();
  const keys = useRef({ forward: false, backward: false, left: false, right: false, sprint: false });
  const pos = useRef(new THREE.Vector3(0, 1.2, 9.5));
  const rot = useRef({ yaw: 0, pitch: 0 });
  const pointerDown = useRef(false);
  const lastMouse = useRef({ x: 0, y: 0 });
  const initialized = useRef(false);
  const seatsCache = useRef(null);

  // Initialize character starting position in main aisle when theater loads
  useEffect(() => {
    if (!theatre) return;
    seatsCache.current = getSeats(theatre.id);
    const st = theatre.seating;
    const D = theatre.room.depth;
    // Spawn character in middle aisle towards the back of the auditorium
    const midRow = Math.floor(st.rows * 0.65);
    const startZ = Math.min(D - 1.5, st.firstZ + midRow * st.rowSpacing);
    const startY = midRow * st.rise;
    pos.current.set(0, startY, startZ);
    rot.current.yaw = 0;
    rot.current.pitch = 0;
    initialized.current = true;
  }, [theatre]);

  // Keyboard input listeners
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const code = e.code;
      if (code === "KeyW" || code === "ArrowUp") keys.current.forward = true;
      if (code === "KeyS" || code === "ArrowDown") keys.current.backward = true;
      if (code === "KeyA" || code === "ArrowLeft") keys.current.left = true;
      if (code === "KeyD" || code === "ArrowRight") keys.current.right = true;
      if (e.shiftKey) keys.current.sprint = true;

      // Quick in-world Sit Down shortcut
      if (code === "KeyE") {
        const s = useCinema.getState();
        if (s.cameraMode === "walk-first" || s.cameraMode === "walk-third") {
          if (s.nearSeat) {
            e.preventDefault();
            sitDown(s.nearSeat.id);
          }
        }
      }
    };

    const onKeyUp = (e) => {
      const code = e.code;
      if (code === "KeyW" || code === "ArrowUp") keys.current.forward = false;
      if (code === "KeyS" || code === "ArrowDown") keys.current.backward = false;
      if (code === "KeyA" || code === "ArrowLeft") keys.current.left = false;
      if (code === "KeyD" || code === "ArrowRight") keys.current.right = false;
      if (!e.shiftKey) keys.current.sprint = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  // Mouse look drag listeners while in walking mode
  useEffect(() => {
    const el = gl.domElement;
    const onDown = (e) => {
      const s = useCinema.getState();
      if (s.cameraMode !== "walk-first" && s.cameraMode !== "walk-third") return;
      pointerDown.current = true;
      lastMouse.current = { x: e.clientX, y: e.clientY };
      el.setPointerCapture?.(e.pointerId);
    };

    const onMove = (e) => {
      if (!pointerDown.current) return;
      const s = useCinema.getState();
      if (s.cameraMode !== "walk-first" && s.cameraMode !== "walk-third") return;

      const dx = e.clientX - lastMouse.current.x;
      const dy = e.clientY - lastMouse.current.y;
      const sens = 0.0032 * (s.settings.sensitivity || 1.0);

      rot.current.yaw -= dx * sens;
      rot.current.pitch = THREE.MathUtils.clamp(rot.current.pitch - dy * sens, -0.75, 0.75);

      lastMouse.current = { x: e.clientX, y: e.clientY };
    };

    const onUp = (e) => {
      pointerDown.current = false;
      try { el.releasePointerCapture?.(e.pointerId); } catch {}
    };

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [gl]);

  // Frame update: movements, riser stairs height, collisions, and seat proximity
  useFrame((_, dt) => {
    const s = useCinema.getState();
    const isWalking = s.cameraMode === "walk-first" || s.cameraMode === "walk-third";
    if (!isWalking || !theatre) return; // CRITICAL: Free CPU/GPU when seated during movie playback!

    const k = keys.current;
    const moving = k.forward || k.backward || k.left || k.right;
    const speed = (k.sprint ? RUN_SPEED : WALK_SPEED) * Math.min(dt, 0.1);

    const W = theatre.room.width;
    const D = theatre.room.depth;
    const st = theatre.seating;

    if (moving) {
      const forwardX = -Math.sin(rot.current.yaw);
      const forwardZ = -Math.cos(rot.current.yaw);
      const rightX = Math.cos(rot.current.yaw);
      const rightZ = -Math.sin(rot.current.yaw);

      let moveX = 0;
      let moveZ = 0;

      if (k.forward) { moveX += forwardX; moveZ += forwardZ; }
      if (k.backward) { moveX -= forwardX; moveZ -= forwardZ; }
      if (k.left) { moveX -= rightX; moveZ -= rightZ; }
      if (k.right) { moveX += rightX; moveZ += rightZ; }

      const len = Math.hypot(moveX, moveZ);
      if (len > 0.001) {
        moveX = (moveX / len) * speed;
        moveZ = (moveZ / len) * speed;
      }

      // Propose new position with auditorium wall collision clamps
      const minX = -W / 2 + 0.65;
      const maxX = W / 2 - 0.65;
      const minZ = 1.2; // Stay in front of screen
      const maxZ = D - 0.65;

      pos.current.x = THREE.MathUtils.clamp(pos.current.x + moveX, minX, maxX);
      pos.current.z = THREE.MathUtils.clamp(pos.current.z + moveZ, minZ, maxZ);
    }

    // Auditorium stadium riser height calculation:
    // Determine floor height based on row depth
    let targetFloorY = 0;
    if (pos.current.z >= st.firstZ - 0.4) {
      const rowIdx = Math.floor((pos.current.z - st.firstZ + st.rowSpacing * 0.45) / st.rowSpacing);
      const clampedRow = Math.max(0, Math.min(st.rows - 1, rowIdx));
      targetFloorY = clampedRow * st.rise;
    }
    // Smooth step climbing
    pos.current.y = THREE.MathUtils.damp(pos.current.y, targetFloorY, 8.0, dt);

    // Sync character state directly without thrashing React re-renders
    const char = s.character || {};
    char.position = [pos.current.x, pos.current.y, pos.current.z];
    char.yaw = rot.current.yaw;
    char.pitch = rot.current.pitch;
    const isRunning = k.sprint && moving;
    if (char.moving !== moving || char.running !== isRunning) {
      char.moving = moving;
      char.running = isRunning;
      setCinema({ character: { ...char } });
    }

    // Detect Nearest Seat for In-World Interactive Prompt
    const seats = seatsCache.current || getSeats(theatre.id);
    let closestSeat = null;
    let closestDist = 1.35; // Maximum interaction range (metres)

    for (let i = 0; i < seats.length; i++) {
      const stObj = seats[i];
      const dist = Math.hypot(stObj.position[0] - pos.current.x, stObj.position[2] - pos.current.z);
      if (dist < closestDist) {
        closestDist = dist;
        closestSeat = stObj;
      }
    }

    if (closestSeat && (!s.nearSeat || s.nearSeat.id !== closestSeat.id)) {
      setCinema({
        nearSeat: {
          id: closestSeat.id,
          row: closestSeat.row,
          number: closestSeat.number,
          eye: closestSeat.eye,
          position: closestSeat.position,
        },
      });
    } else if (!closestSeat && s.nearSeat) {
      setCinema({ nearSeat: null });
    }
  });

  return { pos, rot, keys };
}
