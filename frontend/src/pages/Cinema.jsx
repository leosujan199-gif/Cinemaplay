import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { CinemaScene } from "@/components/cinema/CinemaScene";
import { PlaybackControls, useCinemaShortcuts } from "@/components/player/PlaybackControls";
import { VideoSourcePicker } from "@/components/player/VideoSourcePicker";
import { VideoLinkModal } from "@/components/player/VideoLinkPlayer";
import { useLocalVideoPicker, useVideoDrop, DropOverlay } from "@/components/player/LocalVideoPlayer";
import { GlassPanel } from "@/components/panels/GlassPanel";
import { AudioSettings } from "@/components/audio/AudioSettings";
import { TheatreSettingsPanel } from "@/components/panels/TheatreSettingsPanel";
import { SeatPanel } from "@/components/panels/SeatPanel";
import { EffectsPanel, HelpPanel } from "@/components/panels/EffectsPanel";
import { Logo } from "@/components/ui-app/Logo";
import { useCinema, setCinema, useTheatre, useSelectedSeat } from "@/store/cinema-store";
import { watchFullscreen } from "@/lib/fullscreen";
import { THEATRES } from "@/lib/theatre-config";
import { gpuInfo } from "@/lib/graphics";
import { engine } from "@/components/audio/AudioEngine";

function TopBar() {
  const navigate = useNavigate();
  const theatre = useTheatre();
  const seat = useSelectedSeat();
  const mode = useCinema((s) => s.cameraMode);
  return (
    <div data-testid="top-bar" className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between p-4 sm:p-5">
      <div className="pointer-events-auto flex items-center gap-3">
        <button data-testid="cinema-back-btn" aria-label="Back to lobby" onClick={() => navigate("/")} className="ctrl-btn glass"><ArrowLeft className="h-4 w-4" /></button>
        <Logo className="hidden sm:inline-flex" />
      </div>
      <button data-testid="cinema-seat-chip" onClick={() => setCinema({ panel: "seat" })} className="pointer-events-auto glass rounded-full px-4 py-2 text-right">
        <span className="block font-mono text-[10px] uppercase tracking-[0.2em] text-gray-500">Theatre {theatre.code} · {theatre.name}</span>
        <span data-testid="cinema-current-seat" className="block text-sm text-gray-100">{mode === "overview" ? "Overview camera" : `Row ${seat.row} · Seat ${seat.number}`}</span>
      </button>
    </div>
  );
}

export default function Cinema() {
  const panel = useCinema((s) => s.panel);
  const lightsOff = useCinema((s) => s.lightsOff);
  const theatre = useTheatre();
  const pick = useLocalVideoPicker();
  const [over, dropProps] = useVideoDrop();
  useCinemaShortcuts();
  useEffect(() => watchFullscreen(), []);
  useEffect(() => {
    const s = useCinema.getState();
    setCinema({ cameraMode: "seated" });
    const seat = s.seatByTheatre[s.theatreId];
    toast(`Welcome to ${THEATRES[s.theatreId].name}`, { description: seat ? `Seat ${seat}` : "Best seat selected for you" });
    return () => setCinema({ panel: null });
  }, []);
  useEffect(() => {
    document.body.classList.toggle("theater-lights-off", !!lightsOff);
    return () => document.body.classList.remove("theater-lights-off");
  }, [lightsOff]);
  useEffect(() => { if (theatre.id !== "4dx" && panel === "effects") setCinema({ panel: null }); }, [theatre.id, panel]);
  return (
    <div data-testid="cinema-page" className="fixed inset-0 overflow-hidden bg-black" {...dropProps} onPointerDown={() => engine.resume()}>
      <CinemaScene mode="seated" listen />
      <TopBar />
      {gpuInfo().software && (
        <p data-testid="software-gpu-notice" className="pointer-events-none absolute left-1/2 top-20 z-30 -translate-x-1/2 rounded-full border border-amber-700/40 bg-black/80 px-4 py-1.5 text-[11px] text-amber-200">
          Hardware acceleration appears to be off — the 3D cinema will be slow. Enable it in your browser settings and set Graphics to Low.
        </p>
      )}
      <VideoSourcePicker openPicker={pick} />
      <PlaybackControls openPicker={pick} />
      <GlassPanel id="audio-settings-panel" title="Audio" open={panel === "audio"}><AudioSettings /></GlassPanel>
      <GlassPanel id="theatre-settings-panel" title="Theatre" open={panel === "theatre"}><TheatreSettingsPanel /></GlassPanel>
      <GlassPanel id="seat-panel" title="Change seat" open={panel === "seat"} wide><SeatPanel /></GlassPanel>
      <GlassPanel id="effects-panel" title="4DX effects · simulated" open={panel === "effects"}><EffectsPanel /></GlassPanel>
      <GlassPanel id="help-panel" title="Shortcuts" open={panel === "help"}><HelpPanel /></GlassPanel>
      <VideoLinkModal />
      <DropOverlay show={over} />
    </div>
  );
}

