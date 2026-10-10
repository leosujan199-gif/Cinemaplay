import { useEffect, useState } from "react";
import { Speaker, RotateCcw, ChevronDown, ChevronUp, Sliders, Waves, Sparkles, PartyPopper } from "lucide-react";
import { toast } from "sonner";
import { useCinema, patch, setCinema, useTheatre, useSelectedSeat, triggerCrowdCelebration, increaseCheeringVolume, decreaseCheeringVolume } from "@/store/cinema-store";
import { engine } from "./AudioEngine";
import { SpeakerLayout } from "./SpeakerLayout";
import { Row, Range, Toggle, Segmented } from "@/components/panels/GlassPanel";
import { AUDIO_PRESETS, DEFAULT_AUDIO } from "@/lib/audio-config";

import { useRef } from "react";

export function getOrderedSpeakers(speakers) {
  if (!speakers || !speakers.length) return [];
  // Logical acoustic circuit around the auditorium:
  // 1. Screen Front: FL, FC, FR
  // 2. Left Wall from front to back: SL1, SL2, ...
  // 3. Rear Wall from left to right: RL1..n, RR1..n
  // 4. Right Wall from back to front: SRn..1
  // 5. Overhead Dome: TL1..n, TR1..n
  // 6. Subwoofer Array: SUB1..n
  const fl = speakers.find((s) => s.id === "FL" || s.ch === "L");
  const fc = speakers.find((s) => s.id === "FC" || s.ch === "C");
  const fr = speakers.find((s) => s.id === "FR" || s.ch === "R");

  const sl = speakers.filter((s) => s.ch === "SL").sort((a, b) => a.pos[2] - b.pos[2]);
  const rl = speakers.filter((s) => s.ch === "RL").sort((a, b) => a.pos[0] - b.pos[0]);
  const rr = speakers.filter((s) => s.ch === "RR").sort((a, b) => a.pos[0] - b.pos[0]);
  const sr = speakers.filter((s) => s.ch === "SR").sort((a, b) => b.pos[2] - a.pos[2]); // back to front
  const tl = speakers.filter((s) => s.ch === "TL").sort((a, b) => a.pos[2] - b.pos[2]);
  const tr = speakers.filter((s) => s.ch === "TR").sort((a, b) => a.pos[2] - b.pos[2]);
  const subs = speakers.filter((s) => s.ch === "LFE" || s.group === "sub").sort((a, b) => a.pos[0] - b.pos[0]);

  const ordered = [fl, fc, fr, ...sl, ...rl, ...rr, ...sr, ...tl, ...tr, ...subs].filter(Boolean);

  const seen = new Set(ordered.map((s) => s.id));
  for (const s of speakers) {
    if (!seen.has(s.id)) ordered.push(s);
  }
  return ordered;
}

export function useSpeakerTest(theatre) {
  const [state, setState] = useState({
    running: false,
    current: null,
    index: 0,
    total: 0,
    isEnsemble: false,
  });
  const cancelledRef = useRef(false);

  const stopTest = () => {
    cancelledRef.current = true;
    engine.stopEffects();
    setCinema({ speakerTest: null });
    setState({ running: false, current: null, index: 0, total: 0, isEnsemble: false });
  };

  const runAll = async () => {
    if (state.running) {
      stopTest();
      return;
    }
    cancelledRef.current = false;
    engine.ensure();
    engine.resume();

    const list = getOrderedSpeakers(theatre?.speakers || []);
    if (!list.length) return;
    const totalSteps = list.length + 1; // All individual speakers + Full Ensemble Finale

    setState({ running: true, current: list[0], index: 1, total: totalSteps, isEnsemble: false });

    // Step 1: Test each virtual speaker individually
    for (let i = 0; i < list.length; i++) {
      if (cancelledRef.current) break;
      const sp = list[i];
      setState({ running: true, current: sp, index: i + 1, total: totalSteps, isEnsemble: false });
      setCinema({ speakerTest: sp.id });
      engine.testSpeaker(sp);
      await new Promise((r) => setTimeout(r, 820));
    }

    // Step 2: Full Theater Ensemble Test (all virtual speakers sounding together)
    if (!cancelledRef.current) {
      setState({
        running: true,
        current: { label: "Full Theater Ensemble (All Speakers)", id: "ALL" },
        index: totalSteps,
        total: totalSteps,
        isEnsemble: true,
      });
      setCinema({ speakerTest: "ALL" });
      engine.testEnsemble(theatre.speakers);
      await new Promise((r) => setTimeout(r, 2200));
    }

    setCinema({ speakerTest: null });
    setState({ running: false, current: null, index: 0, total: 0, isEnsemble: false });
    if (!cancelledRef.current) {
      toast.success("Speaker test complete", {
        description: `Verified ${list.length} virtual speakers + full theater ensemble.`
      });
    }
  };

  const runOne = (sp) => {
    if (state.running) return;
    engine.ensure();
    engine.resume();
    setCinema({ speakerTest: sp.id });
    engine.testSpeaker(sp);
    setTimeout(() => {
      setCinema((s) => (s.speakerTest === sp.id ? { speakerTest: null } : {}));
    }, 900);
  };

  useEffect(() => () => {
    cancelledRef.current = true;
    setCinema({ speakerTest: null });
  }, []);

  return {
    running: state.running,
    current: state.current,
    index: state.index,
    total: state.total,
    isEnsemble: state.isEnsemble,
    runAll,
    runOne,
    stopTest,
  };
}

export function AudioSettings() {
  const a = useCinema((s) => s.audio);
  const source = useCinema((s) => s.source);
  const theatre = useTheatre();
  const seat = useSelectedSeat();
  const [showEq, setShowEq] = useState(false);
  const [unfoldState, setUnfoldState] = useState(null);

  const set = (p) => patch("audio", p);
  const outputs = engine.ctx ? engine.outputChannels : null;
  const embedded = source?.kind === "youtube" || source?.kind === "vimeo";
  const test = useSpeakerTest(theatre);

  const activePreset = AUDIO_PRESETS[a.preset] || AUDIO_PRESETS.theater;

  const handleSelectPreset = (key) => {
    const p = AUDIO_PRESETS[key];
    if (!p) return;
    set({
      preset: key,
      enabled: p.enabled,
      mode: p.mode,
      virtualSurround: p.virtualSurround,
      surroundIntensity: p.surroundIntensity,
      dialogue: p.dialogue,
      bass: p.bass,
      ambience: p.ambience,
      ambient: p.ambient,
      reverb: p.reverb,
      dryMix: p.dryMix,
      subShelf80Hz: p.subShelf80Hz,
      highCut10k8: p.highCut10k8,
      earlyReflections: p.earlyReflections,
      eq: { ...p.eq },
    });
    toast(`Preset: ${p.name}`, { description: p.tagline });
  };

  const handleTriggerUnfold = async () => {
    if (unfoldState) {
      engine.cancelUnfold();
      setUnfoldState(null);
      toast.info("Dolby Atmos Unfold audition stopped");
      return;
    }
    toast.success("Playing Dolby Atmos 7.1 'Unfold' Sequence...");
    if (a.preset !== "atmos") {
      handleSelectPreset("atmos");
    }
    await engine.playUnfoldSequence((info) => {
      setUnfoldState(info);
    });
    setTimeout(() => {
      setUnfoldState(null);
    }, 2200);
  };

  const handleResetDefaults = () => {
    set({ ...DEFAULT_AUDIO });
    toast("Restored Recommended Audio", { description: "Reset to THEATER profile with calibrated cinema EQ & surround" });
  };

  const handleEqChange = (band, value) => {
    set({
      eq: {
        ...(a.eq || DEFAULT_AUDIO.eq),
        [band]: value,
      },
    });
  };

  const isEnabled = a.enabled !== false && a.preset !== "original";

  return (
    <div data-testid="audio-settings-panel-content" className="space-y-2">
      {embedded && (
        <p data-testid="audio-embed-notice" className="mb-2 rounded-lg border border-amber-700/40 bg-amber-950/30 p-2.5 text-[11px] text-amber-200/90 leading-relaxed">
          Embedded {source.kind === "youtube" ? "YouTube" : "Vimeo"} audio is produced inside the platform iframe. Browser security limits direct audio graph routing, so spatial surround and EQ apply to local video files and direct media links.
        </p>
      )}

      {/* Master Cinema Audio Toggle */}
      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-red-400" />
          <div>
            <span className="block text-sm font-medium text-gray-100">Cinema Audio Processing</span>
            <span className="block text-[11px] text-gray-500">Multichannel spatialization, bass management & EQ</span>
          </div>
        </div>
        <Toggle
          id="cinema-audio-master-toggle"
          checked={a.enabled !== false}
          onChange={(v) => {
            if (!v) handleSelectPreset("original");
            else handleSelectPreset(a.preset === "original" ? "theater" : a.preset || "theater");
          }}
        />
      </div>

      {/* Sound Preset Selector */}
      <div className="space-y-1.5 pt-1">
        <div className="flex items-center justify-between">
          <span className="text-xs font-mono uppercase tracking-wider text-gray-400">Cinema Sound Presets</span>
          <button
            data-testid="audio-reset-btn"
            onClick={handleResetDefaults}
            className="flex items-center gap-1 text-[11px] text-gray-400 transition-colors hover:text-red-400"
            title="Reset to recommended THEATER defaults"
          >
            <RotateCcw className="h-3 w-3" /> Reset defaults
          </button>
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {Object.entries(AUDIO_PRESETS).map(([k, p]) => (
            <button
              key={k}
              data-testid={`audio-preset-${k}`}
              onClick={() => handleSelectPreset(k)}
              className={`rounded-xl border p-2 text-left transition-all ${
                a.preset === k
                  ? "border-red-600/80 bg-red-950/40 text-white shadow-sm"
                  : "border-white/10 bg-black/30 text-gray-400 hover:border-white/20 hover:text-gray-200"
              }`}
            >
              <span className="block text-xs font-semibold">{p.name}</span>
              <span className="block truncate text-[10px] text-gray-400">{p.label}</span>
            </button>
          ))}
        </div>
        <p data-testid="active-preset-tagline" className="pt-1 text-[11px] leading-relaxed text-gray-400 italic">
          "{activePreset.tagline}"
        </p>

        {/* 900-Seat Commercial Cinema Hall Acoustics Info Card */}
        {a.preset === "grand_cinema" && (
          <div data-testid="grand-cinema-acoustics-badge" className="mt-2 rounded-xl border border-amber-500/30 bg-gradient-to-r from-amber-950/40 via-red-950/30 to-black/60 p-3 shadow-inner">
            <div className="flex items-center gap-2 pb-1.5">
              <Waves className="h-4 w-4 text-amber-400" />
              <span className="text-xs font-semibold text-amber-100 tracking-wide">
                MASSIVE 900-SEAT COMMERCIAL CINEMA DSP
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[10px] text-gray-300 sm:grid-cols-4">
              <div className="rounded-lg bg-black/40 p-2 border border-white/5">
                <span className="block font-mono text-amber-400 font-bold">+6.0 dB @ 80 Hz</span>
                <span className="text-gray-400">Horn Screen Subwoofers</span>
              </div>
              <div className="rounded-lg bg-black/40 p-2 border border-white/5">
                <span className="block font-mono text-cyan-400 font-bold">10.8 kHz LPF</span>
                <span className="text-gray-400">12 dB/oct Air Dispersion</span>
              </div>
              <div className="rounded-lg bg-black/40 p-2 border border-white/5">
                <span className="block font-mono text-emerald-400 font-bold">2.8s RT60</span>
                <span className="text-gray-400">35 ms Concrete Slapback</span>
              </div>
              <div className="rounded-lg bg-black/40 p-2 border border-white/5">
                <span className="block font-mono text-purple-400 font-bold">35% Wet / 65% Dry</span>
                <span className="text-gray-400">Zero Crowd Noise</span>
              </div>
            </div>
          </div>
        )}

        {/* Dolby Atmos 7.1 "Unfold" Interactive Showcase */}
        <div className="mt-2.5 rounded-xl border border-cyan-500/30 bg-gradient-to-r from-cyan-950/40 via-blue-950/30 to-amber-950/20 p-3 shadow-inner">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-cyan-400 animate-pulse" />
              <div>
                <span className="block text-xs font-semibold text-white tracking-wide">
                  DOLBY ATMOS 7.1 "UNFOLD"
                </span>
                <span className="block text-[10px] text-cyan-200/70">
                  Concentrated Node → Screen Stage → Wall Delays → Ceiling Planes → 7.1 Bloom
                </span>
              </div>
            </div>
            <button
              type="button"
              data-testid="btn-atmos-unfold"
              onClick={handleTriggerUnfold}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                unfoldState
                  ? "bg-amber-600 text-white shadow-md animate-pulse"
                  : "bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/30 hover:text-white"
              }`}
            >
              {unfoldState ? "Stop Unfold" : "▶ Audition Unfold"}
            </button>
          </div>

          {unfoldState && (
            <div className="mt-2.5 space-y-1.5 pt-2 border-t border-cyan-500/20">
              <div className="flex items-center justify-between text-[11px] text-cyan-300">
                <span className="font-medium">{unfoldState.label}</span>
                <span className="text-[10px] font-mono text-cyan-400">{Math.round(unfoldState.progress * 100)}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/60">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 via-sky-300 to-amber-400 transition-all duration-300"
                  style={{ width: `${Math.round(unfoldState.progress * 100)}%` }}
                />
              </div>
              <div className="grid grid-cols-5 gap-1 pt-1 text-[9px] text-center font-mono">
                <span className={`rounded py-0.5 ${unfoldState.phase >= 1 ? "bg-cyan-900/60 text-cyan-200 font-bold" : "text-gray-500"}`}>1. Node</span>
                <span className={`rounded py-0.5 ${unfoldState.phase >= 2 ? "bg-cyan-900/60 text-cyan-200 font-bold" : "text-gray-500"}`}>2. LCR</span>
                <span className={`rounded py-0.5 ${unfoldState.phase >= 3 ? "bg-cyan-900/60 text-cyan-200 font-bold" : "text-gray-500"}`}>3. Walls</span>
                <span className={`rounded py-0.5 ${unfoldState.phase >= 4 ? "bg-cyan-900/60 text-cyan-200 font-bold" : "text-gray-500"}`}>4. Height</span>
                <span className={`rounded py-0.5 ${unfoldState.phase >= 5 ? "bg-amber-900/60 text-amber-200 font-bold" : "text-gray-500"}`}>5. 7.1 Sub</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="my-2 h-px bg-white/10" />

      {/* Core Spatial & Volume Controls */}
      <Row label="Master volume">
        <Range id="audio-master-slider" label="Master" value={a.master} min={0} max={1} step={0.01} onChange={(v) => set({ master: v, muted: false })} />
      </Row>
      <Row label="Movie volume">
        <Range id="audio-movie-slider" label="Movie" value={a.movie} min={0} max={1.5} step={0.01} onChange={(v) => set({ movie: v })} />
      </Row>

      <Row label="Virtual surround" hint="Spatializes stereo into front, surround, height & subwoofer channels using HRTF.">
        <Toggle
          id="audio-surround-toggle"
          checked={a.virtualSurround !== false && a.mode === "virtual" && isEnabled}
          disabled={!isEnabled}
          onChange={(v) => set({ virtualSurround: v, mode: v ? "virtual" : "stereo" })}
        />
      </Row>

      <Row label={`Surround intensity (${Math.round((a.surroundIntensity ?? 0.85) * 100)}%)`} hint="Controls auditorium width, decorrelation and rear sound-field energy.">
        <Range
          id="audio-surround-slider"
          label="Surround intensity"
          value={a.surroundIntensity ?? 0.85}
          min={0}
          max={1.5}
          step={0.05}
          onChange={(v) => set({ surroundIntensity: v })}
        />
      </Row>

      <Row
        label={`Auditorium wall reflections (${Math.round((a.earlyReflections ?? 0.65) * 100)}%)`}
        hint="Discrete physical wall delays wrapping acoustic energy around walls and ceiling without comb filtering."
      >
        <Range
          id="audio-early-reflections-slider"
          label="Wall reflections"
          value={a.earlyReflections ?? 0.65}
          min={0}
          max={1.5}
          step={0.05}
          onChange={(v) => set({ earlyReflections: v })}
        />
      </Row>

      <Row label={`Cinema bass impact (${Math.round((a.bass ?? 0.6) * 100)}%)`} hint="80 Hz crossover sub-bass management without boomy speech or distortion.">
        <Range id="audio-bass-slider" label="Cinema bass" value={a.bass ?? 0.6} min={0} max={1.5} step={0.05} onChange={(v) => set({ bass: v })} />
      </Row>

      <Row
        label={`Dialogue & Midrange (${Math.round((a.dialogue ?? 0.65) * 100)}%)`}
        hint="3-stage matrix: 140 Hz clean-up, 380 Hz de-box, 2.4 kHz formant presence & 4.5 kHz consonant clarity."
      >
        <Range id="audio-dialogue-slider" label="Dialogue clarity" value={a.dialogue ?? 0.65} min={0} max={1.5} step={0.05} onChange={(v) => set({ dialogue: v, midrange: v })} />
      </Row>

      <Row
        label={`Treble & High-End (${Math.round((a.treble ?? 0.5) * 100)}%)`}
        hint="Air dispersion, acoustic wall damping & cinema X-curve roll-off."
      >
        <Range id="audio-treble-slider" label="Treble clarity" value={a.treble ?? 0.5} min={0} max={1.5} step={0.05} onChange={(v) => set({ treble: v })} />
      </Row>

      <Row label="Auditorium acoustics" hint={`Impulse decay modeled after ${theatre.name} (${theatre.audio.reverbSeconds}s RT60).`}>
        <Range
          id="audio-reverb-slider"
          label="Room reverb"
          value={a.reverb ?? theatre.audio.reverbDefault}
          min={0}
          max={0.5}
          step={0.01}
          onChange={(v) => set({ reverb: v })}
        />
      </Row>

      <Row label="Synthetic room tone" hint="Subtle ambient air sound that ducks automatically during movie dialogue.">
        <Toggle id="audio-ambience-toggle" checked={a.ambience && isEnabled} disabled={!isEnabled} onChange={(v) => set({ ambience: v })} />
      </Row>

      {/* Crowd Cheering & Celebration Volume */}
      <Row
        label={`Crowd Cheering volume (${Math.round((a.cheeringVolume ?? 1.0) * 100)}%)`}
        hint="Audience celebration & stadium confetti audio level (Press C in cinema to celebrate)."
      >
        <div className="flex flex-col gap-2 w-full">
          <Range
            id="audio-cheering-volume-slider"
            label="Cheering volume"
            value={a.cheeringVolume ?? 1.0}
            min={0.2}
            max={2.0}
            step={0.05}
            onChange={(v) => set({ cheeringVolume: v })}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                id="audio-cheering-volume-increase-btn"
                data-testid="audio-cheering-volume-increase-btn"
                onClick={() => increaseCheeringVolume()}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/20 px-2.5 py-1 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 hover:text-white transition-all shadow-sm"
                title="Increase crowd cheering volume (+15%)"
              >
                <PartyPopper className="h-3 w-3 text-rose-400" />
                + Vol ({Math.round((a.cheeringVolume ?? 1.0) * 100)}%)
              </button>
              <button
                type="button"
                id="audio-cheering-volume-decrease-btn"
                data-testid="audio-cheering-volume-decrease-btn"
                onClick={() => decreaseCheeringVolume()}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-xs text-gray-400 hover:bg-white/10 hover:text-gray-200 transition-colors"
                title="Decrease cheering volume (-15%)"
              >
                - Vol
              </button>
            </div>
            <button
              type="button"
              id="audio-cheering-test-btn"
              data-testid="audio-cheering-test-btn"
              onClick={() => triggerCrowdCelebration()}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-gray-200 hover:bg-white/10 hover:text-white transition-colors"
              title="Audition crowd cheer effect & confetti"
            >
              🎉 Test Cheer (C)
            </button>
          </div>
        </div>
      </Row>

      {/* Advanced Parametric Cinema EQ Accordion */}
      <div className="pt-1">
        <button
          type="button"
          data-testid="toggle-advanced-eq"
          onClick={() => setShowEq(!showEq)}
          className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-left text-xs font-medium text-gray-300 transition-colors hover:border-white/20 hover:text-white"
        >
          <span className="flex items-center gap-2">
            <Sliders className="h-3.5 w-3.5 text-red-400" />
            <span>Advanced Cinema EQ (6-Band Parametric)</span>
          </span>
          {showEq ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {showEq && (
          <div data-testid="advanced-eq-controls" className="mt-2 space-y-1 rounded-xl border border-white/10 bg-black/40 p-3">
            <div className="flex items-center justify-between pb-1">
              <span className="text-[11px] font-mono text-gray-400">EQ Curve Adjustment</span>
              <button
                type="button"
                data-testid="eq-flat-btn"
                onClick={() => set({ eq: { subBass: 0, bass: 0, lowMid: 0, presence: 0, highMid: 0, treble: 0 } })}
                className="text-[10px] text-gray-500 hover:text-gray-300"
              >
                Set Flat (0 dB)
              </button>
            </div>

            <Row label={`Sub-bass (50 Hz) ${((a.eq?.subBass ?? 2) >= 0 ? "+" : "")}${(a.eq?.subBass ?? 2).toFixed(1)} dB`}>
              <Range id="eq-subbass-slider" label="Sub-bass" value={a.eq?.subBass ?? 2} min={-6} max={8} step={0.5} onChange={(v) => handleEqChange("subBass", v)} />
            </Row>

            <Row label={`Bass (130 Hz) ${((a.eq?.bass ?? 1) >= 0 ? "+" : "")}${(a.eq?.bass ?? 1).toFixed(1)} dB`}>
              <Range id="eq-bass-slider" label="Bass" value={a.eq?.bass ?? 1} min={-6} max={6} step={0.5} onChange={(v) => handleEqChange("bass", v)} />
            </Row>

            <Row label={`Low-Mid (420 Hz) ${((a.eq?.lowMid ?? -0.8) >= 0 ? "+" : "")}${(a.eq?.lowMid ?? -0.8).toFixed(1)} dB`} hint="Reduces boxy auditorium resonance.">
              <Range id="eq-lowmid-slider" label="Low-mid" value={a.eq?.lowMid ?? -0.8} min={-6} max={6} step={0.5} onChange={(v) => handleEqChange("lowMid", v)} />
            </Row>

            <Row label={`Presence (2.5 kHz) ${((a.eq?.presence ?? 2.6) >= 0 ? "+" : "")}${(a.eq?.presence ?? 2.6).toFixed(1)} dB`} hint="Speech intelligibility and vocal consonants.">
              <Range id="eq-presence-slider" label="Presence" value={a.eq?.presence ?? 2.6} min={-6} max={8} step={0.5} onChange={(v) => handleEqChange("presence", v)} />
            </Row>

            <Row label={`High-Mid (5.0 kHz) ${((a.eq?.highMid ?? 1.2) >= 0 ? "+" : "")}${(a.eq?.highMid ?? 1.2).toFixed(1)} dB`}>
              <Range id="eq-highmid-slider" label="High-mid" value={a.eq?.highMid ?? 1.2} min={-6} max={6} step={0.5} onChange={(v) => handleEqChange("highMid", v)} />
            </Row>

            <Row label={`Treble / X-Curve (9.5 kHz) ${((a.eq?.treble ?? -1.2) >= 0 ? "+" : "")}${(a.eq?.treble ?? -1.2).toFixed(1)} dB`} hint="Smooth roll-off to avoid digital harshness.">
              <Range id="eq-treble-slider" label="Treble" value={a.eq?.treble ?? -1.2} min={-6} max={6} step={0.5} onChange={(v) => handleEqChange("treble", v)} />
            </Row>
          </div>
        )}
      </div>

      <div className="my-2 h-px bg-white/10" />

      {/* Output Hardware & Format */}
      <Row label="Hardware routing">
        <Segmented
          id="audio-mode"
          value={a.mode}
          onChange={(v) => set({ mode: v })}
          options={[
            { value: "virtual", label: "Virtual HRTF" },
            { value: "stereo", label: "Stereo Direct" },
            { value: "discrete", label: "Device 5.1/7.1", disabled: !(outputs > 2), title: outputs > 2 ? `${outputs} hardware channels available` : "Device reports stereo only" },
          ]}
        />
      </Row>
      <p data-testid="audio-output-info" className="text-[11px] text-gray-500">
        Hardware output: {outputs ? `${outputs} channel${outputs > 1 ? "s" : ""}${outputs > 2 ? " (multichannel capable)" : " (stereo headphones/speakers)"}` : "active on first playback"}
      </p>

      {/* Virtual Cinema Speaker Layout */}
      <div className="pt-2">
        <div className="flex items-center justify-between pb-1.5">
          <span className="text-xs font-mono uppercase tracking-wider text-gray-400">Auditorium Speaker Layout</span>
          <div className="flex items-center gap-2">
            {test.running && (
              <button
                type="button"
                data-testid="stop-speaker-test-btn"
                onClick={test.stopTest}
                className="rounded-lg border border-red-500/40 bg-red-950/40 px-2 py-0.5 text-xs font-semibold text-red-200 hover:bg-red-900/50"
              >
                Stop
              </button>
            )}
            <button
              data-testid="speaker-test-btn"
              onClick={test.running ? test.stopTest : test.runAll}
              className={`btn-ghost !py-1 !text-xs ${test.running ? "!text-amber-300 font-bold animate-pulse" : ""}`}
            >
              <Speaker className="h-3.5 w-3.5" />
              {test.running ? (test.isEnsemble ? "Full Ensemble..." : "Testing...") : "Test all speakers"}
            </button>
          </div>
        </div>

        {test.running && (
          <div data-testid="active-speaker-test-banner" className="mb-2 rounded-xl border border-red-500/40 bg-gradient-to-r from-red-950/60 via-black to-red-950/30 p-2.5 shadow-inner">
            <div className="flex items-center justify-between text-xs font-medium text-white">
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-red-500 animate-ping" />
                <span>{test.isEnsemble ? "Full Theater Ensemble — All Speakers Firing Together" : `Testing ${test.current?.label || test.current?.id}`}</span>
              </span>
              <span className="font-mono text-[11px] text-red-300">
                {test.index} / {test.total}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/60">
              <div
                className="h-full bg-gradient-to-r from-red-500 via-amber-400 to-red-400 transition-all duration-300"
                style={{ width: `${Math.min(100, Math.round((test.index / test.total) * 100))}%` }}
              />
            </div>
          </div>
        )}

        <SpeakerLayout theatre={theatre} listener={seat.eye} onTest={test.runOne} />
        <p className="pt-1.5 text-[10px] leading-relaxed text-gray-500">
          Listening perspective tuned for Seat {seat.id}. Screen channels behind screen (White) · Surrounds on walls (Grey) · Height layer on ceiling (Blue) · Subwoofers on floor (Amber). All {theatre.speakers.length} virtual speakers active during playback. Tap any speaker dot to ping it individually with spatial HRTF sound.
        </p>
      </div>
    </div>
  );
}
