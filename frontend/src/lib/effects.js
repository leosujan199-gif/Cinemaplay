import { useCinema, setCinema } from "@/store/cinema-store";
import { engine } from "@/components/audio/AudioEngine";

export const EFFECT_TYPES = {
  vibration: { label: "Seat vibration", ms: 1800 },
  wind: { label: "Wind burst", ms: 2200 },
  lights: { label: "Lightning strobe", ms: 1400 },
};

// Software simulation only: camera shake, particles, light flashes and generated sound.
export function triggerEffect(type, ms = EFFECT_TYPES[type]?.ms || 1500) {
  const s = useCinema.getState();
  if (!s.effects.enabled || !s.effects[type] || s.theatreId !== "4dx") return false;
  setCinema((st) => ({ fxActive: { ...st.fxActive, [type]: performance.now() + ms } }));
  const k = s.effects.intensity;
  if (type === "vibration") engine.rumble(ms / 1000, k);
  if (type === "wind") engine.wind(ms / 1000, k, [0, 4, 2]);
  if (type === "lights") engine.burst({ seconds: 0.9, filter: "lowpass", freq: 300, gain: 0.25 * k });
  return true;
}

export function emergencyStop() {
  engine.stopEffects();
  setCinema((s) => ({ fxActive: {}, effects: { ...s.effects, enabled: false } }));
}

export function isActive(fx, type) {
  return (fx[type] || 0) > performance.now();
}
