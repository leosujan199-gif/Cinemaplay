import { useCinema, sitDown } from "@/store/cinema-store";
import { Armchair } from "lucide-react";

/**
 * In-world 3D highlight ring rendered around the nearest seat when walking
 */
export function SeatHighlightRing() {
  const nearSeat = useCinema((s) => s.nearSeat);
  const cameraMode = useCinema((s) => s.cameraMode);
  const isWalking = cameraMode === "walk-first" || cameraMode === "walk-third";

  if (!isWalking || !nearSeat?.position) return null;

  const [x, y, z] = nearSeat.position;
  return (
    <group position={[x, y + 0.05, z]}>
      {/* Outer subtle glow ring */}
      <mesh rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.38, 0.46, 32]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.65} />
      </mesh>
      {/* Inner highlight dot */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, 0]}>
        <circleGeometry args={[0.15, 24]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.25} />
      </mesh>
    </group>
  );
}

/**
 * 2D HUD prompt indicating the nearest seat with interactive Sit Down action
 */
export function InteractiveSeatPromptHUD() {
  const nearSeat = useCinema((s) => s.nearSeat);
  const cameraMode = useCinema((s) => s.cameraMode);
  const isWalking = cameraMode === "walk-first" || cameraMode === "walk-third";

  if (!isWalking || !nearSeat) return null;

  return (
    <div
      data-testid="interactive-seat-prompt"
      className="pointer-events-auto fixed bottom-24 left-1/2 z-40 -translate-x-1/2 animate-in fade-in slide-in-from-bottom-3 duration-300"
    >
      <button
        onClick={() => sitDown(nearSeat.id)}
        aria-label={`Sit down in Row ${nearSeat.row}, Seat ${nearSeat.number}`}
        className="group flex items-center gap-2.5 rounded-full border border-amber-400/50 bg-black/85 px-4 py-2 text-sm font-medium text-amber-200 shadow-xl backdrop-blur-md transition-all hover:scale-105 hover:border-amber-300 hover:bg-black hover:text-white"
      >
        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/20 text-amber-300 group-hover:bg-amber-500 group-hover:text-black">
          <Armchair className="h-3.5 w-3.5" />
        </div>
        <span>
          Press <kbd className="rounded border border-amber-400/60 bg-amber-950/60 px-1.5 py-0.5 font-mono text-xs text-amber-100">E</kbd> or click to sit in{" "}
          <strong className="text-white">Row {nearSeat.row}, Seat {nearSeat.number}</strong>
        </span>
      </button>
    </div>
  );
}
