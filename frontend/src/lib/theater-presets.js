import { useCinema, setCinema, applyTheaterPreset } from "@/store/cinema-store";
import { getSeats } from "@/lib/seat-geometry";
import { toast } from "sonner";

const LOCAL_STORAGE_KEY = "cinemaplay.presets.v2";

function timeoutSignal(ms) {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
    return AbortSignal.timeout(ms);
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

export const DEFAULT_PRESETS = [
  {
    id: "preset-center-imax",
    name: "Center Row IMAX & High Glow",
    theatre_id: "imax",
    screen: { scale: 1.35, scaleY: 1.0, verticalOffset: 0.15, distance: 0.0, curvature: 0.15, aspectMask: "auto" },
    seating: { row: "G", seat: 12, pitch: 8, fov: 68, viewMode: "seated" },
    lighting: { preShowBrightness: 0.95, movieHouseLights: 0.02, wallSeatBounceIntensity: 1.2, smartIntermission: true },
    immersion: { bassShakeIntensity: 0.55 },
    builtin: true,
  },
  {
    id: "preset-classic-velvet",
    name: "Classic Velvet & Intimate Glow",
    theatre_id: "standard",
    screen: { scale: 1.0, scaleY: 1.0, verticalOffset: 0.0, distance: 0.0, curvature: 0.0, aspectMask: "1.85:1" },
    seating: { row: "E", seat: 9, pitch: 4, fov: 52, viewMode: "seated" },
    lighting: { preShowBrightness: 0.9, movieHouseLights: 0.04, wallSeatBounceIntensity: 0.9, smartIntermission: true },
    immersion: { bassShakeIntensity: 0.35 },
    builtin: true,
  },
  {
    id: "preset-dolby-recliner",
    name: "Dolby Black Box & Deep Sub Bass",
    theatre_id: "dolby",
    screen: { scale: 1.15, scaleY: 1.0, verticalOffset: -0.1, distance: 0.0, curvature: 0.08, aspectMask: "2.39:1" },
    seating: { row: "D", seat: 7, pitch: 5, fov: 58, viewMode: "seated" },
    lighting: { preShowBrightness: 0.85, movieHouseLights: 0.01, wallSeatBounceIntensity: 1.1, smartIntermission: true },
    immersion: { bassShakeIntensity: 0.7 },
    builtin: true,
  },
];

export async function fetchPresets() {
  let serverPresets = [];
  try {
    const res = await fetch("/api/presets", { signal: timeoutSignal(3000) });
    if (res.ok) {
      serverPresets = await res.json();
    }
  } catch {
    // Backend offline / Cloudflare Pages static fallback
  }

  let localPresets = [];
  try {
    localPresets = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || "[]");
  } catch {}

  // Merge unique presets
  const combined = [...DEFAULT_PRESETS];
  const seenIds = new Set(combined.map((p) => p.id));

  for (const p of [...localPresets, ...serverPresets]) {
    if (p && p.id && !seenIds.has(p.id)) {
      seenIds.add(p.id);
      combined.push(p);
    }
  }

  return combined;
}

export async function saveCustomPreset(name) {
  const s = useCinema.getState();
  const seat = s.seatByTheatre[s.theatreId];
  const seats = getSeats(s.theatreId);
  const seatObj = seats.find((st) => st.id === seat) || seats[0];

  const preset = {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || `My Preset ${new Date().toLocaleDateString()}`,
    theatre_id: s.theatreId,
    screen: {
      scale: s.screenConfig?.scale ?? 1.0,
      scaleY: s.screenConfig?.scaleY ?? 1.0,
      verticalOffset: s.screenConfig?.verticalOffset ?? 0.0,
      distance: s.screenConfig?.distance ?? 0.0,
      curvature: s.screenConfig?.curvature ?? 0.0,
      aspectMask: s.screenConfig?.aspectMask ?? "auto",
    },
    seating: {
      row: seatObj?.row || "D",
      seat: seatObj?.number || 8,
      cameraPos: [0, 1.25, -4],
      pitch: s.cameraConfig?.pitch ?? 0,
      fov: s.cameraConfig?.fov ?? 52,
      viewMode: s.cameraMode,
    },
    lighting: {
      preShowBrightness: s.lightingConfig?.preShowBrightness ?? 0.95,
      movieHouseLights: s.lightingConfig?.movieHouseLights ?? 0.03,
      wallSeatBounceIntensity: s.lightingConfig?.wallSeatBounceIntensity ?? 1.0,
      smartIntermission: s.lightingConfig?.smartIntermission ?? true,
    },
    immersion: {
      bassShakeIntensity: s.immersion?.bassShakeIntensity ?? 0.4,
    },
    created_at: new Date().toISOString(),
  };

  // 1. Save to LocalStorage
  try {
    const existing = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || "[]");
    existing.unshift(preset);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(existing));
  } catch {}

  // 2. Persist to MongoDB API if available
  try {
    await fetch("/api/presets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(preset),
      signal: timeoutSignal(3000),
    });
  } catch {}

  toast(`Preset saved: "${preset.name}"`, {
    description: "Saved to your auditorium configurations",
  });

  return preset;
}

export async function deleteCustomPreset(presetId) {
  // 1. Remove from LocalStorage
  try {
    const existing = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || "[]");
    const filtered = existing.filter((p) => p.id !== presetId);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(filtered));
  } catch {}

  // 2. Remove from MongoDB API if available
  try {
    await fetch(`/api/presets/${presetId}`, {
      method: "DELETE",
      signal: timeoutSignal(3000),
    });
  } catch {}

  toast("Preset removed");
}
