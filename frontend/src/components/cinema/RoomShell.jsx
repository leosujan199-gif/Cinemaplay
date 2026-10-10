import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { carpetTexture, fabricTexture } from "@/lib/textures";

// Shell: floor, stadium risers, walls and ceiling — dimensions come from the theatre config.
export function RoomShell({ theatre }) {
  const { width: W, depth: D, height: H, wall, floor, floorAlt, ceiling } = theatre.room;
  const st = theatre.seating;
  const tex = useMemo(() => ({
    carpet: carpetTexture(floor, floorAlt, [W / 2, D / 2]),
    riser: carpetTexture(floor, floorAlt, [W / 2, 1]),
    wall: fabricTexture(wall, [D / 3, H / 3]),
    back: fabricTexture(wall, [W / 3, H / 3]),
  }), [W, D, H, floor, floorAlt, wall]);
  useEffect(() => () => Object.values(tex).forEach((t) => t.dispose()), [tex]);
  const lastY = (st.rows - 1) * st.rise;
  const lastZ = st.firstZ + (st.rows - 1) * st.rowSpacing;
  const risers = useMemo(() => {
    const out = [];
    for (let r = 1; r < st.rows; r++) {
      const y = r * st.rise;
      const z0 = st.firstZ + (r - 0.5) * st.rowSpacing;
      const z1 = r === st.rows - 1 ? D : z0 + st.rowSpacing;
      out.push({ y, z: (z0 + z1) / 2, d: z1 - z0 });
    }
    return out;
  }, [st, D]);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, D / 2 - 1]} receiveShadow>
        <planeGeometry args={[W, D + 2]} />
        <meshStandardMaterial map={tex.carpet} roughness={1} />
      </mesh>
      {risers.map((r, i) => (
        <mesh key={i} position={[0, r.y / 2, r.z]} receiveShadow>
          <boxGeometry args={[W, r.y, r.d]} />
          <meshStandardMaterial map={tex.riser} roughness={1} />
        </mesh>
      ))}
      <mesh position={[-W / 2, H / 2, D / 2 - 1]} rotation-y={Math.PI / 2} receiveShadow>
        <planeGeometry args={[D + 2, H]} />
        <meshStandardMaterial map={tex.wall} roughness={0.95} />
      </mesh>
      <mesh position={[W / 2, H / 2, D / 2 - 1]} rotation-y={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[D + 2, H]} />
        <meshStandardMaterial map={tex.wall} roughness={0.95} />
      </mesh>
      <mesh position={[0, H / 2, D]} rotation-y={Math.PI}>
        <planeGeometry args={[W, H]} />
        <meshStandardMaterial map={tex.back} roughness={0.95} />
      </mesh>
      <mesh position={[0, H / 2, -1]}>
        <planeGeometry args={[W, H]} />
        <meshStandardMaterial color="#040404" roughness={1} />
      </mesh>
      <mesh position={[0, H, D / 2 - 1]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[W, D + 2]} />
        <meshStandardMaterial color={ceiling} roughness={1} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.25, 0.9]} receiveShadow>
        <boxGeometry args={[W, 0.5, 1.8]} />
        <meshStandardMaterial color="#0a0a0b" roughness={0.9} />
      </mesh>
      <mesh position={[0, lastY + 0.5, Math.min(D - 0.05, lastZ + st.rowSpacing * 0.75)]}>
        <boxGeometry args={[W * 0.9, 0.06, 0.08]} />
        <meshStandardMaterial color="#1a1a1c" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
}
