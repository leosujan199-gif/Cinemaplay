import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Map, Eye } from "lucide-react";
import { CinemaScene } from "@/components/cinema/CinemaScene";
import { SeatMap, SeatLegend } from "@/components/seating/SeatMap";
import { SeatInformation } from "@/components/seating/SeatInformation";
import { BestSeatSelector } from "@/components/seating/BestSeatSelector";
import { Logo } from "@/components/ui-app/Logo";
import { useCinema, setCinema, selectSeat, useTheatre, useSelectedSeat } from "@/store/cinema-store";
import { THEATRE_LIST } from "@/lib/theatre-config";
import { getSeats, bestSeat } from "@/lib/seat-geometry";
import { media } from "@/lib/media";

export default function SeatSelection() {
  const navigate = useNavigate();
  const theatre = useTheatre();
  const seat = useSelectedSeat();
  const priority = useCinema((s) => s.seatPriority);
  const cameraMode = useCinema((s) => s.cameraMode);
  const source = useCinema((s) => s.source);
  const rec = bestSeat(getSeats(theatre.id), priority);
  const pick = (id) => selectSeat(theatre.id, id);
  const enter = () => {
    setCinema({ cameraMode: "seated" });
    if (source && useCinema.getState().playback.status !== "playing") media.play();
    toast(`Seat confirmed: row ${seat.row}, seat ${seat.number}`);
    navigate("/cinema");
  };
  return (
    <div data-testid="seat-selection-page" className="flex min-h-screen flex-col bg-[#070709] text-gray-200 lg:h-screen lg:flex-row lg:overflow-hidden">
      <div className="relative h-[46vh] shrink-0 lg:h-full lg:flex-1">
        <CinemaScene mode="preview" />
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4 sm:p-5">
          <div className="pointer-events-auto flex items-center gap-3">
            <button data-testid="seat-back-btn" aria-label="Back" onClick={() => navigate("/")} className="ctrl-btn glass"><ArrowLeft className="h-4 w-4" /></button>
            <Logo className="hidden sm:inline-flex" />
          </div>
          <div className="pointer-events-auto glass flex rounded-full p-1">
            <button data-testid="preview-seat-view-btn" onClick={() => setCinema((s) => ({ cameraMode: "seated", viewNonce: s.viewNonce + 1 }))} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs ${cameraMode === "seated" ? "bg-red-700/80 text-white" : "text-gray-400"}`}><Eye className="h-3.5 w-3.5" /> View from seat</button>
            <button data-testid="preview-overview-btn" onClick={() => setCinema({ cameraMode: "overview" })} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs ${cameraMode === "overview" ? "bg-red-700/80 text-white" : "text-gray-400"}`}><Map className="h-3.5 w-3.5" /> Overview</button>
          </div>
        </div>
        <p className="pointer-events-none absolute bottom-4 left-5 font-mono text-[10px] uppercase tracking-[0.2em] text-gray-500">3D preview · drag to look around</p>
      </div>
      <aside className="flex w-full flex-col border-white/10 bg-[#0a0a0d] lg:w-[520px] lg:border-l">
        <div className="space-y-4 p-5 lg:flex-1 lg:overflow-y-auto thin-scroll">
          <div>
            <p className="eyebrow">Step 2 · Seating</p>
            <h1 className="font-heading text-4xl uppercase tracking-wide text-gray-50">Choose your seat</h1>
            {source && <p data-testid="seat-selected-source" className="mt-1 truncate text-xs text-gray-500">Now loaded: {source.name}</p>}
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1 thin-scroll" data-testid="seat-theatre-tabs">
            {THEATRE_LIST.map((t) => (
              <button key={t.id} data-testid={`seat-theatre-tab-${t.id}`} onClick={() => setCinema({ theatreId: t.id, cameraMode: "seated" })}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs transition-colors ${t.id === theatre.id ? "border-red-700 bg-red-950/40 text-gray-100" : "border-white/10 text-gray-400 hover:text-gray-100"}`}>
                {t.code} · {t.name}
              </button>
            ))}
          </div>
          <div className="h-[340px] rounded-2xl border border-white/10 bg-black/50 sm:h-[400px]"><SeatMap theatre={theatre} selectedId={seat.id} priority={priority} onSelect={pick} /></div>
          <SeatLegend />
          <BestSeatSelector theatre={theatre} priority={priority} onSelect={pick} />
          <SeatInformation seat={seat} priority={priority} recommended={rec.id === seat.id} />
        </div>
        <div className="sticky bottom-0 border-t border-white/10 bg-[#0a0a0d]/95 p-4 backdrop-blur">
          <button data-testid="enter-theatre-btn" onClick={enter} className="btn-primary w-full justify-center">Enter theatre · Row {seat.row} Seat {seat.number} <ArrowRight className="h-4 w-4" /></button>
        </div>
      </aside>
    </div>
  );
}
