import { toast } from "sonner";
import { useCinema } from "@/store/cinema-store";
import { THEATRES } from "@/lib/theatre-config";
import { selectedSeatFor } from "@/store/cinema-store";
import { movieColorReaction } from "@/lib/movie-color-reaction";

const TICKETS_KEY = "cinemaplay.ticket_vault.v1";
const MINTED_SESSION_KEYS = new Set();

function timeoutSignal(ms) {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
    return AbortSignal.timeout(ms);
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

export async function fetchTicketStubs() {
  let serverStubs = [];
  try {
    const res = await fetch("/api/tickets", { signal: timeoutSignal(3000) });
    if (res.ok) {
      serverStubs = await res.json();
    }
  } catch {}

  let localStubs = [];
  try {
    localStubs = JSON.parse(localStorage.getItem(TICKETS_KEY) || "[]");
  } catch {}

  // Deduplicate stubs by ID
  const map = new Map();
  for (const s of [...serverStubs, ...localStubs]) {
    if (s && s.id && !map.has(s.id)) {
      map.set(s.id, s);
    }
  }

  return Array.from(map.values()).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

export async function mintTicketStubIfNeeded(playback, source) {
  if (!playback || !source || playback.duration <= 30) return null;
  const progress = playback.currentTime / playback.duration;
  if (progress < 0.8) return null;

  // Extract movie title from source or metadata
  const rawTitle = source.name || source.url?.split("/").pop() || "Untitled Feature Film";
  const title = rawTitle.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ");

  const dedupeKey = `${title}-${Math.floor(playback.duration)}`;
  if (MINTED_SESSION_KEYS.has(dedupeKey)) return null;

  // Check if already in localStorage
  try {
    const existing = JSON.parse(localStorage.getItem(TICKETS_KEY) || "[]");
    if (existing.some((t) => t.movie_title === title)) {
      MINTED_SESSION_KEYS.add(dedupeKey);
      return null;
    }
  } catch {}

  MINTED_SESSION_KEYS.add(dedupeKey);

  const s = useCinema.getState();
  const theatre = THEATRES[s.theatreId];
  const seat = selectedSeatFor(s);
  const reaction = movieColorReaction.getState();
  const screenColorHex = `#${reaction.color.getHexString()}`;

  const stub = {
    id: `ticket-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    movie_title: title,
    watch_date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    runtime_seconds: Math.round(playback.duration),
    theatre_id: theatre.id,
    theatre_name: theatre.name,
    seat_row: seat.row,
    seat_number: seat.number,
    dominant_colors: [screenColorHex, "#dc2626", "#1e293b"],
    created_at: new Date().toISOString(),
  };

  // 1. Save to LocalStorage
  try {
    const existing = JSON.parse(localStorage.getItem(TICKETS_KEY) || "[]");
    existing.unshift(stub);
    localStorage.setItem(TICKETS_KEY, JSON.stringify(existing));
  } catch {}

  // 2. Persist to MongoDB API if available
  try {
    await fetch("/api/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(stub),
      signal: timeoutSignal(3000),
    });
  } catch {}

  toast("🎟️ Vintage Ticket Stub Minted!", {
    description: `Added "${title}" (Row ${seat.row}, Seat ${seat.number}) to your Ticket Vault.`,
  });

  return stub;
}

export async function deleteTicketStub(ticketId) {
  try {
    const existing = JSON.parse(localStorage.getItem(TICKETS_KEY) || "[]");
    const filtered = existing.filter((t) => t.id !== ticketId);
    localStorage.setItem(TICKETS_KEY, JSON.stringify(filtered));
  } catch {}

  try {
    await fetch(`/api/tickets/${ticketId}`, {
      method: "DELETE",
      signal: timeoutSignal(3000),
    });
  } catch {}

  toast("Ticket stub removed");
}
