import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { Instances, Instance } from "@react-three/drei";
import { useCinema } from "@/store/cinema-store";

const Emissive = ({ color, i = 2 }) => <meshStandardMaterial color={color} emissive={color} emissiveIntensity={i} toneMapped={false} />;

function aisleXs(t) {
  const st = t.seating;
  const total = st.blocks.reduce((a, n) => a + n * st.pitch, 0) + st.aisle * (st.blocks.length - 1);
  const xs = [-total / 2 - 0.45, total / 2 + 0.45];
  let x = -total / 2;
  st.blocks.slice(0, -1).forEach((n) => { x += n * st.pitch; xs.push(x + st.aisle / 2); x += st.aisle; });
  return xs;
}

function StepLights({ theatre, color }) {
  const st = theatre.seating;
  const xs = aisleXs(theatre);
  const items = [];
  for (let r = 0; r < st.rows; r++) for (const x of xs) items.push([x, r * st.rise + 0.03, st.firstZ + (r - 0.5) * st.rowSpacing + 0.02]);
  return (
    <Instances limit={items.length}>
      <boxGeometry args={[0.28, 0.025, 0.02]} />
      <Emissive color={color} i={3} />
      {items.map((p, i) => <Instance key={i} position={p} />)}
    </Instances>
  );
}

function WallPanels({ theatre, count, w, h, y, depth = 0.08, color, rotZ = 0 }) {
  const { width: W, depth: D } = theatre.room;
  const items = [];
  for (let i = 0; i < count; i++) {
    const z = 1.5 + ((i + 0.5) / count) * (D - 2.5);
    items.push([-W / 2 + depth / 2, z], [W / 2 - depth / 2, z]);
  }
  return (
    <Instances limit={items.length}>
      <boxGeometry args={[depth, h, w]} />
      <meshStandardMaterial color={color} roughness={1} />
      {items.map(([x, z], i) => <Instance key={i} position={[x, y, z]} rotation={[rotZ, 0, 0]} />)}
    </Instances>
  );
}

function Sconces({ theatre, color, y }) {
  const { width: W, depth: D } = theatre.room;
  const n = theatre.lighting.sconceCount;
  const items = [];
  for (let i = 0; i < n; i++) {
    const z = 2 + ((i + 0.5) / n) * (D - 4);
    items.push([-W / 2 + 0.06, y, z], [W / 2 - 0.06, y, z]);
  }
  return (
    <Instances limit={items.length}>
      <cylinderGeometry args={[0.09, 0.09, 0.32, 16, 1, false, 0, Math.PI]} />
      <Emissive color={color} i={0.9} />
      {items.map((p, i) => <Instance key={i} position={p} rotation={[0, p[0] < 0 ? Math.PI / 2 : -Math.PI / 2, 0]} />)}
    </Instances>
  );
}

function ProjectorBooth({ theatre }) {
  const { depth: D } = theatre.room;
  const st = theatre.seating;
  const y = (st.rows - 1) * st.rise + 3.2;
  const beam = useMemo(() => {
    const len = D - 0.2;
    const g = new THREE.ConeGeometry(theatre.screen.width * 0.42, len, 32, 1, true);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, len / 2);
    return g;
  }, [D, theatre.screen.width]);
  useEffect(() => () => beam.dispose(), [beam]);
  const cy = theatre.screen.bottom + theatre.screen.height / 2;
  const dir = new THREE.Vector3(0, cy - y, -D).normalize();
  const rot = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir));
  return (
    <group>
      <mesh position={[0, y, D - 0.02]} rotation-y={Math.PI}>
        <planeGeometry args={[1.2, 0.5]} />
        <Emissive color="#fff3dc" i={1.2} />
      </mesh>
      <mesh geometry={beam} position={[0, y, D - 0.1]} rotation={[rot.x, rot.y, rot.z]} scale={[1, 1, -1]}>
        <meshBasicMaterial color="#fff2d6" transparent opacity={0.012} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  );
}

function StarCeiling({ theatre, count }) {
  const { width: W, depth: D, height: H } = theatre.room;
  const geo = useMemo(() => {
    const p = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      p[i * 3] = (Math.random() - 0.5) * (W - 0.4);
      p[i * 3 + 1] = H - 0.02;
      p[i * 3 + 2] = Math.random() * (D - 0.5);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return g;
  }, [W, D, H, count]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <points geometry={geo}>
      <pointsMaterial size={0.03} color="#fff6e0" sizeAttenuation toneMapped={false} />
    </points>
  );
}

function LedStrips({ theatre, color, y }) {
  const { width: W, depth: D } = theatre.room;
  return (
    <group>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 - 0.03), y, D / 2]}>
          <boxGeometry args={[0.02, 0.03, D - 1]} />
          <Emissive color={color} i={2.5} />
        </mesh>
      ))}
    </group>
  );
}

function FxHardware({ theatre }) {
  const { width: W, height: H } = theatre.room;
  const s = theatre.screen;
  const items = [-1, 1].flatMap((side) => [0, 1, 2].map((i) => [side * (s.width / 2 + 1.2), s.bottom + 0.8 + i * 1.6, -0.6]));
  return (
    <group>
      {items.map((p, i) => (
        <group key={i} position={p}>
          <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.32, 0.32, 0.2, 24]} /><meshStandardMaterial color="#1c1e22" metalness={0.7} roughness={0.4} /></mesh>
          <mesh position={[0, 0, 0.11]}><ringGeometry args={[0.05, 0.28, 24]} /><meshStandardMaterial color="#383b40" metalness={0.8} roughness={0.3} /></mesh>
        </group>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (W / 2 - 0.1), H - 0.6, 4]}>
          <boxGeometry args={[0.15, 0.25, 0.8]} />
          <Emissive color="#e8f2ff" i={0.6} />
        </mesh>
      ))}
    </group>
  );
}

function AccentStrip({ theatre }) {
  const accent = useCinema((s) => s.accent) || theatre.lighting.sconce;
  const { width: W, depth: D, height: H } = theatre.room;
  return (
    <group>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 - 0.05), H - 0.12, D / 2 - 0.5]}>
          <boxGeometry args={[0.04, 0.04, D]} />
          <Emissive color={accent} i={1.8} />
        </mesh>
      ))}
      <mesh position={[0, H - 0.12, D - 0.05]}>
        <boxGeometry args={[W, 0.04, 0.04]} />
        <Emissive color={accent} i={1.8} />
      </mesh>
    </group>
  );
}

// Theatre-specific architecture layered on top of the shared shell.
export function TheatreDetails({ theatre, quality }) {
  const H = theatre.room.height;
  const l = theatre.lighting;
  switch (theatre.id) {
    case "standard":
      return (
        <group>
          <WallPanels theatre={theatre} count={7} w={1.9} h={H * 0.45} y={H * 0.52} color="#3b2523" />
          <Sconces theatre={theatre} color={l.sconce} y={2.6} />
          <StepLights theatre={theatre} color={l.aisle} />
          <ProjectorBooth theatre={theatre} />
        </group>
      );
    case "imax":
      return (
        <group>
          <WallPanels theatre={theatre} count={16} w={0.5} h={H * 0.7} y={H * 0.5} depth={0.2} color="#1d232c" />
          <LedStrips theatre={theatre} color="#6f8db0" y={H - 0.4} />
          <StepLights theatre={theatre} color={l.aisle} />
        </group>
      );
    case "dolby":
      return (
        <group>
          <WallPanels theatre={theatre} count={9} w={1.4} h={1.4} y={H * 0.55} depth={0.12} color="#101011" rotZ={Math.PI / 4} />
          <LedStrips theatre={theatre} color={l.aisle} y={0.35} />
          <StepLights theatre={theatre} color={l.aisle} />
        </group>
      );
    case "4dx":
      return (
        <group>
          <WallPanels theatre={theatre} count={6} w={2} h={H * 0.5} y={H * 0.5} color="#1f2127" />
          <FxHardware theatre={theatre} />
          <StepLights theatre={theatre} color={l.aisle} />
        </group>
      );
    case "luxury":
      return (
        <group>
          <WallPanels theatre={theatre} count={22} w={0.09} h={H - 0.6} y={H / 2} depth={0.1} color="#5a3a24" />
          <Sconces theatre={theatre} color={l.sconce} y={1.9} />
          <StarCeiling theatre={theatre} count={quality.particles} />
          <AccentStrip theatre={theatre} />
          <mesh rotation-x={-Math.PI / 2} position={[0, 0.005, 4.6]} receiveShadow>
            <planeGeometry args={[6, 3.2]} />
            <meshStandardMaterial color="#3a2a22" roughness={1} />
          </mesh>
        </group>
      );
    default:
      return null;
  }
}
