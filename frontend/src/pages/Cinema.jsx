import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Ticket, Footprints, Armchair, Eye } from "lucide-react";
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
import { TicketVaultModal } from "@/components/panels/TicketVaultModal";
import { InteractiveSeatPromptHUD } from "@/components/cinema/InteractiveSeatPrompt";
import { Logo } from "@/components/ui-app/Logo";
import { useCinema, setCinema, useTheatre, useSelectedSeat, toggleWalkMode, standUp } from "@/store/cinema-store";
import { watchFullscreen } from "@/lib/fullscreen";
import { THEATRES } from "@/lib/theatre-config";
import { gpuInfo } from "@/lib/graphics";
import { engine } from "@/components/audio/AudioEngine";
import { mintTicketStubIfNeeded } from "@/lib/ticket-vault";

function TopBar({ onOpenVault }) {
  const navigate = useNavigate();
  const theatre = useTheatre();
  const seat = useSelectedSeat();
  const mode = useCinema((s) => s.cameraMode);
  const walkMode = useCinema((s) => s.walkMode);
  const isWalking = mode === "walk-first" || mode === "walk-third";

  return (
    <div data-testid="top-bar" className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between p-4 sm:p-5">
      <div className="pointer-events-auto flex items-center gap-3">
        <button data-testid="cinema-back-btn" aria-label="Back to lobby" onClick={() => navigate("/")} className="ctrl-btn glass">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <Logo className="hidden sm:inline-flex" />
      </div>

      <div className="pointer-events-auto flex items-center gap-2">
        {/* Ticket Stub Vault Button */}
        <button
          onClick={onOpenVault}
          aria-label="Ticket Stub Vault"
          className="glass flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium text-amber-300 hover:border-amber-400/50 hover:bg-amber-500/20 transition-all shadow-sm"
        >
          <Ticket className="h-3.5 w-3.5 text-amber-400" />
          <span className="hidden sm:inline">Ticket Vault</span>
        </button>

        {/* Walk / Explore Mode Toggle */}
        <button
          onClick={toggleWalkMode}
          aria-label={isWalking ? "Switch Walk View (V)" : "Walk Around Theatre (W)"}
          className={`glass flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-all ${
            isWalking ? "border-amber-500/50 bg-amber-500/20 text-amber-200" : "text-gray-200 hover:border-white/30"
          }`}
        >
          {isWalking ? <Eye className="h-3.5 w-3.5" /> : <Footprints className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">
            {isWalking ? (walkMode === "third" ? "3rd Person" : "1st Person") : "Walk Around"}
          </span>
        </button>

        {/* Seat / View Chip */}
        <button
          data-testid="cinema-seat-chip"
          onClick={() => setCinema({ panel: "seat" })}
          className="glass rounded-full px-4 py-1.5 text-right hover:border-white/30 transition-all"
        >
          <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-gray-400">
            Theatre {theatre.code} · {theatre.name}
          </span>
          <span data-testid="cinema-current-seat" className="block text-xs font-medium text-gray-100">
            {isWalking
              ? "Free Roam · WASD"
              : mode === "overview"
              ? "Overview Camera"
              : `Row ${seat.row} · Seat ${seat.number}`}
          </span>
        </button>
      </div>
    </div>
  );
}

export default function Cinema() {
  const panel = useCinema((s) => s.panel);
  const lightsOff = useCinema((s) => s.lightsOff);
  const theatre = useTheatre();
  const playback = useCinema((s) => s.playback);
  const source = useCinema((s) => s.source);
  const [vaultOpen, setVaultOpen] = useState(false);
  const pick = useLocalVideoPicker();
  const [over, dropProps] = useVideoDrop();

  useCinemaShortcuts();

  useEffect(() => watchFullscreen(), []);

  useEffect(() => {
    const s = useCinema.getState();
    setCinema({ cameraMode: "seated" });
    const seat = s.seatByTheatre[s.theatreId];
    toast(`Welcome to ${THEATRES[s.theatreId].name}`, {
      description: seat ? `Seat ${seat}` : "Best seat selected for you",
    });
    return () => setCinema({ panel: null });
  }, []);

  // Automatic Ticket Stub Minting at >= 80% movie progress
  useEffect(() => {
    if (playback.duration > 30 && playback.currentTime > 0) {
      mintTicketStubIfNeeded(playback, source);
    }
  }, [playback, source]);

  useEffect(() => {
    document.body.classList.toggle("theater-lights-off", !!lightsOff);
    return () => document.body.classList.remove("theater-lights-off");
  }, [lightsOff]);

  useEffect(() => {
    if (theatre.id !== "4dx" && panel === "effects") setCinema({ panel: null });
  }, [theatre.id, panel]);

  return (
    <div data-testid="cinema-page" className="fixed inset-0 overflow-hidden bg-black" {...dropProps} onPointerDown={() => engine.resume()}>
      <CinemaScene mode="seated" listen />
      <TopBar onOpenVault={() => setVaultOpen(true)} />

      {gpuInfo().software && (
        <p data-testid="software-gpu-notice" className="pointer-events-none absolute left-1/2 top-20 z-30 -translate-x-1/2 rounded-full border border-amber-700/40 bg-black/80 px-4 py-1.5 text-[11px] text-amber-200">
          Hardware acceleration appears to be off — the 3D cinema will be slow. Enable it in your browser settings and set Graphics to Low.
        </p>
      )}

      {/* In-World Seat Highlight & HUD Prompt */}
      <InteractiveSeatPromptHUD />

      <VideoSourcePicker openPicker={pick} />
      <PlaybackControls openPicker={pick} onOpenVault={() => setVaultOpen(true)} />

      {/* Panels */}
      <GlassPanel id="audio-settings-panel" title="Audio" open={panel === "audio"}><AudioSettings /></GlassPanel>
      <GlassPanel id="theatre-settings-panel" title="Theatre" open={panel === "theatre"}><TheatreSettingsPanel /></GlassPanel>
      <GlassPanel id="seat-panel" title="Change seat" open={panel === "seat"} wide><SeatPanel /></GlassPanel>
      {theatre.id === "4dx" && <GlassPanel id="effects-panel" title="4DX effects · simulated" open={panel === "effects"}><EffectsPanel /></GlassPanel>}
      <GlassPanel id="help-panel" title="Shortcuts" open={panel === "help"}><HelpPanel /></GlassPanel>

      {/* Ticket Vault Collectibles Modal */}
      <TicketVaultModal open={vaultOpen} onOpenChange={setVaultOpen} />

      <VideoLinkModal />
      <DropOverlay show={over} />
    </div>
  );
}
