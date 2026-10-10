import { memo, useEffect, useMemo, useRef, useState } from "react";
import { ZoomIn, ZoomOut, Maximize2, Box } from "lucide-react";
import { getSeats, rateSeats, bestSeat } from "@/lib/seat-geometry";

export const RATING_COLOR = { great: "#22c55e", good: "#3b82f6", less: "#6b7280", selected: "#ef4444", recommended: "#fbbf24" };

const SeatMarker = memo(function SeatMarker({ seat, rating, selected, recommended, w, h }) {
  const fill = selected ? RATING_COLOR.selected : RATING_COLOR[rating];
  return (
    <g transform={`translate(${seat.position[0]} ${seat.position[2]}) rotate(${(-seat.yaw * 180) / Math.PI})`} data-seat={seat.id}>
      <rect data-testid={`seat-${seat.id}`} role="button" aria-label={`Row ${seat.row} seat ${seat.number}, ${rating} view`} x={-w / 2} y={-h / 2} width={w} height={h} rx={w * 0.22} fill={fill} opacity={selected ? 1 : 0.88} className="seat-marker" />
      <rect x={-w / 2} y={h / 2 - h * 0.22} width={w} height={h * 0.22} rx={w * 0.1} fill="rgba(0,0,0,0.35)" pointerEvents="none" />
      {recommended && !selected && <circle r={Math.max(w, h) * 0.72} fill="none" stroke={RATING_COLOR.recommended} strokeWidth={0.07} pointerEvents="none" />}
      {selected && <circle r={Math.max(w, h) * 0.8} fill="none" stroke="#fff" strokeWidth={0.06} pointerEvents="none" className="animate-pulse" />}
    </g>
  );
});

function ScreenShape({ theatre }) {
  const s = theatre.screen;
  let d;
  if (s.curveRadius) {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const th = ((i / 24 - 0.5) * s.width) / s.curveRadius;
      pts.push(`${(s.curveRadius * Math.sin(th)).toFixed(3)},${(s.curveRadius * (1 - Math.cos(th))).toFixed(3)}`);
    }
    d = "M" + pts.join(" L");
  } else d = `M${-s.width / 2},0 L${s.width / 2},0`;
  return (
    <g>
      <path d={d} stroke="#f3f4f6" strokeWidth={0.22} fill="none" strokeLinecap="round" style={{ filter: "drop-shadow(0 0 0.6px rgba(255,255,255,0.8))" }} />
      <text x={0} y={-0.6} textAnchor="middle" fontSize={0.55} fill="#9ca3af" letterSpacing={0.3} className="font-mono">{`SCREEN · ${s.width} M`}</text>
    </g>
  );
}

function usePanZoom(initial, svgRef) {
  const [vb, setVb] = useState(initial);
  const drag = useRef({ moved: false, pts: new Map(), start: null });
  useEffect(() => setVb(initial), [initial]);
  const toWorld = (cx, cy, v = vb) => {
    const r = svgRef.current.getBoundingClientRect();
    const sc = Math.max(v.w / r.width, v.h / r.height);
    const ox = v.x + (v.w - r.width * sc) / 2;
    const oy = v.y + (v.h - r.height * sc) / 2;
    return [ox + (cx - r.left) * sc, oy + (cy - r.top) * sc, sc];
  };
  const zoomAt = (factor, cx, cy) => setVb((v) => {
    const w = Math.min(initial.w * 1.5, Math.max(initial.w / 6, v.w * factor));
    const f = w / v.w;
    const [wx, wy] = cx == null ? [v.x + v.w / 2, v.y + v.h / 2] : toWorld(cx, cy, v);
    return { x: wx - (wx - v.x) * f, y: wy - (wy - v.y) * f, w, h: v.h * f };
  });
  useEffect(() => {
    const el = svgRef.current;
    const onWheel = (e) => { e.preventDefault(); zoomAt(e.deltaY > 0 ? 1.12 : 0.89, e.clientX, e.clientY); };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });
  const handlers = {
    onPointerDown: (e) => { drag.current.pts.set(e.pointerId, [e.clientX, e.clientY]); drag.current.moved = false; drag.current.start = [e.clientX, e.clientY]; },
    onPointerMove: (e) => {
      const d = drag.current;
      if (!d.pts.has(e.pointerId)) return;
      const prev = d.pts.get(e.pointerId);
      if (d.pts.size === 2) {
        const [a, b] = [...d.pts.values()];
        const before = Math.hypot(a[0] - b[0], a[1] - b[1]);
        d.pts.set(e.pointerId, [e.clientX, e.clientY]);
        const [a2, b2] = [...d.pts.values()];
        const after = Math.hypot(a2[0] - b2[0], a2[1] - b2[1]);
        if (before > 0) zoomAt(before / after, (a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2);
        d.moved = true;
        return;
      }
      d.pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (Math.hypot(e.clientX - d.start[0], e.clientY - d.start[1]) > 6) d.moved = true;
      if (!d.moved) return;
      const [, , sc] = toWorld(0, 0);
      setVb((v) => ({ ...v, x: v.x - (e.clientX - prev[0]) * sc, y: v.y - (e.clientY - prev[1]) * sc }));
    },
    onPointerUp: (e) => drag.current.pts.delete(e.pointerId),
    onPointerCancel: (e) => drag.current.pts.delete(e.pointerId),
  };
  return { vb, handlers, zoomAt, reset: () => setVb(initial), wasDrag: () => drag.current.moved };
}

export function SeatMap({ theatre, selectedId, priority, onSelect, compact }) {
  const seats = getSeats(theatre.id);
  const ratings = useMemo(() => rateSeats(seats, priority), [seats, priority]);
  const rec = useMemo(() => bestSeat(seats, priority), [seats, priority]);
  const [persp, setPersp] = useState(!compact);
  const svgRef = useRef();
  const { width: W, depth: D } = theatre.room;
  const initial = useMemo(() => {
    const st = theatre.seating;
    const lastZ = st.firstZ + st.rows * st.rowSpacing + 0.5;
    return { x: -W / 2 - 0.8, y: -1.8, w: W + 1.6, h: Math.min(D, lastZ) + 2.6 };
  }, [theatre, W, D]);
  const pz = usePanZoom(initial, svgRef);
  const st = theatre.seating;
  const sw = st.pitch * 0.8;
  const sh = Math.min(st.rowSpacing * 0.62, st.type === "standard" || st.type === "fx" ? 0.52 : 0.95);
  const rows = useMemo(() => [...new Map(seats.map((s) => [s.row, s])).values()], [seats]);
  const click = (e) => {
    if (pz.wasDrag()) return;
    const g = e.target.closest?.("[data-seat]");
    if (g) onSelect(g.getAttribute("data-seat"));
  };
  return (
    <div className="relative h-full w-full select-none" data-testid="seat-map">
      <div className="h-full w-full [perspective:1100px]">
        <svg
          ref={svgRef}
          viewBox={`${pz.vb.x} ${pz.vb.y} ${pz.vb.w} ${pz.vb.h}`}
          className="h-full w-full touch-none transition-transform duration-500"
          style={{ transform: persp ? "rotateX(32deg) scale(1.04)" : "none", transformOrigin: "50% 70%" }}
          onClick={click}
          {...pz.handlers}
        >
          <ScreenShape theatre={theatre} />
          {rows.map((s) => (
            <text key={s.row} x={-W / 2 - 0.35} y={s.position[2] + 0.18} fontSize={0.42} fill="#6b7280" textAnchor="middle" className="font-mono">{s.row}</text>
          ))}
          {seats.map((s) => (
            <SeatMarker key={s.id} seat={s} rating={ratings[s.id].rating} selected={s.id === selectedId} recommended={s.id === rec.id} w={sw} h={sh} />
          ))}
        </svg>
      </div>
      <div className="absolute right-2 top-2 flex flex-col gap-1">
        <button data-testid="seat-map-zoom-in" aria-label="Zoom in" onClick={() => pz.zoomAt(0.8)} className="ctrl-btn glass"><ZoomIn className="h-4 w-4" /></button>
        <button data-testid="seat-map-zoom-out" aria-label="Zoom out" onClick={() => pz.zoomAt(1.25)} className="ctrl-btn glass"><ZoomOut className="h-4 w-4" /></button>
        <button data-testid="seat-map-reset" aria-label="Reset view" onClick={pz.reset} className="ctrl-btn glass"><Maximize2 className="h-4 w-4" /></button>
        <button data-testid="seat-map-perspective" aria-label="Toggle perspective" onClick={() => setPersp((p) => !p)} className={`ctrl-btn glass ${persp ? "text-red-400" : ""}`}><Box className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

export function SeatLegend() {
  const items = [["great", "Great view"], ["good", "Good view"], ["less", "Less optimal"], ["selected", "Selected"], ["recommended", "Recommended"]];
  return (
    <div data-testid="seat-legend" className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-gray-400">
      {items.map(([k, l]) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={k === "recommended" ? { border: `1.5px solid ${RATING_COLOR[k]}` } : { background: RATING_COLOR[k] }} />{l}
        </span>
      ))}
    </div>
  );
}
