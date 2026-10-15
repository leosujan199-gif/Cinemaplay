import { create } from "zustand";
import { THEATRES, DEFAULT_THEATRE } from "@/lib/theatre-config";
import { DEFAULT_AUDIO } from "@/lib/audio-config";
import { defaultGraphics } from "@/lib/graphics";
import { getSeats, bestSeat } from "@/lib/seat-geometry";
import { engine } from "@/components/audio/AudioEngine";
import { toast } from "sonner";

const KEY = "cinema.prefs.v1";
const saved = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
})();

export const INITIAL_PLAYBACK = { status: "idle", currentTime: 0, duration: 0, buffered: 0, videoWidth: 0, videoHeight: 0 };

export const useCinema = create(() => ({
  theatreId: THEATRES[saved.theatreId] ? saved.theatreId : DEFAULT_THEATRE,
  seatByTheatre: saved.seatByTheatre || {},
  seatPriority: saved.seatPriority || "balanced",
  cameraMode: "seated", // "seated", "walk-first", "walk-third", "overview"
  walkMode: saved.walkMode || "first", // "first" (first-person walk) or "third" (third-person avatar)
  character: {
    position: [0, 1.18, 9.5],
    yaw: 0,
    pitch: 0,
    moving: false,
    running: false,
  },
  nearSeat: null, // { id, row, number, eye, position }
  viewNonce: 0,
  source: null,
  sourceError: null,
  pendingSeek: 0,
  autoplayPending: false,
  playback: INITIAL_PLAYBACK,
  settings: {
    graphics: defaultGraphics(),
    sensitivity: 1,
    reduceMotion: false,
    headMotion: true,
    colorReaction: true,
    screenBounceIntensity: saved.settings?.screenBounceIntensity ?? 1.0,
    ...saved.settings,
  },
  screenConfig: {
    scale: 1.0,
    scaleY: 1.0,
    verticalOffset: 0.0,
    distance: 0.0,
    curvature: 0.0,
    aspectMask: "auto", // "auto", "16:9", "1.85:1", "2.39:1"
    ...(saved.screenConfig || {}),
  },
  cameraConfig: {
    eyeHeight: 0.0, // vertical eye height offset (-0.3 to +0.5m)
    pitch: 0.0, // vertical tilt offset (-15 to +25 deg)
    yaw: 0.0,
    fov: 52.0, // 35 to 85
    ...(saved.cameraConfig || {}),
  },
  lightingConfig: {
    preShowBrightness: saved.lightingConfig?.preShowBrightness ?? 0.95,
    movieHouseLights: saved.lightingConfig?.movieHouseLights ?? 0.03,
    wallSeatBounceIntensity: saved.lightingConfig?.wallSeatBounceIntensity ?? 1.0,
    smartIntermission: saved.lightingConfig?.smartIntermission ?? true,
    ...(saved.lightingConfig || {}),
  },
  immersion: {
    bassShakeIntensity: saved.immersion?.bassShakeIntensity ?? 0.4,
    projectorBeam: saved.immersion?.projectorBeam ?? true,
    ...(saved.immersion || {}),
  },
  audio: {
    ...DEFAULT_AUDIO,
    ...saved.audio,
    eq: { ...DEFAULT_AUDIO.eq, ...(saved.audio?.eq || {}) },
  },
  effects: { enabled: false, vibration: true, wind: true, lights: true, fog: true, intensity: 0.6, ...saved.effects },
  cues: [],
  fxActive: {},
  houseLevel: saved.houseLevel ?? 0.85,
  autoDim: saved.autoDim ?? true,
  lightsOn: saved.lightsOn ?? null,
  lightsOff: saved.lightsOff ?? false,
  accent: saved.accent || null,
  panel: null,
  linkOpen: false,
  fullscreen: false,
  speakerTest: null,
  outputChannels: 2,
  celebrating: false,
  celebrationNonce: 0,
  ticketVaultOpen: false,
  ticketStubs: [],
}));

let celebrationTimeout = null;

export function triggerCrowdCelebration() {
  try {
    engine.playCrowdCheer(6.5);
  } catch (err) {
    console.warn("Could not play crowd cheer", err);
  }
  if (celebrationTimeout) clearTimeout(celebrationTimeout);
  setCinema((prev) => ({
    celebrating: true,
    celebrationNonce: (prev.celebrationNonce || 0) + 1,
  }));
  celebrationTimeout = setTimeout(() => {
    setCinema({ celebrating: false });
  }, 6500);
}

export function stopCrowdCelebration() {
  if (celebrationTimeout) clearTimeout(celebrationTimeout);
  try {
    engine.stopCrowdCheer();
  } catch {}
  setCinema({ celebrating: false });
}

export function increaseCheeringVolume(step = 0.15) {
  const current = useCinema.getState().audio?.cheeringVolume ?? 1.0;
  const next = Math.min(2.0, Math.round((current + step) * 100) / 100);
  patch("audio", { cheeringVolume: next });
  toast(`Cheering volume: ${Math.round(next * 100)}%`, {
    description: next >= 2.0 ? "Maximum cheering volume reached (200%)" : `Increased cheering audio (+${Math.round(step * 100)}%)`,
  });
  return next;
}

export function decreaseCheeringVolume(step = 0.15) {
  const current = useCinema.getState().audio?.cheeringVolume ?? 1.0;
  const next = Math.max(0.2, Math.round((current - step) * 100) / 100);
  patch("audio", { cheeringVolume: next });
  toast(`Cheering volume: ${Math.round(next * 100)}%`, {
    description: `Decreased cheering audio (-${Math.round(step * 100)}%)`,
  });
  return next;
}

export function isLightingLit(s) {
  if (typeof s.lightsOn === "boolean") return s.lightsOn;
  if (typeof s.lightsOff === "boolean") return !s.lightsOff;
  const playing = s.playback?.status === "playing" || s.playback?.status === "buffering";
  return !(s.autoDim && playing);
}

export const setCinema = (p) => useCinema.setState(typeof p === "function" ? p(useCinema.getState()) : p);
export const patch = (key, p) => useCinema.setState((s) => ({ [key]: { ...s[key], ...p } }));

let persistTimeout = null;
useCinema.subscribe((s) => {
  if (persistTimeout) clearTimeout(persistTimeout);
  persistTimeout = setTimeout(() => {
    try {
      const { cues, ...fx } = s.effects;
      localStorage.setItem(KEY, JSON.stringify({
        theatreId: s.theatreId,
        seatByTheatre: s.seatByTheatre,
        seatPriority: s.seatPriority,
        settings: s.settings,
        screenConfig: s.screenConfig,
        cameraConfig: s.cameraConfig,
        lightingConfig: s.lightingConfig,
        immersion: s.immersion,
        walkMode: s.walkMode,
        audio: s.audio,
        effects: fx,
        houseLevel: s.houseLevel,
        autoDim: s.autoDim,
        lightsOn: s.lightsOn,
        lightsOff: s.lightsOff,
        accent: s.accent,
      }));
    } catch { /* storage full or disabled */ }
  }, 350);

  if (typeof document !== "undefined") {
    const isLit = isLightingLit(s);
    document.body.classList.toggle("theater-lights-off", !isLit);
  }
});

export function selectedSeatFor(state, theatreId = state.theatreId) {
  const seats = getSeats(theatreId);
  const id = state.seatByTheatre[theatreId];
  return seats.find((s) => s.id === id) || bestSeat(seats, "balanced");
}

export const useTheatre = () => THEATRES[useCinema((s) => s.theatreId)];
export const useSelectedSeat = () => useCinema((s) => selectedSeatFor(s));

export function selectSeat(theatreId, seatId) {
  setCinema((s) => ({
    seatByTheatre: { ...s.seatByTheatre, [theatreId]: seatId },
    cameraMode: "seated",
    viewNonce: s.viewNonce + 1,
    nearSeat: null,
  }));
}

/**
 * Toggle between First-Person Walk Mode and Third-Person Character View.
 * If currently seated or in overview, transitions into walk mode.
 */
export function toggleWalkMode() {
  const s = useCinema.getState();
  if (s.cameraMode === "seated" || s.cameraMode === "overview") {
    standUp();
    return;
  }
  const nextMode = s.walkMode === "first" ? "third" : "first";
  setCinema({
    walkMode: nextMode,
    cameraMode: nextMode === "third" ? "walk-third" : "walk-first",
  });
  toast(nextMode === "third" ? "Third-Person View" : "First-Person View", {
    description: "Use WASD or Arrow Keys to explore the auditorium",
  });
}

/**
 * Interactive "Stand Up" action: transitions from seated to free-roam walk mode
 * in the aisle near their current seat.
 */
export function standUp() {
  const s = useCinema.getState();
  const seat = selectedSeatFor(s);
  const walkCam = s.walkMode === "third" ? "walk-third" : "walk-first";
  // Place character in aisle adjacent to seat
  const seatPos = seat.position || [0, 0, 0];
  const charX = seatPos[0] > 0 ? seatPos[0] + 0.6 : seatPos[0] - 0.6;
  const charZ = seatPos[2];
  const charY = seatPos[1];

  setCinema({
    cameraMode: walkCam,
    character: {
      position: [charX, charY, charZ],
      yaw: 0,
      pitch: 0,
      moving: false,
      running: false,
    },
    viewNonce: s.viewNonce + 1,
  });
  toast("Exploring Theater", {
    description: "Press E to sit in any highlighted seat · WASD to walk",
  });
}

/**
 * Interactive "Sit Down" action: smoothly sits in target seat
 */
export function sitDown(targetSeatId) {
  const s = useCinema.getState();
  const seatId = targetSeatId || s.nearSeat?.id || s.seatByTheatre[s.theatreId];
  if (!seatId) return;
  const seats = getSeats(s.theatreId);
  const seatObj = seats.find((st) => st.id === seatId);
  setCinema({
    cameraMode: "seated",
    seatByTheatre: { ...s.seatByTheatre, [s.theatreId]: seatId },
    nearSeat: null,
    viewNonce: s.viewNonce + 1,
  });
  if (seatObj) {
    toast(`Seated in Row ${seatObj.row}, Seat ${seatObj.number}`, {
      description: "Press E anytime to stand back up and explore",
    });
  }
}

/**
 * Applies a saved theater preset
 */
export function applyTheaterPreset(preset) {
  if (!preset) return;
  const s = useCinema.getState();
  const updates = {};
  if (preset.theatre_id && THEATRES[preset.theatre_id] && preset.theatre_id !== s.theatreId) {
    updates.theatreId = preset.theatre_id;
  }
  if (preset.screen) updates.screenConfig = { ...s.screenConfig, ...preset.screen };
  if (preset.camera || preset.seating) {
    const seatCfg = preset.seating || {};
    updates.cameraConfig = {
      ...s.cameraConfig,
      pitch: seatCfg.pitch ?? s.cameraConfig.pitch,
      fov: seatCfg.fov ?? s.cameraConfig.fov,
    };
    if (seatCfg.row && seatCfg.seat) {
      const seats = getSeats(preset.theatre_id || s.theatreId);
      const match = seats.find((x) => x.row === seatCfg.row && x.number === seatCfg.seat);
      if (match) {
        updates.seatByTheatre = { ...s.seatByTheatre, [preset.theatre_id || s.theatreId]: match.id };
      }
    }
  }
  if (preset.lighting) updates.lightingConfig = { ...s.lightingConfig, ...preset.lighting };
  if (preset.immersion) updates.immersion = { ...s.immersion, ...preset.immersion };
  setCinema(updates);
  toast(`Preset applied: ${preset.name || "Custom"}`);
}

