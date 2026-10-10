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
  cameraMode: "seated",
  viewNonce: 0,
  source: null,
  sourceError: null,
  pendingSeek: 0,
  autoplayPending: false,
  playback: INITIAL_PLAYBACK,
  settings: { graphics: defaultGraphics(), sensitivity: 1, reduceMotion: false, headMotion: true, colorReaction: true, ...saved.settings },
  audio: {
    ...DEFAULT_AUDIO,
    ...saved.audio,
    eq: { ...DEFAULT_AUDIO.eq, ...(saved.audio?.eq || {}) },
  },
  effects: { enabled: false, vibration: true, wind: true, lights: true, fog: true, intensity: 0.6, ...saved.effects },
  cues: [],
  fxActive: {},
  houseLevel: saved.houseLevel ?? 0.8,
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

useCinema.subscribe((s) => {
  try {
    const { cues, ...fx } = s.effects;
    localStorage.setItem(KEY, JSON.stringify({
      theatreId: s.theatreId, seatByTheatre: s.seatByTheatre, seatPriority: s.seatPriority, settings: s.settings,
      audio: s.audio, effects: fx, houseLevel: s.houseLevel, autoDim: s.autoDim, lightsOn: s.lightsOn, lightsOff: s.lightsOff, accent: s.accent,
    }));
  } catch { /* storage full or disabled */ }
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
  setCinema((s) => ({ seatByTheatre: { ...s.seatByTheatre, [theatreId]: seatId }, cameraMode: "seated", viewNonce: s.viewNonce + 1 }));
}
