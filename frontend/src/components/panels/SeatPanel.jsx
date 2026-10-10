import { toast } from "sonner";
import { useCinema, selectSeat, useTheatre, useSelectedSeat } from "@/store/cinema-store";
import { getSeats, bestSeat } from "@/lib/seat-geometry";
import { SeatMap, SeatLegend } from "@/components/seating/SeatMap";
import { SeatInformation } from "@/components/seating/SeatInformation";
import { BestSeatSelector } from "@/components/seating/BestSeatSelector";

export function SeatPanel() {
  const theatre = useTheatre();
  const seat = useSelectedSeat();
  const priority = useCinema((s) => s.seatPriority);
  const rec = bestSeat(getSeats(theatre.id), priority);
  const pick = (id) => {
    selectSeat(theatre.id, id);
    const s = getSeats(theatre.id).find((x) => x.id === id);
    toast(`Moved to row ${s.row}, seat ${s.number}`, { description: "Playback continues" });
  };
  return (
    <div className="space-y-4">
      <BestSeatSelector theatre={theatre} priority={priority} onSelect={pick} />
      <div className="h-64 rounded-xl border border-white/10 bg-black/40 sm:h-72"><SeatMap theatre={theatre} selectedId={seat.id} priority={priority} onSelect={pick} compact /></div>
      <SeatLegend />
      <SeatInformation seat={seat} priority={priority} recommended={rec.id === seat.id} />
    </div>
  );
}
