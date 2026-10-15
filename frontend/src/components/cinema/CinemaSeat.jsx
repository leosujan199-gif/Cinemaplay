import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useCinema } from "@/store/cinema-store";

function part(geo, [x, y, z], rx = 0) {
  const m = new THREE.Matrix4().makeRotationX(rx);
  m.setPosition(x, y, z);
  geo.applyMatrix4(m);
  return geo;
}
const rb = (w, h, d, seg, r) => (seg ? new RoundedBoxGeometry(w, h, d, seg, r) : new THREE.BoxGeometry(w, h, d));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r, h, s = 12) => new THREE.CylinderGeometry(r, r, h, s);

// Seat faces -z (towards the screen). Origin is the floor point under the seat centre.
function standardParts(seg, fx) {
  const up = [
    part(rb(0.48, 0.12, 0.46, seg, 0.05), [0, 0.45, -0.05]),
    part(rb(0.48, 0.6, 0.11, seg, 0.05), [0, 0.86, 0.2], 0.17),
    part(rb(0.44, 0.16, 0.12, seg, 0.05), [0, 1.18, 0.26], 0.17),
  ];
  const shell = [
    part(rb(0.52, 0.72, 0.04, seg, 0.02), [0, 0.88, 0.27], 0.17),
    part(rb(0.07, 0.06, 0.5, seg, 0.03), [-0.29, 0.66, 0]),
    part(rb(0.07, 0.06, 0.5, seg, 0.03), [0.29, 0.66, 0]),
    part(box(0.05, 0.62, 0.36), [-0.29, 0.33, 0.04]),
    part(box(0.05, 0.62, 0.36), [0.29, 0.33, 0.04]),
    part(cyl(0.035, 0.015), [0.29, 0.695, -0.16]),
  ];
  const metal = fx
    ? [part(box(0.6, 0.18, 0.62), [0, 0.09, 0.02]), part(cyl(0.05, 0.24), [0, 0.3, 0.02])]
    : [part(box(0.4, 0.06, 0.06), [0, 0.38, 0.06]), part(box(0.05, 0.02, 0.4), [-0.29, 0.01, 0.04]), part(box(0.05, 0.02, 0.4), [0.29, 0.01, 0.04])];
  return { up, shell, metal };
}

function reclinerParts(seg, wide) {
  const w = wide ? 0.82 : 0.72;
  const arm = w / 2 + 0.07;
  const up = [
    part(rb(w - 0.12, 0.2, 0.62, seg, 0.08), [0, 0.46, -0.04]),
    part(rb(w - 0.1, 0.72, 0.24, seg, 0.1), [0, 0.92, 0.3], 0.22),
    part(rb(w - 0.26, 0.2, 0.18, seg, 0.08), [0, 1.32, 0.42], 0.22),
    part(rb(0.15, 0.3, 0.86, seg, 0.06), [-arm, 0.5, 0.04]),
    part(rb(0.15, 0.3, 0.86, seg, 0.06), [arm, 0.5, 0.04]),
    part(rb(w - 0.14, 0.26, 0.09, seg, 0.04), [0, 0.24, -0.4], 0.12),
  ];
  const shell = [
    part(rb(w + 0.14, 0.12, 0.84, seg, 0.03), [0, 0.12, 0.04]),
    part(cyl(0.045, 0.05), [arm, 0.67, -0.25]),
  ];
  const metal = [part(box(w + 0.1, 0.06, 0.7), [0, 0.03, 0.04]), part(cyl(0.04, 0.01), [-arm, 0.655, -0.25])];
  return { up, shell, metal };
}

export function buildSeatGeometry(type, segments) {
  const seg = Math.max(0, segments);
  const p = type === "recliner" ? reclinerParts(seg, false) : type === "luxury" ? reclinerParts(seg, true) : standardParts(seg, type === "fx");
  const out = {};
  for (const k of Object.keys(p)) {
    out[k] = mergeGeometries(p[k].map((g) => (g.index ? g.toNonIndexed() : g)));
    p[k].forEach((g) => g.dispose());
  }
  return out;
}

function SeatLayer({ geometry, material, seats, colors, shadows }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const m = new THREE.Object3D();
    seats.forEach((s, i) => {
      m.position.set(...s.position);
      m.rotation.set(0, s.yaw, 0);
      m.updateMatrix();
      ref.current.setMatrixAt(i, m.matrix);
      if (colors) ref.current.setColorAt(i, colors[i]);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [seats, colors]);
  return <instancedMesh ref={ref} args={[geometry, material, seats.length]} castShadow={shadows} receiveShadow={shadows} />;
}

// Three instanced draw calls for the whole auditorium: upholstery, shell/plastic, metal.
export function CinemaSeats({ theatre, seats, segments, shadows, highlightId }) {
  const geo = useMemo(() => buildSeatGeometry(theatre.seating.type, segments), [theatre.seating.type, segments]);
  const nearSeat = useCinema((s) => s.nearSeat);
  const mats = useMemo(() => {
    const m = theatre.materials;
    return {
      // Velvet upholstery with subtle specular sheen to reflect screen bounce light
      up: new THREE.MeshStandardMaterial({
        color: "#ffffff",
        roughness: Math.min(0.68, m.upRough || 0.65),
        metalness: 0.08,
      }),
      // Armrest & shell composite with polished specular properties
      shell: new THREE.MeshStandardMaterial({
        color: m.plastic,
        roughness: 0.38,
        metalness: 0.16,
      }),
      // Chair base and framework metal
      metal: new THREE.MeshStandardMaterial({
        color: m.metal,
        roughness: 0.25,
        metalness: 0.9,
      }),
    };
  }, [theatre]);
  const colors = useMemo(() => {
    const base = new THREE.Color(theatre.materials.upholstery);
    const hi = new THREE.Color("#e3343c");
    const near = new THREE.Color("#f59e0b");
    return seats.map((s) => {
      if (s.id === highlightId) return hi;
      if (s.id === nearSeat?.id) return near;
      return base;
    });
  }, [seats, theatre, highlightId, nearSeat?.id]);
  useEffect(() => () => {
    Object.values(geo).forEach((g) => g.dispose());
  }, [geo]);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  return (
    <group>
      <SeatLayer geometry={geo.up} material={mats.up} seats={seats} colors={colors} shadows={shadows} />
      <SeatLayer geometry={geo.shell} material={mats.shell} seats={seats} shadows={shadows} />
      <SeatLayer geometry={geo.metal} material={mats.metal} seats={seats} shadows={false} />
    </group>
  );
}
