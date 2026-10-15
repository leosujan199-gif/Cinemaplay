import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  SlidersHorizontal,
  Theater,
  Armchair,
  Video,
  Maximize,
  Minimize,
  LogOut,
  Keyboard,
  Zap,
  RotateCcw,
  Upload,
  Link2,
  Eye,
  Map,
  Lightbulb,
  LightbulbOff,
  PartyPopper,
  Footprints,
  Ticket,
} from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  useCinema,
  setCinema,
  patch,
  isLightingLit,
  triggerCrowdCelebration,
  increaseCheeringVolume,
  standUp,
  sitDown,
  toggleWalkMode,
} from "@/store/cinema-store";
import { media } from "@/lib/media";
import { formatTime } from "@/lib/video-source";
import { toggleFullscreen, fsElement } from "@/lib/fullscreen";

function Btn({ id, label, onClick, active, disabled, children }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          data-testid={id}
          aria-label={label}
          onClick={onClick}
          disabled={disabled}
          className={`ctrl-btn ${active ? "text-red-400 bg-white/10" : ""}`}
        >
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="bg-black/90 text-gray-200 border-white/10">
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

function SeekBar() {
  const { currentTime, duration, buffered } = useCinema((s) => s.playback);
  const [drag, setDrag] = useState(null);
  const ok = media.controllable() && duration > 0;
  const t = drag ?? currentTime;
  const pct = duration ? (t / duration) * 100 : 0;
  return (
    <div className="flex w-full items-center gap-3">
      <span data-testid="playback-current-time" className="w-14 text-right font-mono text-[11px] text-gray-300">
        {formatTime(t)}
      </span>
      <div className="relative h-5 flex-1">
        <div className="absolute top-1/2 h-1 w-full -translate-y-1/2 rounded-full bg-white/10" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/20"
          style={{ width: `${duration ? (buffered / duration) * 100 : 0}%` }}
        />
        <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-red-600" style={{ width: `${pct}%` }} />
        <input
          data-testid="playback-seekbar"
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={t}
          disabled={!ok}
          onChange={(e) => setDrag(+e.target.value)}
          onPointerUp={() => {
            if (drag != null) media.seek(drag);
            setDrag(null);
          }}
          onKeyUp={() => {
            if (drag != null) media.seek(drag);
            setDrag(null);
          }}
          className="seek-input absolute inset-0 w-full"
          aria-label="Seek"
        />
      </div>
      <span data-testid="playback-duration" className="w-14 font-mono text-[11px] text-gray-500">
        {formatTime(duration)}
      </span>
    </div>
  );
}

function VolumeControl() {
  const audio = useCinema((s) => s.audio);
  return (
    <div className="group flex items-center">
      <Btn
        id="playback-mute-btn"
        label={audio.muted ? "Unmute (M)" : "Mute (M)"}
        onClick={() => patch("audio", { muted: !audio.muted })}
      >
        {audio.muted || audio.master === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      </Btn>
      <input
        data-testid="playback-volume-slider"
        aria-label="Master volume"
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={audio.muted ? 0 : audio.master}
        onChange={(e) => patch("audio", { master: +e.target.value, muted: false })}
        className="vol-input w-16 sm:w-24"
      />
    </div>
  );
}

export function PlaybackControls({ openPicker, onOpenVault }) {
  const navigate = useNavigate();
  const status = useCinema((s) => s.playback.status);
  const panel = useCinema((s) => s.panel);
  const theatreId = useCinema((s) => s.theatreId);
  const cameraMode = useCinema((s) => s.cameraMode);
  const walkMode = useCinema((s) => s.walkMode);
  const fullscreen = useCinema((s) => s.fullscreen);
  const source = useCinema((s) => s.source);
  const lightsOn = useCinema((s) => s.lightsOn);
  const lightsOff = useCinema((s) => s.lightsOff);
  const autoDim = useCinema((s) => s.autoDim);
  const cheeringVolume = useCinema((s) => s.audio?.cheeringVolume ?? 1.0);
  const [visible, setVisible] = useState(true);
  const timer = useRef();
  const playing = status === "playing" || status === "buffering";
  const togglePanel = (p) => setCinema((s) => ({ panel: s.panel === p ? null : p }));
  const isWalking = cameraMode === "walk-first" || cameraMode === "walk-third";

  const isLit = isLightingLit({ lightsOn, lightsOff, autoDim, playback: { status } });

  const toggleLights = () => {
    const nextLit = !isLit;
    setCinema({ lightsOn: nextLit, lightsOff: !nextLit });
    toast(nextLit ? "Auditorium lights on" : "Auditorium lights dimmed", {
      description: nextLit ? "House sconces and room lights turned on" : "Cinema movie mode active",
    });
  };

  useEffect(() => {
    const wake = () => {
      setVisible(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setVisible(false), 3000);
    };
    wake();
    ["pointermove", "pointerdown", "keydown", "touchstart"].forEach((e) => window.addEventListener(e, wake));
    return () => {
      clearTimeout(timer.current);
      ["pointermove", "pointerdown", "keydown", "touchstart"].forEach((e) => window.removeEventListener(e, wake));
    };
  }, []);

  const shown = visible || !playing || !!panel;
  const exit = async () => {
    if (fsElement()) await document.exitFullscreen?.().catch(() => {});
    media.pause();
    navigate("/");
  };
  const ctl = media.controllable();

  return (
    <div
      data-testid="playback-controls"
      data-visible={shown}
      className={`absolute inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-3 sm:pb-6 transition-[opacity,transform] duration-500 ${
        shown ? "opacity-100 translate-y-0" : "pointer-events-none opacity-0 translate-y-4"
      }`}
    >
      <div className="glass w-full max-w-4xl rounded-2xl px-3 py-2 sm:px-5 sm:py-3">
        <SeekBar />
        <div className="mt-1 flex flex-wrap items-center justify-between gap-1">
          <div className="flex items-center gap-0.5 sm:gap-1">
            <Btn
              id="playback-play-pause-btn"
              label={
                !ctl && source
                  ? "Use the embedded player's own controls"
                  : playing
                  ? "Pause (Space)"
                  : "Play (Space)"
              }
              onClick={() => media.toggle()}
              disabled={!source || !ctl}
            >
              {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            </Btn>
            <Btn id="playback-back-10-btn" label="Back 10s (←)" onClick={() => media.seekBy(-10)} disabled={!ctl}>
              <RotateCcw className="h-4 w-4" />
            </Btn>
            <VolumeControl />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-0.5 sm:gap-1.5">
            {/* Stand Up / Sit Down Interactive Exploration Toggle */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  id="playback-exploration-btn"
                  data-testid="playback-exploration-btn"
                  onClick={isWalking ? () => sitDown() : standUp}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-300 ${
                    isWalking
                      ? "border border-amber-500/50 bg-amber-500/20 text-amber-300 hover:bg-amber-500/30"
                      : "border border-white/10 bg-white/10 text-gray-300 hover:bg-white/20 hover:text-white"
                  }`}
                >
                  {isWalking ? <Armchair className="h-3.5 w-3.5" /> : <Footprints className="h-3.5 w-3.5" />}
                  <span className="font-sans font-medium text-[11px] hidden sm:inline">
                    {isWalking ? "Sit Down (E)" : "Stand Up (E)"}
                  </span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="bg-black/90 text-gray-200 border-white/10">
                {isWalking ? "Sit in selected seat (E)" : "Stand up & explore the auditorium (WASD / E)"}
              </TooltipContent>
            </Tooltip>

            {/* Lights Off / Lights On Theater Mode Toggle */}
            <button
              id="playback-lights-toggle-btn"
              data-testid="playback-lights-toggle-btn"
              aria-label={isLit ? "Lights Off (L)" : "Lights On (L)"}
              onClick={toggleLights}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-300 ${
                isLit
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 hover:border-amber-400 shadow-sm"
                  : "bg-white/10 text-gray-300 border border-white/10 hover:bg-white/20 hover:text-white"
              }`}
            >
              {isLit ? <Lightbulb className="h-3.5 w-3.5 text-amber-400 animate-pulse" /> : <LightbulbOff className="h-3.5 w-3.5 text-gray-400" />}
              <span className="font-sans font-medium text-[11px]">{isLit ? "Lights Off" : "Lights On"}</span>
            </button>

            {/* Cheering Volume Increase Button */}
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  id="playback-cheer-volume-increase-btn"
                  data-testid="playback-cheer-volume-increase-btn"
                  aria-label={`Increase cheering volume (Current: ${Math.round(cheeringVolume * 100)}%)`}
                  onClick={() => increaseCheeringVolume()}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/25 hover:border-rose-400 hover:text-white transition-all duration-300 shadow-sm"
                >
                  <PartyPopper className="h-3.5 w-3.5 text-rose-400" />
                  <span className="font-sans font-medium text-[11px] hidden sm:inline">Cheer Vol +</span>
                  <span className="font-mono text-[10px] text-rose-200/90 font-bold">{Math.round(cheeringVolume * 100)}%</span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="bg-black/90 text-gray-200 border-white/10">
                Increase crowd cheering volume (+15%) · Press C to celebrate
              </TooltipContent>
            </Tooltip>

            {/* Ticket Vault Button */}
            {onOpenVault && (
              <Btn id="ticket-vault-toggle-btn" label="Ticket Stub Vault" onClick={onOpenVault}>
                <Ticket className="h-4 w-4 text-amber-400" />
              </Btn>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button data-testid="source-menu-btn" aria-label="Change film" className="ctrl-btn">
                  <Video className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="glass-strong border-white/10 bg-black/90 text-gray-200">
                <DropdownMenuItem data-testid="menu-play-local" onClick={openPicker}>
                  <Upload className="mr-2 h-4 w-4" /> Play local video
                </DropdownMenuItem>
                <DropdownMenuItem data-testid="menu-open-link" onClick={() => setCinema({ linkOpen: true })}>
                  <Link2 className="mr-2 h-4 w-4" /> Open video link
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Btn id="audio-settings-toggle" label="Audio settings" active={panel === "audio"} onClick={() => togglePanel("audio")}>
              <SlidersHorizontal className="h-4 w-4" />
            </Btn>
            <Btn id="theatre-settings-toggle" label="Theatre settings & presets" active={panel === "theatre"} onClick={() => togglePanel("theatre")}>
              <Theater className="h-4 w-4" />
            </Btn>
            <Btn id="seat-map-toggle-btn" label="Change seat (S)" active={panel === "seat"} onClick={() => togglePanel("seat")}>
              <Armchair className="h-4 w-4" />
            </Btn>
            {theatreId === "4dx" && (
              <Btn id="effects-panel-toggle" label="4DX effects" active={panel === "effects"} onClick={() => togglePanel("effects")}>
                <Zap className="h-4 w-4" />
              </Btn>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button data-testid="camera-menu-btn" aria-label="Camera" className="ctrl-btn">
                  <Eye className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="glass-strong border-white/10 bg-black/90 text-gray-200">
                <DropdownMenuLabel className="text-xs text-gray-500">Camera & Exploration</DropdownMenuLabel>
                <DropdownMenuItem data-testid="camera-seated" onClick={() => setCinema({ cameraMode: "seated" })}>
                  <Armchair className="mr-2 h-4 w-4" /> Seated View {cameraMode === "seated" && "•"}
                </DropdownMenuItem>
                <DropdownMenuItem data-testid="camera-walk-first" onClick={() => setCinema({ cameraMode: "walk-first", walkMode: "first" })}>
                  <Footprints className="mr-2 h-4 w-4" /> 1st-Person Walk {cameraMode === "walk-first" && "•"}
                </DropdownMenuItem>
                <DropdownMenuItem data-testid="camera-walk-third" onClick={() => setCinema({ cameraMode: "walk-third", walkMode: "third" })}>
                  <Footprints className="mr-2 h-4 w-4" /> 3rd-Person Character {cameraMode === "walk-third" && "•"}
                </DropdownMenuItem>
                <DropdownMenuItem data-testid="camera-overview" onClick={() => setCinema({ cameraMode: "overview" })}>
                  <Map className="mr-2 h-4 w-4" /> Theatre Overview {cameraMode === "overview" && "•"}
                </DropdownMenuItem>
                <DropdownMenuSeparator className="bg-white/10" />
                <DropdownMenuItem data-testid="camera-return-seat" onClick={() => setCinema((s) => ({ cameraMode: "seated", viewNonce: s.viewNonce + 1 }))}>
                  <RotateCcw className="mr-2 h-4 w-4" /> Reset seated look (R)
                </DropdownMenuItem>
                <DropdownMenuItem data-testid="camera-head-motion" onClick={() => patch("settings", { headMotion: !useCinema.getState().settings.headMotion })}>
                  Head movement: {useCinema.getState().settings.headMotion ? "on" : "off"}
                </DropdownMenuItem>
                <DropdownMenuItem data-testid="camera-reduce-motion" onClick={() => patch("settings", { reduceMotion: !useCinema.getState().settings.reduceMotion })}>
                  Reduce motion: {useCinema.getState().settings.reduceMotion ? "on" : "off"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Btn id="shortcuts-help-btn" label="Keyboard shortcuts (?)" active={panel === "help"} onClick={() => togglePanel("help")}>
              <Keyboard className="h-4 w-4" />
            </Btn>
            <Btn id="fullscreen-toggle-btn" label={fullscreen ? "Exit fullscreen (F)" : "Fullscreen (F)"} onClick={toggleFullscreen}>
              {fullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
            </Btn>
            <Btn id="exit-theatre-btn" label="Exit theatre" onClick={exit}>
              <LogOut className="h-4 w-4" />
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}

export function useCinemaShortcuts() {
  useEffect(() => {
    const onKey = (e) => {
      const t = e.target;
      if (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.getAttribute?.("role") === "slider") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const s = useCinema.getState();
      if (s.linkOpen) return;
      const k = e.key;

      if (k === " " || k === "k") {
        e.preventDefault();
        media.toggle();
      } else if (k === "ArrowRight") {
        e.preventDefault();
        media.seekBy(e.shiftKey ? 30 : 5);
      } else if (k === "ArrowLeft") {
        e.preventDefault();
        media.seekBy(e.shiftKey ? -30 : -5);
      } else if (k === "ArrowUp") {
        e.preventDefault();
        patch("audio", { master: Math.min(1, s.audio.master + 0.05), muted: false });
      } else if (k === "ArrowDown") {
        e.preventDefault();
        patch("audio", { master: Math.max(0, s.audio.master - 0.05) });
      } else if (k === "m" || k === "M") {
        patch("audio", { muted: !s.audio.muted });
      } else if (k === "l" || k === "L") {
        e.preventDefault();
        const nextLit = !isLightingLit(s);
        setCinema({ lightsOn: nextLit, lightsOff: !nextLit });
        toast(nextLit ? "Auditorium lights on" : "Auditorium lights dimmed");
      } else if (k === "e" || k === "E") {
        e.preventDefault();
        if (s.cameraMode === "seated") {
          standUp();
        } else if (s.cameraMode === "walk-first" || s.cameraMode === "walk-third") {
          sitDown();
        }
      } else if (k === "v" || k === "V") {
        e.preventDefault();
        toggleWalkMode();
      } else if (k === "f" || k === "F") {
        toggleFullscreen();
      } else if (k === "s" || k === "S") {
        setCinema({ panel: s.panel === "seat" ? null : "seat" });
      } else if (k === "r" || k === "R") {
        setCinema({ cameraMode: "seated", viewNonce: s.viewNonce + 1 });
      } else if (k === "o" || k === "O") {
        setCinema({ cameraMode: s.cameraMode === "overview" ? "seated" : "overview" });
      } else if (k === "c" || k === "C") {
        e.preventDefault();
        triggerCrowdCelebration();
      } else if (k === "?") {
        setCinema({ panel: s.panel === "help" ? null : "help" });
      } else if (k === "Escape" && s.panel) {
        setCinema({ panel: null });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
