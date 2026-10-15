import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useCinema, setCinema, patch, applyTheaterPreset } from "@/store/cinema-store";
import { THEATRE_LIST } from "@/lib/theatre-config";
import { PRESETS, gpuInfo } from "@/lib/graphics";
import { Row, Range, Toggle, Segmented } from "./GlassPanel";
import { fetchPresets, saveCustomPreset, deleteCustomPreset } from "@/lib/theater-presets";
import { Bookmark, Sparkles, Trash2, Plus, Sliders, Maximize, Lightbulb, Compass } from "lucide-react";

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

export function PresetsManager() {
  const [presets, setPresets] = useState([]);
  const [presetName, setPresetName] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const list = await fetchPresets();
    setPresets(list);
  };

  useEffect(() => { load(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!presetName.trim()) return;
    setSaving(true);
    try {
      await saveCustomPreset(presetName);
      setPresetName("");
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    await deleteCustomPreset(id);
    await load();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="font-mono text-[10px] uppercase tracking-wider text-amber-400/90 font-semibold flex items-center gap-1.5">
          <Bookmark className="h-3 w-3" /> Theater Presets
        </p>
      </div>

      <div className="grid gap-1.5 max-h-44 overflow-y-auto pr-0.5">
        {presets.map((p) => (
          <div
            key={p.id}
            onClick={() => applyTheaterPreset(p)}
            className="group flex items-center justify-between rounded-lg border border-white/10 bg-black/40 px-3 py-2 cursor-pointer hover:border-amber-400/50 hover:bg-white/5 transition-all text-left"
          >
            <div>
              <span className="block text-xs font-medium text-gray-200 group-hover:text-amber-200 transition-colors">
                {p.name}
              </span>
              <span className="block font-mono text-[10px] text-gray-500 uppercase">
                {p.theatre_id} · {p.screen?.aspectMask || "auto"} · Scale {p.screen?.scale ?? 1.0}×
              </span>
            </div>
            {!p.builtin && (
              <button
                onClick={(e) => handleDelete(p.id, e)}
                className="opacity-0 group-hover:opacity-100 p-1 text-gray-500 hover:text-red-400 transition-all"
                aria-label="Delete preset"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Save Current Preset Form */}
      <form onSubmit={handleSave} className="flex gap-1.5 pt-1">
        <input
          type="text"
          value={presetName}
          onChange={(e) => setPresetName(e.target.value)}
          placeholder="New preset name..."
          className="flex-1 rounded-lg border border-white/15 bg-black/60 px-2.5 py-1 text-xs text-gray-100 placeholder:text-gray-500 focus:border-amber-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!presetName.trim() || saving}
          className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-3 py-1 text-xs font-medium text-amber-200 border border-amber-500/40 hover:bg-amber-500/30 disabled:opacity-40 transition-colors"
        >
          <Plus className="h-3 w-3" /> Save
        </button>
      </form>
    </div>
  );
}

export function TheatreSettingsPanel() {
  const theatreId = useCinema((s) => s.theatreId);
  const house = useCinema((s) => s.houseLevel);
  const autoDim = useCinema((s) => s.autoDim);
  const accent = useCinema((s) => s.accent);
  const colorReaction = useCinema((s) => s.settings.colorReaction !== false);
  const bounceIntensity = useCinema((s) => s.settings.screenBounceIntensity ?? 1.0);
  const screenConfig = useCinema((s) => s.screenConfig || {});
  const cameraConfig = useCinema((s) => s.cameraConfig || {});
  const lightingConfig = useCinema((s) => s.lightingConfig || {});
  const immersion = useCinema((s) => s.immersion || {});

  const switchTo = (id) => {
    if (id === theatreId) return;
    setCinema({ theatreId: id, cameraMode: "seated", fxActive: {} });
    toast(`Entering ${THEATRE_LIST.find((t) => t.id === id).name}`, { description: "Playback continues from the same position" });
  };

  return (
    <div className="space-y-4">
      {/* 1. Presets */}
      <PresetsManager />

      <div className="h-px bg-white/10" />

      {/* 2. Auditorium Architecture */}
      <div>
        <p className="pb-2 font-mono text-[10px] uppercase tracking-wider text-gray-500">Auditorium Architecture</p>
        <div className="grid gap-2">
          {THEATRE_LIST.map((t) => (
            <button key={t.id} data-testid={`switch-theatre-${t.id}`} onClick={() => switchTo(t.id)}
              className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-colors ${t.id === theatreId ? "border-red-700/70 bg-red-950/30" : "border-white/10 hover:border-white/25"}`}>
              <span><span className="block text-sm text-gray-100">{t.code} · {t.name}</span><span className="text-[11px] text-gray-500">{t.screen.width} m · {t.screen.aspectLabel}</span></span>
              {t.id === theatreId && <span className="text-[10px] uppercase tracking-wider text-red-400">Current</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="h-px bg-white/10" />

      {/* 3. Screen & Aspect Ratio Masking */}
      <div>
        <p className="pb-1 font-mono text-[10px] uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
          <Maximize className="h-3 w-3" /> Screen & Masking
        </p>

        <Row label="Screen scale" hint="Overall proportional screen size">
          <div className="flex items-center gap-2">
            <Range id="screen-scale-slider" label="Screen scale" value={screenConfig.scale || 1.0} min={0.8} max={1.5} step={0.05}
              onChange={(v) => patch("screenConfig", { scale: v })} />
            <span className="w-8 font-mono text-xs text-gray-400">{Math.round((screenConfig.scale || 1.0) * 100)}%</span>
          </div>
        </Row>

        <Row label="Vertical scale (Height)" hint="Stretch or compress vertical screen height independently">
          <div className="flex items-center gap-2">
            <Range id="screen-scale-y-slider" label="Vertical scale" value={screenConfig.scaleY || 1.0} min={0.6} max={1.6} step={0.05}
              onChange={(v) => patch("screenConfig", { scaleY: v })} />
            <span className="w-8 font-mono text-xs text-gray-400">{Math.round((screenConfig.scaleY || 1.0) * 100)}%</span>
          </div>
        </Row>

        <Row label="Vertical height (Y-position)" hint="Move screen position up or down vertically on the auditorium wall">
          <div className="flex items-center gap-2">
            <Range id="screen-vertical-offset-slider" label="Vertical height" value={screenConfig.verticalOffset || 0} min={-1.5} max={2.5} step={0.05}
              onChange={(v) => patch("screenConfig", { verticalOffset: v })} />
            <span className="w-12 font-mono text-xs text-gray-400">
              {(screenConfig.verticalOffset || 0) > 0 ? `+${(screenConfig.verticalOffset || 0).toFixed(2)}` : (screenConfig.verticalOffset || 0).toFixed(2)} m
            </span>
          </div>
        </Row>

        <Row label="Aspect-ratio masking" hint="Black velvet proscenium curtains frame the active picture">
          <Segmented
            id="aspect-mask-select"
            value={screenConfig.aspectMask || "auto"}
            onChange={(v) => patch("screenConfig", { aspectMask: v })}
            options={[
              { value: "auto", label: "Auto" },
              { value: "16:9", label: "16:9" },
              { value: "1.85:1", label: "1.85:1" },
              { value: "2.39:1", label: "2.39:1" },
            ]}
          />
        </Row>

        <Row label="Screen curvature">
          <Range id="screen-curvature-slider" label="Screen curvature" value={screenConfig.curvature || 0} min={0} max={0.25} step={0.01}
            onChange={(v) => patch("screenConfig", { curvature: v })} />
        </Row>

        <Row label="Screen Z-distance" hint="Move screen closer or further from the seating rows">
          <div className="flex items-center gap-2">
            <Range id="screen-distance-slider" label="Screen distance" value={screenConfig.distance || 0} min={-2.0} max={2.0} step={0.1}
              onChange={(v) => patch("screenConfig", { distance: v })} />
            <span className="w-12 font-mono text-xs text-gray-400">
              {(screenConfig.distance || 0) > 0 ? `+${(screenConfig.distance || 0).toFixed(1)}` : (screenConfig.distance || 0).toFixed(1)} m
            </span>
          </div>
        </Row>
      </div>

      <div className="h-px bg-white/10" />

      {/* 4. Seated Camera Fine-Tuning */}
      <div>
        <p className="pb-1 font-mono text-[10px] uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
          <Compass className="h-3 w-3" /> Seated Camera Fine-Tuning
        </p>

        <Row label="Field of View (FOV)" hint="Wider FOV increases peripheral immersion">
          <div className="flex items-center gap-2">
            <Range id="camera-fov-slider" label="FOV" value={cameraConfig.fov || 52} min={38} max={80} step={1}
              onChange={(v) => patch("cameraConfig", { fov: v })} />
            <span className="w-8 font-mono text-xs text-gray-400">{cameraConfig.fov || 52}°</span>
          </div>
        </Row>

        <Row label="Vertical tilt / pitch">
          <div className="flex items-center gap-2">
            <Range id="camera-pitch-slider" label="Pitch" value={cameraConfig.pitch || 0} min={-12} max={18} step={1}
              onChange={(v) => patch("cameraConfig", { pitch: v })} />
            <span className="w-8 font-mono text-xs text-gray-400">{cameraConfig.pitch || 0}°</span>
          </div>
        </Row>

        <Row label="Seated eye height offset">
          <Range id="camera-eye-height-slider" label="Eye Height" value={cameraConfig.eyeHeight || 0} min={-0.3} max={0.4} step={0.05}
            onChange={(v) => patch("cameraConfig", { eyeHeight: v })} />
        </Row>
      </div>

      <div className="h-px bg-white/10" />

      {/* 5. Dynamic Lighting & Reflections */}
      <div>
        <p className="pb-1 font-mono text-[10px] uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
          <Lightbulb className="h-3 w-3" /> Dynamic Lighting & Bounce Reflections
        </p>

        <Row label="Wall & seat reflection intensity" hint="Synchronous movie bounce light onto walls, ceiling and seats">
          <div className="flex items-center gap-2">
            <Range id="screen-bounce-slider" label="Bounce Intensity" value={bounceIntensity} min={0} max={1.5} step={0.05}
              onChange={(v) => patch("settings", { screenBounceIntensity: v })} />
            <span className="w-8 font-mono text-xs text-gray-400">{Math.round(bounceIntensity * 100)}%</span>
          </div>
        </Row>

        <Row label="Pre-show brightness" hint="Bright, warm illumination before movie starts and during walking">
          <div className="flex items-center gap-2">
            <Range id="preshow-brightness-slider" label="Pre-show" value={lightingConfig.preShowBrightness ?? 0.95} min={0.7} max={1.0} step={0.02}
              onChange={(v) => patch("lightingConfig", { preShowBrightness: v })} />
            <span className="w-8 font-mono text-xs text-gray-400">{Math.round((lightingConfig.preShowBrightness ?? 0.95) * 100)}%</span>
          </div>
        </Row>

        <Row label="Smart Intermission" hint="Softly raises warm house lights to 38% when movie is paused">
          <Toggle id="smart-intermission-toggle" checked={lightingConfig.smartIntermission !== false}
            onChange={(v) => patch("lightingConfig", { smartIntermission: v })} />
        </Row>

        <Row label="Dim lights during playback">
          <Toggle id="auto-dim-toggle" checked={autoDim} onChange={(v) => setCinema({ autoDim: v })} />
        </Row>

        <Row label="Screen / movie color reaction">
          <Toggle id="color-reaction-toggle" checked={colorReaction} onChange={(v) => patch("settings", { colorReaction: v })} />
        </Row>

        {theatreId === "luxury" && (
          <Row label="Accent lighting">
            <div className="flex gap-1.5">
              {ACCENTS.map((c) => (
                <button key={c} data-testid={`accent-${c.slice(1)}`} aria-label={`Accent ${c}`} onClick={() => setCinema({ accent: c })}
                  className={`h-5 w-5 rounded-full border ${accent === c ? "border-white" : "border-white/20"}`} style={{ background: c }} />
              ))}
            </div>
          </Row>
        )}
      </div>

      <div className="h-px bg-white/10" />

      {/* 6. Immersion & Sensory */}
      <div>
        <p className="pb-1 font-mono text-[10px] uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
          <Sparkles className="h-3 w-3" /> Immersion & Sensory
        </p>

        <Row label="Subwoofer bass vibration" hint="Camera vibrates subtly during heavy movie bass drops & explosions">
          <div className="flex items-center gap-2">
            <Range id="subwoofer-bass-shake-slider" label="Bass Shake" value={immersion.bassShakeIntensity ?? 0.4} min={0} max={1.0} step={0.05}
              onChange={(v) => patch("immersion", { bassShakeIntensity: v })} />
            <span className="w-8 font-mono text-xs text-gray-400">{Math.round((immersion.bassShakeIntensity ?? 0.4) * 100)}%</span>
          </div>
        </Row>
      </div>

      <div className="h-px bg-white/10" />

      {/* 7. Graphics Quality */}
      <GraphicsSettings />
    </div>
  );
}
