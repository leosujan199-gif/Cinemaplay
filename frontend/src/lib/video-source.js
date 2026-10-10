const DIRECT = /\.(mp4|m4v|webm|ogv|ogg|mov)$/i;
const BLOCKED = {
  "netflix.com": "Netflix", "primevideo.com": "Prime Video", "amazon.com": "Amazon", "disneyplus.com": "Disney+", "hulu.com": "Hulu",
  "max.com": "Max", "hbomax.com": "HBO Max", "tv.apple.com": "Apple TV+", "paramountplus.com": "Paramount+", "peacocktv.com": "Peacock",
};
const UNSUPPORTED = { "tiktok.com": "TikTok", "instagram.com": "Instagram", "facebook.com": "Facebook", "x.com": "X", "twitter.com": "X", "twitch.tv": "Twitch", "dailymotion.com": "Dailymotion" };

const fail = (error) => ({ ok: false, error });

function ytTime(v) {
  if (!v) return 0;
  if (/^\d+$/.test(v)) return +v;
  const m = v.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/);
  return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
}

export function parseVideoUrl(input) {
  let s = (input || "").trim();
  if (!s) return fail("Paste a link to a video first.");
  if (!/^[a-z]+:\/\//i.test(s)) {
    if (/^[\w-]+(\.[\w-]+)+(\/|$)/.test(s)) s = "https://" + s;
    else return fail("That doesn't look like a web address. Links should start with https://");
  }
  let u;
  try {
    u = new URL(s);
  } catch {
    return fail("That link is malformed and can't be opened.");
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return fail(`"${u.protocol}" links aren't supported. Use an https:// video link.`);
  if (window.location.protocol === "https:" && u.protocol === "http:") return fail("This is an insecure http:// link. Browsers block insecure media on secure pages — try the https:// version.");
  const host = u.hostname.replace(/^(www\.|m\.)/, "");
  const match = (map) => Object.keys(map).find((d) => host === d || host.endsWith("." + d));

  const blocked = match(BLOCKED);
  if (blocked) return fail(`${BLOCKED[blocked]} content is DRM-protected and requires sign-in. It cannot be embedded here, and we will not bypass that protection.`);

  if (["youtube.com", "youtube-nocookie.com", "youtu.be", "music.youtube.com"].some((d) => host === d || host.endsWith("." + d))) {
    let id = null;
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (u.pathname === "/watch") id = u.searchParams.get("v");
    else {
      const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([\w-]{11})/);
      if (m) id = m[2];
    }
    if (!id || !/^[\w-]{11}$/.test(id)) return fail("This YouTube link doesn't point to a single video (playlists, channels and search pages aren't supported).");
    return { ok: true, kind: "youtube", embedId: id, start: ytTime(u.searchParams.get("t") || u.searchParams.get("start")), url: `https://www.youtube.com/watch?v=${id}` };
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const m = u.pathname.match(/\/(?:video\/)?(\d{6,})/);
    if (!m) return fail("This Vimeo link doesn't point to a single public video.");
    return { ok: true, kind: "vimeo", embedId: m[1], url: `https://vimeo.com/${m[1]}` };
  }
  const unsupported = match(UNSUPPORTED);
  if (unsupported) return fail(`${UNSUPPORTED[unsupported]} links aren't supported — that platform doesn't offer an embed we can place on the cinema screen.`);

  if (/\.m3u8$/i.test(u.pathname)) {
    const v = document.createElement("video");
    if (!v.canPlayType("application/vnd.apple.mpegurl")) return fail("HLS (.m3u8) streams aren't natively playable in this browser. Use a direct MP4 or WebM link.");
    return { ok: true, kind: "direct", url: u.href, name: fileName(u) };
  }
  if (/\.(mkv|avi|wmv|flv)$/i.test(u.pathname)) return fail("Browsers can't play MKV, AVI, WMV or FLV files. Use MP4 (H.264) or WebM.");
  if (DIRECT.test(u.pathname)) return { ok: true, kind: "direct", url: u.href, name: fileName(u) };
  // Unknown URL: we only accept it if the browser can actually load it as media (probed on load).
  return { ok: true, kind: "direct", probe: true, url: u.href, name: fileName(u) || host };
}

function fileName(u) {
  const last = decodeURIComponent(u.pathname.split("/").pop() || "");
  return last || u.hostname;
}

export function mediaErrorMessage(err, source) {
  const code = err?.code;
  if (source?.kind === "file") {
    if (code === 3 || code === 4) return "Your browser can't decode this file. It may use an unsupported codec (e.g. HEVC, AC-3 or MKV). Try an MP4 (H.264/AAC) or WebM file.";
    return "The file couldn't be read. It may be damaged or still being written.";
  }
  if (source?.probe) return "This link is a web page or a stream the browser can't play — not a direct video file. Paste a link ending in .mp4 or .webm, or use a YouTube/Vimeo link.";
  if (code === 2) return "A network error interrupted the download. Check the link and your connection.";
  if (code === 3) return "The video downloaded but its codec can't be decoded by this browser.";
  return "The server didn't return a playable video, or it blocks cross-origin playback (CORS). Try another link, or download the file and use Play Local Video.";
}

export function formatBytes(b) {
  if (!b) return "";
  const u = ["B", "KB", "MB", "GB"];
  let i = 0;
  while (b >= 1024 && i < 3) { b /= 1024; i++; }
  return `${b.toFixed(i ? 1 : 0)} ${u[i]}`;
}

export function formatTime(t) {
  if (!isFinite(t) || t < 0) t = 0;
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = Math.floor(t % 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}
