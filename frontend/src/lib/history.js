const KEY = "cinema.history.v1";

export function getHistory() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
}

export function saveProgress(source, position, duration, theatreId, seatId) {
  if (!source || !duration || !isFinite(duration) || position < 3) return;
  const entry = {
    key: source.key, kind: source.kind, name: source.name, size: source.size || 0,
    url: source.kind === "file" ? null : source.url, embedId: source.embedId || null,
    position, duration, theatreId, seatId, updatedAt: Date.now(),
  };
  const list = getHistory().filter((h) => h.key !== source.key);
  list.unshift(entry);
  localStorage.setItem(KEY, JSON.stringify(list.slice(0, 6)));
}

export function removeHistory(key) {
  localStorage.setItem(KEY, JSON.stringify(getHistory().filter((h) => h.key !== key)));
}

export function getCues(key) {
  try {
    return JSON.parse(localStorage.getItem("cinema.cues." + key)) || [];
  } catch {
    return [];
  }
}

export function saveCues(key, cues) {
  if (key) localStorage.setItem("cinema.cues." + key, JSON.stringify(cues));
}
