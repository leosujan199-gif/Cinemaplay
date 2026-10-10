import { Check, AlertCircle } from "lucide-react";
import { explainSeat, scoreSeat, ratingFor } from "@/lib/seat-geometry";
import { RATING_COLOR } from "./SeatMap";

const LABEL = { great: "Great view", good: "Good view", less: "Less optimal view" };

function Stat({ label, value, id }) {
  return (
    <div className="rounded-lg border border-white/5 bg-white/[0.03] px-3 py-2">
      <p className="font-mono text-[10px] uppercase tracking-wider text-gray-500">{label}</p>
      <p data-testid={id} className="mt-0.5 font-mono text-sm text-gray-100">{value}</p>
    </div>
  );
}

export function SeatInformation({ seat, priority, recommended }) {
  const m = seat.metrics;
  const score = scoreSeat(m, priority);
  const rating = ratingFor(score);
  const { pros, cons } = explainSeat(m);
  return (
    <div data-testid="seat-information" className="space-y-3">
      <div className="flex items-end justify-between">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-gray-500">Selected seat</p>
          <p data-testid="seat-info-label" className="font-heading text-3xl uppercase tracking-wide text-gray-100">Row {seat.row} · Seat {seat.number}</p>
        </div>
        <span data-testid="seat-info-rating" className="rounded-full px-2.5 py-1 text-[11px] font-medium" style={{ background: `${RATING_COLOR[rating]}22`, color: RATING_COLOR[rating] }}>
          {LABEL[rating]}{recommended ? " · Recommended" : ""}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat id="seat-info-distance" label="Distance" value={`${m.distance.toFixed(1)} m`} />
        <Stat id="seat-info-h-angle" label="Horizontal angle" value={`${m.hAngle >= 0 ? "+" : ""}${m.hAngle.toFixed(1)}°`} />
        <Stat id="seat-info-v-angle" label="Vertical angle" value={`${m.vAngle >= 0 ? "↑" : "↓"} ${Math.abs(m.vAngle).toFixed(1)}°`} />
        <Stat id="seat-info-fov" label="Screen width in view" value={`${m.hFov.toFixed(0)}° (target ${m.target}°)`} />
        <Stat id="seat-info-immersion" label="Immersion" value={`${m.immersion}% of 120° field`} />
        <Stat id="seat-info-score" label="Geometry score" value={`${Math.round(score * 100)} / 100`} />
      </div>
      <ul className="space-y-1.5 text-xs leading-relaxed">
        {pros.map((p) => <li key={p} className="flex gap-2 text-gray-300"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green-500" />{p}</li>)}
        {cons.map((p) => <li key={p} className="flex gap-2 text-gray-400"><AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />{p}</li>)}
      </ul>
      <p className="text-[10px] leading-relaxed text-gray-600">Computed from the seat's eye position ({seat.eye.map((v) => v.toFixed(2)).join(", ")} m) against the screen centre and edges of this auditorium.</p>
    </div>
  );
}
