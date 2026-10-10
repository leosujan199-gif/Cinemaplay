import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Upload, Link2, Play, X, Settings2 } from "lucide-react";
import { Navigation } from "@/components/ui-app/Navigation";
import { TheatreCard } from "@/components/ui-app/TheatreCard";
import { CinemaScene } from "@/components/cinema/CinemaScene";
import { VideoLinkModal } from "@/components/player/VideoLinkPlayer";
import { useLocalVideoPicker, useVideoDrop, DropOverlay } from "@/components/player/LocalVideoPlayer";
import { GraphicsSettings } from "@/components/panels/TheatreSettingsPanel";
import { Row, Range, Toggle } from "@/components/panels/GlassPanel";
import { THEATRE_LIST, THEATRES } from "@/lib/theatre-config";
import { BRAND } from "@/lib/brand";
import { getHistory, removeHistory } from "@/lib/history";
import { loadFile, loadParsed } from "@/lib/media";
import { formatTime } from "@/lib/video-source";
import { useCinema, setCinema, patch, selectSeat } from "@/store/cinema-store";

function ContinueWatching() {
  const navigate = useNavigate();
  const [items, setItems] = useState(getHistory);
  const [pendingFile, setPendingFile] = useState(null);
  const onPicked = useCallback((f) => {
    const h = pendingFile;
    loadFile(f, h && `file:${f.name}:${f.size}` === h.key ? h.position : 0);
    if (h) { setCinema({ theatreId: h.theatreId }); if (h.seatId) selectSeat(h.theatreId, h.seatId); }
    navigate("/cinema");
  }, [pendingFile, navigate]);
  const pick = useLocalVideoPicker(onPicked);
  if (!items.length) return null;
  const resume = (h) => {
    if (h.kind === "file") { setPendingFile(h); setTimeout(pick, 0); return; }
    loadParsed(h.kind === "youtube" ? { kind: "youtube", embedId: h.embedId } : h.kind === "vimeo" ? { kind: "vimeo", embedId: h.embedId } : { kind: "direct", url: h.url, name: h.name }, h.position);
    if (THEATRES[h.theatreId]) { setCinema({ theatreId: h.theatreId }); if (h.seatId) selectSeat(h.theatreId, h.seatId); }
    navigate("/cinema");
  };
  return (
    <section data-testid="continue-watching-section" className="mx-auto max-w-[1400px] px-5 py-16 sm:px-10">
      <p className="eyebrow">Stored on this device</p>
      <h2 className="section-title">Continue watching</h2>
      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((h) => (
          <div key={h.key} data-testid={`history-item-${h.key}`} className="group relative rounded-xl border border-white/10 bg-[#0e0e12] p-4 transition-colors hover:border-white/20">
            <button onClick={() => resume(h)} className="w-full text-left" data-testid={`history-resume-${h.key}`}>
              <p className="truncate pr-6 text-sm text-gray-100">{h.name}</p>
              <p className="mt-1 font-mono text-[10px] uppercase tracking-wider text-gray-500">{THEATRES[h.theatreId]?.name} · seat {h.seatId} · {formatTime(h.position)} / {formatTime(h.duration)}</p>
              <div className="mt-3 h-0.5 w-full bg-white/10"><div className="h-full bg-red-600" style={{ width: `${(h.position / h.duration) * 100}%` }} /></div>
              {h.kind === "file" && <p className="mt-2 text-[11px] text-gray-500">Local file — reselect it to resume (files are never stored).</p>}
            </button>
            <button aria-label="Remove" data-testid={`history-remove-${h.key}`} onClick={() => { removeHistory(h.key); setItems(getHistory()); }} className="absolute right-3 top-3 text-gray-600 hover:text-gray-200"><X className="h-4 w-4" /></button>
          </div>
        ))}
      </div>
    </section>
  );
}

function QuickSettings() {
  const audio = useCinema((s) => s.audio);
  return (
    <section id="settings" data-testid="home-settings-section" className="mx-auto max-w-[1400px] px-5 pb-24 sm:px-10">
      <p className="eyebrow">Before the lights go down</p>
      <h2 className="section-title flex items-center gap-3"><Settings2 className="h-6 w-6 text-red-600" /> Settings</h2>
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-[#0e0e12] p-6">
          <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-gray-500">Audio</p>
          <Row label="Master volume"><Range id="home-master-volume" label="Master" value={audio.master} min={0} max={1} step={0.01} onChange={(v) => patch("audio", { master: v })} /></Row>
          <Row label="Room ambience"><Toggle id="home-ambience-toggle" checked={audio.ambience} onChange={(v) => patch("audio", { ambience: v })} /></Row>
          <Row label="Virtual surround (headphones)" hint="HRTF simulation from your seat. Not discrete surround."><Toggle id="home-virtual-surround-toggle" checked={audio.mode === "virtual"} onChange={(v) => patch("audio", { mode: v ? "virtual" : "stereo" })} /></Row>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#0e0e12] p-6">
          <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-gray-500">Graphics & camera</p>
          <GraphicsSettings />
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const toSeats = useCallback(() => navigate("/seat-selection"), [navigate]);
  const pick = useLocalVideoPicker(useCallback((f) => { if (loadFile(f)) toSeats(); }, [toSeats]));
  const [over, dropProps] = useVideoDrop((f) => { if (loadFile(f)) toSeats(); });
  const selectTheatre = (id) => { setCinema({ theatreId: id }); navigate("/seat-selection"); };
  return (
    <div className="min-h-screen bg-[#070709] text-gray-200" {...dropProps} data-testid="home-page">
      <Navigation />
      <section className="relative h-[100svh] min-h-[560px] overflow-hidden" data-testid="hero-section">
        <CinemaScene mode="hero" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/85 via-black/40 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#070709] to-transparent" />
        <div className="relative z-10 mx-auto flex h-full max-w-[1400px] flex-col justify-end px-5 pb-20 sm:px-10 sm:pb-28">
          <p className="eyebrow animate-fade-up">{BRAND.name} · {BRAND.suffix}</p>
          <h1 className="max-w-3xl font-heading text-5xl font-semibold uppercase leading-[0.95] tracking-tight text-gray-50 sm:text-6xl lg:text-7xl animate-fade-up" style={{ animationDelay: "80ms" }} data-testid="hero-headline">
            Your Cinema.<br />Your Screen.<br /><span className="text-red-600">Your Experience.</span>
          </h1>
          <p className="mt-6 max-w-lg text-sm text-gray-400 sm:text-base animate-fade-up" style={{ animationDelay: "160ms" }}>
            Watch your own films projected onto a real 3D screen inside five virtual auditoriums — choose the room, choose the seat, hear it from where you sit. Files play locally and are never uploaded.
          </p>
          <div className="pointer-events-auto mt-8 flex flex-wrap gap-3 animate-fade-up" style={{ animationDelay: "240ms" }}>
            <button data-testid="hero-enter-cinema-button" onClick={toSeats} className="btn-primary"><Play className="h-4 w-4" /> Enter cinema</button>
            <button data-testid="play-local-video-button" onClick={pick} className="btn-ghost"><Upload className="h-4 w-4" /> Play local video</button>
            <button data-testid="open-video-link-button" onClick={() => setCinema({ linkOpen: true })} className="btn-ghost"><Link2 className="h-4 w-4" /> Open video link</button>
          </div>
        </div>
      </section>
      <ContinueWatching />
      <section id="theatres" className="mx-auto max-w-[1400px] px-5 py-20 sm:px-10" data-testid="theatres-section">
        <p className="eyebrow">Five auditoriums, five geometries</p>
        <h2 className="section-title">Choose your theatre</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {THEATRE_LIST.map((t, i) => <TheatreCard key={t.id} t={t} index={i} onSelect={selectTheatre} />)}
        </div>
      </section>
      <QuickSettings />
      <footer className="border-t border-white/5 px-5 py-8 text-center font-mono text-[10px] uppercase tracking-[0.25em] text-gray-600 sm:px-10">{BRAND.name} — no account, no uploads. Sample film: Sintel © Blender Foundation (CC BY 3.0).</footer>
      <VideoLinkModal onLoaded={toSeats} />
      <DropOverlay show={over} />
    </div>
  );
}
