import { getVideo } from "./video-element";
import { engine } from "@/components/audio/AudioEngine";
import { useCinema, setCinema, INITIAL_PLAYBACK } from "@/store/cinema-store";
import { getCues } from "./history";
import { toast } from "sonner";

let embed = null;
let objectUrl = null;
export const diagnostics = { objectUrlsCreated: 0, objectUrlsRevoked: 0 };

export const registerEmbed = (api) => { embed = api; };
const kind = () => useCinema.getState().source?.kind;
const isEmbed = () => kind() === "youtube" || kind() === "vimeo";

export const media = {
  play() {
    if (isEmbed()) return embed?.play();
    const v = getVideo();
    if (!v.currentSrc && !v.src) return;
    engine.ensure();
    engine.resume();
    v.play().catch((e) => {
      if (e.name === "NotAllowedError") toast("Press play to start the film", { description: "The browser needs a click before playing sound." });
    });
  },
  pause() {
    if (isEmbed()) return embed?.pause();
    getVideo().pause();
  },
  toggle() {
    const st = useCinema.getState().playback.status;
    if (st === "playing" || st === "buffering") this.pause();
    else this.play();
  },
  seek(t) {
    const d = useCinema.getState().playback.duration || 0;
    const c = Math.max(0, Math.min(d, t));
    if (isEmbed()) embed?.seek(c);
    else getVideo().currentTime = c;
    setCinema((s) => ({ playback: { ...s.playback, currentTime: c } }));
  },
  seekBy(dt) { this.seek(useCinema.getState().playback.currentTime + dt); },
  setEmbedVolume(v) { embed?.setVolume?.(v); },
  controllable() { const k = kind(); return !!k && k !== "vimeo"; },
};

function revoke() {
  if (objectUrl) {
    URL.revokeObjectURL(objectUrl);
    diagnostics.objectUrlsRevoked++;
    objectUrl = null;
  }
}

function setSource(src, resumeAt = 0) {
  const v = getVideo();
  v.pause();
  embed = null;
  setCinema({ source: src, sourceError: null, pendingSeek: resumeAt, autoplayPending: true, playback: { ...INITIAL_PLAYBACK, status: "loading" }, cues: getCues(src.key), fxActive: {} });
  if (src.kind === "file" || src.kind === "direct") {
    // CORS mode only for genuinely cross-origin links; same-origin/blob URLs must not require CORS (breaks in sandboxed/opaque-origin frames).
    const cross = !src.url.startsWith("blob:") && new URL(src.url, window.location.href).origin !== window.location.origin;
    if (cross) v.crossOrigin = "anonymous";
    else v.removeAttribute("crossorigin");
    v.src = src.url;
    v.load();
  } else {
    v.removeAttribute("src");
    v.load();
  }
}

export function loadFile(file, resumeAt = 0) {
  if (!file) return;
  if (file.type && !file.type.startsWith("video/") && !file.type.startsWith("audio/")) {
    setCinema({ sourceError: `"${file.name}" isn't a video file.` });
    return false;
  }
  revoke();
  objectUrl = URL.createObjectURL(file);
  diagnostics.objectUrlsCreated++;
  const support = file.type ? getVideo().canPlayType(file.type) : "maybe";
  setSource({
    kind: "file", url: objectUrl, name: file.name, size: file.size, mime: file.type || "unknown",
    key: `file:${file.name}:${file.size}`, codecWarning: support === "" ? "Your browser reports it may not support this format." : null,
  }, resumeAt);
  return true;
}

export function loadParsed(p, resumeAt = 0) {
  revoke();
  if (p.kind === "youtube") setSource({ kind: "youtube", embedId: p.embedId, url: p.url, name: "YouTube video", key: `yt:${p.embedId}` }, resumeAt || p.start || 0);
  else if (p.kind === "vimeo") setSource({ kind: "vimeo", embedId: p.embedId, url: p.url, name: "Vimeo video", key: `vimeo:${p.embedId}` });
  else setSource({ kind: "direct", url: p.url, name: p.name, probe: !!p.probe, key: `url:${p.url}` }, resumeAt);
}

export function clearSource() {
  revoke();
  const v = getVideo();
  v.pause();
  v.removeAttribute("src");
  v.load();
  embed = null;
  setCinema({ source: null, sourceError: null, playback: INITIAL_PLAYBACK, cues: [] });
}

export const SAMPLE = { kind: "direct", get url() { return getVideo().canPlayType('video/webm; codecs="vp8, vorbis"') ? "/samples/sintel.webm" : "/samples/sintel.mp4"; }, name: "Sintel (trailer) — © Blender Foundation, CC BY 3.0" };
