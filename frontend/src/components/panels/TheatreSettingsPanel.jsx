import { toast } from "sonner";
import { useCinema, setCinema } from "@/store/cinema-store";
import { THEATRE_LIST } from "@/lib/theatre-config";
import { PRESETS, gpuInfo } from "@/lib/graphics";
import { patch } from "@/store/cinema-store";
import { Row, Range, Toggle, Segmented } from "./GlassPanel";

const ACCENTS = ["#ffb877", "#ff6b4a", "#c9a96e", "#8fb3d9", "#b07cff", "#e3343c"];

export function GraphicsSettings() {
  const settings = useCinema((s) => s.settings);
  const ultra = gpuInfo().ultraCapable;
  return (
    <>
      <Row label="Graphics quality" hint={PRESETS[settings.graphics] ? `${PRESETS[settings.graphics].shadows ? "Real-time screen-light shadows" : "No shadows"} · up to ${PRESETS[settings.graphics].dpr}× resolution · adaptive resolution on` : ""}>
        <Segmented id="graphics-quality-select" value={settings.graphics} onChange={(v) => patch("settings", { graphics: v })}
          options={Object.entries(PRESETS).map(([k, p]) => ({ value: k, label: p.label, disabled: k === "ultra" && !ultra, title: k === "ultra" && !ultra ? "Not available on this GPU" : undefined }))} />
      </Row>
      <Row label="Look sensitivity"><Range id="camera-sensitivity-slider" label="Sensitivity" value={settings.sensitivity} min={0.3} max={2} step={0.05} onChange={(v) => patch("settings", { sensitivity: v })} /></Row>
      <Row label="Subtle head movement" hint="The view shifts a few centimetres with your pointer."><Toggle id="head-motion-toggle" checked={settings.headMotion} onChange={(v) => patch("settings", { headMotion: v })} /></Row>
      <Row label="Reduce motion" hint="Slower transitions, no head movement, minimal 4DX shake."><Toggle id="reduce-motion-toggle" checked={settings.reduceMotion} onChange={(v) => patch("settings", { reduceMotion: v })} /></Row>
    </>
  );
}

export function TheatreSettingsPanel() {
  const theatreId = useCinema((s) => s.theatreId);
  const house = useCinema((s) => s.houseLevel);
  const autoDim = useCinema((s) => s.autoDim);
  const accent = useCinema((s) => s.accent);
  const colorReaction = useCinema((s) => s.settings.colorReaction !== false);
  const switchTo = (id) => {
    if (id === theatreId) return;
    setCinema({ theatreId: id, cameraMode: "seated", fxActive: {} });
    toast(`Entering ${THEATRE_LIST.find((t) => t.id === id).name}`, { description: "Playback continues from the same position" });
  };
  return (
    <div className="space-y-1">
      <p className="pb-2 font-mono text-[10px] uppercase tracking-wider text-gray-500">Auditorium</p>
      <div className="grid gap-2">
        {THEATRE_LIST.map((t) => (
          <button key={t.id} data-testid={`switch-theatre-${t.id}`} onClick={() => switchTo(t.id)}
            className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-colors ${t.id === theatreId ? "border-red-700/70 bg-red-950/30" : "border-white/10 hover:border-white/25"}`}>
            <span><span className="block text-sm text-gray-100">{t.code} · {t.name}</span><span className="text-[11px] text-gray-500">{t.screen.width} m · {t.screen.aspectLabel}</span></span>
            {t.id === theatreId && <span className="text-[10px] uppercase tracking-wider text-red-400">Current</span>}
          </button>
        ))}
      </div>
      <div className="my-3 h-px bg-white/10" />
      <Row label="House lights"><Range id="house-lights-slider" label="House lights" value={house} min={0} max={1} step={0.01} onChange={(v) => setCinema({ houseLevel: v })} /></Row>
      <Row label="Dim lights during playback"><Toggle id="auto-dim-toggle" checked={autoDim} onChange={(v) => setCinema({ autoDim: v })} /></Row>
      <Row label="Screen / movie light" hint="Subtle localized illumination on stage, curtains & front seats"><Toggle id="color-reaction-toggle" checked={colorReaction} onChange={(v) => patch("settings", { colorReaction: v })} /></Row>
      {theatreId === "luxury" && (
        <Row label="Accent lighting">
          <div className="flex gap-1.5">
            {ACCENTS.map((c) => <button key={c} data-testid={`accent-${c.slice(1)}`} aria-label={`Accent ${c}`} onClick={() => setCinema({ accent: c })} className={`h-5 w-5 rounded-full border ${accent === c ? "border-white" : "border-white/20"}`} style={{ background: c }} />)}
          </div>
        </Row>
      )}
      <div className="my-3 h-px bg-white/10" />
      <GraphicsSettings />
    </div>
  );
}
