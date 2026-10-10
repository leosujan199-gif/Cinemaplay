import { useLayoutEffect, useRef } from "react";
import { useCinema } from "@/store/cinema-store";

function Speaker({ sp, aim }) {
  const ref = useRef();
  const active = useCinema((s) => s.speakerTest === sp.id || s.speakerTest === "ALL" || s.speakerTest === sp.ch);
  useLayoutEffect(() => {
    ref.current.lookAt(...aim);
  }, [aim]);
  const sub = sp.kind === "sub";
  const centre = sp.kind === "centre";
  const tower = sp.group === "front";
  const [w, h, d] = sub ? [0.9, 0.7, 0.7] : centre ? [1.2, 0.35, 0.35] : tower ? [0.42, 1.2, 0.4] : [0.42, 0.62, 0.32];
  const cones = sub ? [[0, 0, 0.28]] : centre ? [[-0.3, 0, 0.1], [0.3, 0, 0.1]] : [[0, -h * 0.18, 0.15], [0, h * 0.28, 0.06]];
  return (
    <group ref={ref} position={sp.pos}>
      <mesh castShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color="#141416" roughness={0.6} metalness={0.2} />
      </mesh>
      {cones.map((c, i) => (
        <mesh key={i} position={[c[0], c[1], d / 2 + 0.005]}>
          <circleGeometry args={[sub ? c[2] : c[2] + 0.02, 24]} />
          <meshStandardMaterial color={active ? "#e3343c" : "#24242a"} emissive={active ? "#e3343c" : "#000"} emissiveIntensity={active ? 2 : 0} roughness={0.4} metalness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

export function SpeakerSystem({ theatre }) {
  const aim = [0, theatre.seating.eyeHeight + theatre.seating.rise * theatre.seating.rows * 0.5, theatre.seating.firstZ + theatre.seating.rows * theatre.seating.rowSpacing * 0.5];
  return (
    <group>
      {theatre.speakers.filter((s) => !s.hidden).map((sp) => (
        <Speaker key={sp.id} sp={sp} aim={sp.group === "overhead" ? [sp.pos[0], 0, sp.pos[2]] : aim} />
      ))}
    </group>
  );
}
