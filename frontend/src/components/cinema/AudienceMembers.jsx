import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useCinema } from "@/store/cinema-store";

// Deterministic string hash for consistent seat occupancy and audience styling
function hashStr(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

const CLOTHING_PALETTE = [
  "#8B2323", // Deep crimson hoodie
  "#1E3A5F", // Navy crewneck
  "#2D3748", // Charcoal jacket
  "#2F4F4F", // Dark slate
  "#7C4A2D", // Warm caramel sweater
  "#4A5568", // Heather slate zip
  "#B8860B", // Mustard knit
  "#1F4E5B", // Dark teal windbreaker
  "#581845", // Burgundy cardigan
  "#2E4057", // Denim jacket
  "#3D5A45", // Forest green
  "#5C3D2E", // Chestnut fleece
];

const SKIN_PALETTE = [
  "#F7D5B8", // Fair warm
  "#EAC09F", // Light golden
  "#D69C76", // Medium tan
  "#A66840", // Warm bronze
  "#784421", // Deep brown
  "#502D17", // Espresso
];

const HAIR_PALETTE = [
  "#111111", // Soft black
  "#2E1F14", // Dark brunette
  "#4A321E", // Chestnut brown
  "#8B6C42", // Warm blonde
  "#5E2918", // Auburn
  "#787675", // Salt & pepper gray
];

const PANTS_PALETTE = [
  "#181C24", // Raw denim
  "#252830", // Charcoal slacks
  "#141619", // Black jeans
  "#2F3542", // Dark blue jeans
  "#3A362D", // Chino brown
];

function buildAudienceGeometries() {
  // 1. Torso: clothed upper body
  const torso = new RoundedBoxGeometry(0.32, 0.44, 0.20, 2, 0.04);
  torso.translate(0, 0.22, 0);

  // 2. Lap & Legs: seated lap + lower legs dropping to floor
  const lapPart = new RoundedBoxGeometry(0.30, 0.12, 0.32, 2, 0.03);
  lapPart.translate(0, -0.06, -0.16);

  const leftLeg = new THREE.BoxGeometry(0.09, 0.42, 0.10);
  leftLeg.translate(-0.09, -0.27, -0.31);

  const rightLeg = new THREE.BoxGeometry(0.09, 0.42, 0.10);
  rightLeg.translate(0.09, -0.27, -0.31);

  const lapLegs = mergeGeometries([
    lapPart.toNonIndexed(),
    leftLeg.toNonIndexed(),
    rightLeg.toNonIndexed(),
  ]);
  lapPart.dispose();
  leftLeg.dispose();
  rightLeg.dispose();

  // 3. Head: ellipsoid
  const head = new THREE.SphereGeometry(0.088, 10, 8);
  head.scale(1.0, 1.15, 1.0);

  // 4. Hair / Cap: upper dome
  const hair = new THREE.SphereGeometry(0.094, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);
  hair.scale(1.02, 1.16, 1.02);

  // 5. Arm: pivot at shoulder (0, 0, 0)
  const armLimb = new THREE.CylinderGeometry(0.035, 0.032, 0.38, 8);
  armLimb.translate(0, -0.19, 0);

  const hand = new THREE.SphereGeometry(0.038, 8, 6);
  hand.translate(0, -0.38, 0);

  const armGeo = mergeGeometries([armLimb.toNonIndexed(), hand.toNonIndexed()]);
  armLimb.dispose();
  hand.dispose();

  return { torso, lapLegs, head, hair, armGeo };
}

export function AudienceMembers({ theatre, seats, currentSeatId }) {
  const celebrating = useCinema((s) => s.celebrating);
  const celebrationNonce = useCinema((s) => s.celebrationNonce);

  // Filter and populate suitable seats (excluding current user's seat)
  const audience = useMemo(() => {
    if (!seats || !seats.length) return [];
    const list = [];
    for (let i = 0; i < seats.length; i++) {
      const s = seats[i];
      if (s.id === currentSeatId) continue;

      const h = hashStr(`${theatre.id}-${s.id}`);
      // Occupy ~44% of seats deterministically
      if (h % 100 >= 44) continue;

      const clothing = new THREE.Color(CLOTHING_PALETTE[h % CLOTHING_PALETTE.length]);
      const skin = new THREE.Color(SKIN_PALETTE[(h >> 2) % SKIN_PALETTE.length]);
      const hairColor = new THREE.Color(HAIR_PALETTE[(h >> 4) % HAIR_PALETTE.length]);
      const pants = new THREE.Color(PANTS_PALETTE[(h >> 6) % PANTS_PALETTE.length]);

      // Personality & reaction variations
      const cheerStyle = (h >> 3) % 5; // 0: double-arm wave, 1: right fist, 2: left fist, 3: standing cheer, 4: double-fist pump
      const reactionDelay = ((h % 40) / 100) * 0.35; // 0.0s - 0.35s staggered crowd ripple
      const scale = 0.94 + ((h % 20) / 20) * 0.12; // 0.94 - 1.06 varied heights
      const idleLean = (((h % 15) - 7) / 7) * 0.06; // subtle posture variation (-0.06 to +0.06 rad)

      list.push({
        seat: s,
        clothing,
        skin,
        hairColor,
        pants,
        cheerStyle,
        reactionDelay,
        scale,
        idleLean,
        curWeight: 0,
        phase: (h % 100) * 0.1,
      });
    }
    return list;
  }, [theatre.id, seats, currentSeatId]);

  const count = audience.length;

  // Shared geometries
  const geos = useMemo(() => buildAudienceGeometries(), []);

  // Shared materials
  const mats = useMemo(() => ({
    clothing: new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05 }),
    pants: new THREE.MeshStandardMaterial({ roughness: 0.90, metalness: 0.02 }),
    skin: new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.02 }),
    hair: new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.02 }),
  }), []);

  // Instanced mesh refs
  const torsoRef = useRef();
  const lapRef = useRef();
  const headRef = useRef();
  const hairRef = useRef();
  const armLRef = useRef();
  const armRRef = useRef();

  // Working scratch objects to eliminate per-frame GC
  const scratch = useMemo(() => ({
    obj: new THREE.Object3D(),
    pos: new THREE.Vector3(),
    rot: new THREE.Euler(),
    quat: new THREE.Quaternion(),
    scale: new THREE.Vector3(),
    matrix: new THREE.Matrix4(),
  }), []);

  // Initial colors & layout setup
  useLayoutEffect(() => {
    if (!count) return;
    const { obj, pos } = scratch;

    audience.forEach((p, i) => {
      const [cx, floorY, z] = p.seat.position;
      const yaw = p.seat.yaw;

      // Seat cushion top is floorY + 0.45m
      const seatY = floorY + 0.45;

      // Base seat position & rotation
      obj.position.set(cx, seatY, z);
      obj.rotation.set(0, yaw, 0);
      obj.scale.set(p.scale, p.scale, p.scale);
      obj.updateMatrix();

      // Set instance colors
      if (torsoRef.current) torsoRef.current.setColorAt(i, p.clothing);
      if (lapRef.current) lapRef.current.setColorAt(i, p.pants);
      if (headRef.current) headRef.current.setColorAt(i, p.skin);
      if (hairRef.current) hairRef.current.setColorAt(i, p.hairColor);
      if (armLRef.current) armLRef.current.setColorAt(i, p.clothing);
      if (armRRef.current) armRRef.current.setColorAt(i, p.clothing);
    });

    [torsoRef, lapRef, headRef, hairRef, armLRef, armRRef].forEach((ref) => {
      if (ref.current && ref.current.instanceColor) {
        ref.current.instanceColor.needsUpdate = true;
      }
    });
  }, [audience, count, scratch]);

  // Track celebration active time
  const cheerTimer = useRef(0);
  const isCheering = useRef(false);

  useEffect(() => {
    if (celebrating) {
      isCheering.current = true;
      cheerTimer.current = 0;
    }
  }, [celebrating, celebrationNonce]);

  // Per-frame animation using delta time
  useFrame((state, delta) => {
    if (!count) return;

    const time = state.clock.getElapsedTime();
    const dt = Math.min(delta, 0.1);

    if (celebrating) {
      cheerTimer.current += dt;
    } else {
      isCheering.current = false;
    }

    let needsUpdate = false;
    const { obj, matrix } = scratch;

    for (let i = 0; i < count; i++) {
      const p = audience[i];
      const targetWeight = (celebrating && cheerTimer.current > p.reactionDelay) ? 1 : 0;

      // Smooth weight transition (speed up on rise, gentle ease on settle)
      const lerpSpeed = targetWeight > p.curWeight ? 7.0 : 3.5;
      const prevW = p.curWeight;
      p.curWeight = THREE.MathUtils.damp(p.curWeight, targetWeight, lerpSpeed, dt);

      // If fully at rest and was already at rest, skip recalculating instance matrices
      if (Math.abs(p.curWeight - prevW) > 0.0005 || p.curWeight > 0.01) {
        needsUpdate = true;
      } else if (!needsUpdate && i === count - 1 && p.curWeight <= 0.001) {
        continue;
      }

      const w = p.curWeight;
      const s = p.seat;
      const [cx, floorY, z] = s.position;
      const yaw = s.yaw;
      const sc = p.scale;

      // Standing cheer: some spectators stand up during intense celebration
      const standLift = p.cheerStyle === 3 ? w * 0.22 : 0;
      const seatY = floorY + 0.45 + standLift;

      // Cheer wave oscillation (body sway & excitement)
      const sway = w * Math.sin(time * 7 + p.phase) * 0.08;
      const cheerPitch = w * (Math.sin(time * 8 + p.phase) * 0.04 - 0.06);

      // 1. Lap & Legs: sits on cushion
      obj.position.set(cx, seatY, z);
      obj.rotation.set(0, yaw, 0);
      obj.scale.set(sc, sc, sc);
      obj.updateMatrix();
      if (lapRef.current) lapRef.current.setMatrixAt(i, obj.matrix);

      // 2. Torso: pivots above lap with breathing and cheering sway
      const torsoY = seatY + 0.02;
      obj.position.set(cx, torsoY, z);
      obj.rotation.set(p.idleLean + cheerPitch, yaw + sway, 0);
      obj.scale.set(sc, sc, sc);
      obj.updateMatrix();
      if (torsoRef.current) torsoRef.current.setMatrixAt(i, obj.matrix);

      // 3. Head & Hair: sits on top of torso (~0.44m above torso base)
      const headY = torsoY + 0.44 * sc;
      const headOffsetZ = -Math.sin(p.idleLean + cheerPitch) * 0.44 * sc;
      const headOffsetY = Math.cos(p.idleLean + cheerPitch) * 0.44 * sc - 0.44 * sc;
      const headBob = w * Math.sin(time * 10 + p.phase) * 0.02;

      obj.position.set(
        cx - Math.sin(yaw) * headOffsetZ,
        headY + headOffsetY + headBob,
        z + Math.cos(yaw) * headOffsetZ
      );
      obj.rotation.set(p.idleLean * 0.5 + cheerPitch * 0.8, yaw + sway * 1.2, 0);
      obj.scale.set(sc, sc, sc);
      obj.updateMatrix();
      if (headRef.current) headRef.current.setMatrixAt(i, obj.matrix);
      if (hairRef.current) hairRef.current.setMatrixAt(i, obj.matrix);

      // 4. Arms: Shoulder pivots at x = +/-0.18m, y = torsoY + 0.38m
      const shY = torsoY + 0.38 * sc;
      const shL_X = -0.18 * sc;
      const shR_X = 0.18 * sc;

      // Transform shoulder local coords into world space with seat yaw
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);

      const shL_WorldX = cx + (shL_X * cosY);
      const shL_WorldZ = z - (shL_X * sinY);
      const shR_WorldX = cx + (shR_X * cosY);
      const shR_WorldZ = z - (shR_X * sinY);

      // Cheer arm wave / pump oscillations
      const waveL = Math.sin(time * 9 + p.phase) * 0.3;
      const waveR = Math.sin(time * 9 + p.phase + 1.2) * 0.3;

      let armL_rx = 0.35; // resting forward on armrest/lap
      let armL_rz = 0.12; // slightly outwards
      let armR_rx = 0.35;
      let armR_rz = -0.12;

      // Celebrate arm raising based on cheer style
      if (p.cheerStyle === 0 || p.cheerStyle === 3) {
        // Double-arm high wave
        armL_rx = THREE.MathUtils.lerp(0.35, -2.55 + waveL, w);
        armL_rz = THREE.MathUtils.lerp(0.12, 0.45, w);
        armR_rx = THREE.MathUtils.lerp(0.35, -2.55 + waveR, w);
        armR_rz = THREE.MathUtils.lerp(-0.12, -0.45, w);
      } else if (p.cheerStyle === 1) {
        // Right fist pump, left relaxed
        armL_rx = THREE.MathUtils.lerp(0.35, 0.25, w);
        armR_rx = THREE.MathUtils.lerp(0.35, -2.70 + waveR * 1.4, w);
        armR_rz = THREE.MathUtils.lerp(-0.12, -0.35, w);
      } else if (p.cheerStyle === 2) {
        // Left fist pump, right relaxed
        armL_rx = THREE.MathUtils.lerp(0.35, -2.70 + waveL * 1.4, w);
        armL_rz = THREE.MathUtils.lerp(0.12, 0.35, w);
        armR_rx = THREE.MathUtils.lerp(0.35, 0.25, w);
      } else {
        // Double fist pump with forward bend
        armL_rx = THREE.MathUtils.lerp(0.35, -2.40 + waveL, w);
        armL_rz = THREE.MathUtils.lerp(0.12, 0.30, w);
        armR_rx = THREE.MathUtils.lerp(0.35, -2.40 + waveR, w);
        armR_rz = THREE.MathUtils.lerp(-0.12, -0.30, w);
      }

      // Left arm matrix
      obj.position.set(shL_WorldX, shY, shL_WorldZ);
      obj.rotation.set(armL_rx, yaw, armL_rz);
      obj.scale.set(sc, sc, sc);
      obj.updateMatrix();
      if (armLRef.current) armLRef.current.setMatrixAt(i, obj.matrix);

      // Right arm matrix
      obj.position.set(shR_WorldX, shY, shR_WorldZ);
      obj.rotation.set(armR_rx, yaw, armR_rz);
      obj.scale.set(sc, sc, sc);
      obj.updateMatrix();
      if (armRRef.current) armRRef.current.setMatrixAt(i, obj.matrix);
    }

    if (needsUpdate) {
      if (torsoRef.current) torsoRef.current.instanceMatrix.needsUpdate = true;
      if (lapRef.current) lapRef.current.instanceMatrix.needsUpdate = true;
      if (headRef.current) headRef.current.instanceMatrix.needsUpdate = true;
      if (hairRef.current) hairRef.current.instanceMatrix.needsUpdate = true;
      if (armLRef.current) armLRef.current.instanceMatrix.needsUpdate = true;
      if (armRRef.current) armRRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  if (!count) return null;

  return (
    <group name="cinema-audience" raycast={() => null}>
      <instancedMesh ref={torsoRef} args={[geos.torso, mats.clothing, count]} castShadow receiveShadow />
      <instancedMesh ref={lapRef} args={[geos.lapLegs, mats.pants, count]} castShadow receiveShadow />
      <instancedMesh ref={headRef} args={[geos.head, mats.skin, count]} castShadow receiveShadow />
      <instancedMesh ref={hairRef} args={[geos.hair, mats.hair, count]} castShadow receiveShadow />
      <instancedMesh ref={armLRef} args={[geos.armGeo, mats.clothing, count]} castShadow receiveShadow />
      <instancedMesh ref={armRRef} args={[geos.armGeo, mats.clothing, count]} castShadow receiveShadow />
    </group>
  );
}
