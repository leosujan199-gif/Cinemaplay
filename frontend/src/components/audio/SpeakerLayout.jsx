import { useCinema } from "@/store/cinema-store";

// Top-down speaker plan derived from the active theatre's real speaker coordinates.
export function SpeakerLayout({ theatre, listener, onTest }) {
  const testing = useCinema((s) => s.speakerTest);
  const { width: W, depth: D } = theatre.room;
  const s = theatre.screen;
  const pad = 1;
  const vb = `${-W / 2 - pad} ${-1.5 - pad} ${W + pad * 2} ${D + 1.5 + pad * 2}`;
  const color = { front: "#e5e7eb", side: "#9ca3af", rear: "#9ca3af", overhead: "#60a5fa", sub: "#f59e0b" };
  return (
    <svg data-testid="speaker-layout-diagram" viewBox={vb} className="w-full rounded-xl border border-white/10 bg-black/40" style={{ maxHeight: 260 }}>
      <rect x={-W / 2} y={-1} width={W} height={D + 1} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={0.06} />
      <line x1={-s.width / 2} y1={0} x2={s.width / 2} y2={0} stroke="#f3f4f6" strokeWidth={0.18} strokeLinecap="round" />
      {theatre.speakers.map((sp) => {
        const isTesting = testing === sp.id || testing === "ALL" || testing === sp.ch;
        return (
          <g key={sp.id} data-testid={`speaker-dot-${sp.id}`} onClick={() => onTest?.(sp)} className={onTest ? "cursor-pointer" : ""}>
            <circle
              cx={sp.pos[0]}
              cy={sp.pos[2]}
              r={isTesting ? 0.7 : 0.42}
              fill={isTesting ? "#ef4444" : color[sp.group]}
              opacity={sp.group === "overhead" ? 0.75 : 1}
            >
              <title>{sp.label}</title>
            </circle>
          </g>
        );
      })}
      {listener && (
        <g>
          <circle cx={listener[0]} cy={listener[2]} r={0.5} fill="#ef4444" />
          <circle cx={listener[0]} cy={listener[2]} r={1.1} fill="none" stroke="#ef4444" strokeWidth={0.08} opacity={0.6} />
        </g>
      )}
    </svg>
  );
}
