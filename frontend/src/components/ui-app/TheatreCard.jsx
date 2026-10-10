import { ArrowUpRight } from "lucide-react";
import { getSeats } from "@/lib/seat-geometry";

// Card artwork is a plan drawing generated from the theatre's actual configuration.
function PlanArt({ t }) {
  const seats = getSeats(t.id);
  const { width: W, depth: D } = t.room;
  const s = t.screen;
  const curve = s.curveRadius ? `M${-s.width / 2},${(s.width * s.width) / (8 * s.curveRadius)} Q0,${-(s.width * s.width) / (8 * s.curveRadius)} ${s.width / 2},${(s.width * s.width) / (8 * s.curveRadius)}` : `M${-s.width / 2},0 L${s.width / 2},0`;
  return (
    <svg viewBox={`${-W / 2 - 1} -2 ${W + 2} ${D + 3}`} className="h-full w-full">
      <path d={curve} stroke="#f3f4f6" strokeWidth={0.25} fill="none" strokeLinecap="round" />
      <path d={`M${-s.width / 2},0 L${-W / 2},${D * 0.9} L${W / 2},${D * 0.9} L${s.width / 2},0 Z`} fill="url(#beam)" opacity={0.5} />
      <defs>
        <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.14" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      {seats.map((p) => (
        <rect key={p.id} x={p.position[0] - t.seating.pitch * 0.36} y={p.position[2] - 0.22} width={t.seating.pitch * 0.72} height={0.44} rx={0.1} fill={t.lighting.aisle} opacity={0.75} stroke="rgba(255,255,255,0.08)" strokeWidth={0.03} />
      ))}
    </svg>
  );
}

export function TheatreCard({ t, onSelect, index }) {
  return (
    <button
      data-testid={`theatre-card-${t.id}`}
      onClick={() => onSelect(t.id)}
      style={{ animationDelay: `${index * 80}ms` }}
      className="theatre-card group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0e0e12] text-left animate-fade-up"
    >
      <div className="relative h-56 overflow-hidden bg-gradient-to-b from-black to-[#0e0e12] p-4">
        <div className="h-full w-full transition-transform duration-700 group-hover:scale-[1.04]"><PlanArt t={t} /></div>
        <span className="absolute left-4 top-4 font-mono text-[10px] uppercase tracking-[0.3em] text-gray-500">Theatre {t.code}</span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-heading text-2xl uppercase tracking-wide text-gray-100">{t.name}</h3>
          <ArrowUpRight className="h-5 w-5 shrink-0 text-gray-600 transition-[color,transform] duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-red-500" />
        </div>
        <p className="mt-1 text-sm text-gray-400">{t.description}</p>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] uppercase tracking-wider text-gray-500">
          <span>{t.screen.width} m screen</span><span>{t.screen.aspectLabel}</span><span>{getSeats(t.id).length} seats</span><span>{t.speakers.length} speakers</span>
        </div>
      </div>
    </button>
  );
}
