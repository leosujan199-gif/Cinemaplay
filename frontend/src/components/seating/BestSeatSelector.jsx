import { Sparkles } from "lucide-react";
import { PRIORITIES, bestSeat, getSeats } from "@/lib/seat-geometry";
import { setCinema } from "@/store/cinema-store";
import { Segmented } from "@/components/panels/GlassPanel";

export function BestSeatSelector({ theatre, priority, onSelect }) {
  const choose = () => {
    const b = bestSeat(getSeats(theatre.id), priority);
    onSelect(b.id);
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Segmented id="seat-priority" value={priority} onChange={(v) => setCinema({ seatPriority: v })} options={Object.entries(PRIORITIES).map(([k, p]) => ({ value: k, label: p.label }))} />
      <button data-testid="choose-best-seat-btn" onClick={choose} className="btn-ghost !py-1.5 !text-xs"><Sparkles className="h-3.5 w-3.5 text-amber-400" /> Choose best seat</button>
    </div>
  );
}
