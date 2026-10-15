import { useState } from "react";
import { OctagonX, Plus, Trash2 } from "lucide-react";
import { useCinema, setCinema, patch } from "@/store/cinema-store";
import { triggerEffect, emergencyStop, EFFECT_TYPES } from "@/lib/effects";
import { saveCues } from "@/lib/history";
import { formatTime } from "@/lib/video-source";
import { Row, Range, Toggle } from "./GlassPanel";

export function EffectsPanel() {
  const fx = useCinema((s) => s.effects);
  const cues = useCinema((s) => s.cues);
  const source = useCinema((s) => s.source);
  const t = useCinema((s) => s.playback.currentTime);
  const [type, setType] = useState("vibration");
  const set = (p) => patch("effects", p);
  const setCues = (c) => { setCinema({ cues: c }); saveCues(source?.key, c); };
  return (
    <div className="space-y-1">
      <button data-testid="4dx-emergency-stop-btn" onClick={emergencyStop} className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl bg-red-700 py-3 text-sm font-semibold uppercase tracking-wider text-white transition-colors hover:bg-red-600">
        <OctagonX className="h-5 w-5" /> Emergency stop
      </button>
      <p className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5 text-[11px] leading-relaxed text-gray-400">Software simulation only: camera shake, particles, light flashes and generated sound. Your chair won't move and no real wind is produced without dedicated hardware.</p>
      <Row label="Master effects"><Toggle id="fx-master-toggle" checked={fx.enabled} onChange={(v) => set({ enabled: v })} /></Row>
      <Row label="Seat vibration (simulated)"><Toggle id="fx-vibration-toggle" checked={fx.vibration} onChange={(v) => set({ vibration: v })} /></Row>
      <Row label="Wind (simulated)"><Toggle id="fx-wind-toggle" checked={fx.wind} onChange={(v) => set({ wind: v })} /></Row>
      <Row label="Lightning strobes"><Toggle id="fx-lights-toggle" checked={fx.lights} onChange={(v) => set({ lights: v })} /></Row>
      <Row label="Ambient haze"><Toggle id="fx-fog-toggle" checked={fx.fog} onChange={(v) => set({ fog: v })} /></Row>
      <Row label="Intensity"><Range id="fx-intensity-slider" label="Intensity" value={fx.intensity} min={0.1} max={1} step={0.05} onChange={(v) => set({ intensity: v })} /></Row>
      <p className="pt-3 font-mono text-[10px] uppercase tracking-wider text-gray-500">Trigger manually</p>
      <div className="grid grid-cols-3 gap-2 pt-1">
        {Object.entries(EFFECT_TYPES).map(([k, e]) => (
          <button key={k} data-testid={`fx-trigger-${k}`} disabled={!fx.enabled || !fx[k]} onClick={() => triggerEffect(k)} className="btn-ghost !px-2 !py-2 !text-[11px] justify-center disabled:opacity-35">{e.label}</button>
        ))}
      </div>
      <p className="pt-4 font-mono text-[10px] uppercase tracking-wider text-gray-500">Timed cues for this film</p>
      <p className="text-[11px] text-gray-500">Effects can't be detected from arbitrary video, so cues are user-defined and saved locally per film.</p>
      <div className="flex items-center gap-2 pt-2">
        <select data-testid="fx-cue-type-select" value={type} onChange={(e) => setType(e.target.value)} className="h-8 rounded-lg border border-white/10 bg-black/60 px-2 text-xs text-gray-200">
          {Object.entries(EFFECT_TYPES).map(([k, e]) => <option key={k} value={k}>{e.label}</option>)}
        </select>
        <button data-testid="fx-add-cue-btn" disabled={!source} onClick={() => setCues([...cues, { id: Date.now(), t, type }].sort((a, b) => a.t - b.t))} className="btn-ghost !py-1.5 !text-xs disabled:opacity-35"><Plus className="h-3.5 w-3.5" /> Add at {formatTime(t)}</button>
      </div>
      <ul data-testid="fx-cue-list" className="space-y-1 pt-2">
        {cues.map((c) => (
          <li key={c.id} className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-1.5 text-xs text-gray-300">
            <span className="font-mono">{formatTime(c.t)} · {EFFECT_TYPES[c.type]?.label}</span>
            <button data-testid={`fx-remove-cue-${c.id}`} aria-label="Remove cue" onClick={() => setCues(cues.filter((x) => x.id !== c.id))} className="text-gray-500 hover:text-red-400"><Trash2 className="h-3.5 w-3.5" /></button>
          </li>
        ))}
        {!cues.length && <li className="text-[11px] text-gray-600">No cues yet.</li>}
      </ul>
    </div>
  );
}

export function HelpPanel() {
  const keys = [
    ["W / A / S / D", "Walk around auditorium"],
    ["Shift + WASD", "Sprint / Walk faster"],
    ["E", "Stand up / Sit down in nearest seat"],
    ["V", "Toggle 1st / 3rd person walk view"],
    ["Space / K", "Play · pause"],
    ["C", "Crowd celebration & confetti"],
    ["← / →", "Seek 5 s (Shift: 30 s)"],
    ["↑ / ↓", "Volume"],
    ["M", "Mute"],
    ["L", "Lights off · on"],
    ["F", "Fullscreen"],
    ["S", "Seat map picker"],
    ["R", "Return to seat"],
    ["O", "Overview camera"],
    ["?", "This help"],
    ["Esc", "Close panel · exit fullscreen"],
    ["Drag", "Look around from your seat / while walking"],
  ];
  return (
    <ul data-testid="shortcuts-list" className="space-y-2">
      {keys.map(([k, d]) => (
        <li key={k} className="flex items-center justify-between text-sm">
          <kbd className="rounded-md border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-xs text-gray-200">{k}</kbd>
          <span className="text-gray-400">{d}</span>
        </li>
      ))}
    </ul>
  );
}
