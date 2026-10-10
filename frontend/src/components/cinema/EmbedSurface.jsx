import { useEffect, useRef } from "react";
import { Html } from "@react-three/drei";
import { registerEmbed } from "@/lib/media";
import { useCinema, setCinema } from "@/store/cinema-store";

const PX = 1280;
let ytPromise = null;
function loadYT() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!ytPromise) {
    ytPromise = new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.onerror = () => rej(new Error("load"));
      window.onYouTubeIframeAPIReady = () => res(window.YT);
      document.head.appendChild(s);
    });
  }
  return ytPromise;
}

const YT_ERRORS = {
  2: "This YouTube link has an invalid video ID.",
  5: "This video can't be played in an embedded HTML5 player.",
  100: "This YouTube video was removed or is private.",
  101: "The video owner doesn't allow it to be embedded on other websites.",
  150: "The video owner doesn't allow it to be embedded on other websites.",
  153: "YouTube refused the embed request for this video.",
};

function YouTubePlayer({ source }) {
  const host = useRef();
  useEffect(() => {
    let player;
    let poll;
    let alive = true;
    const statusMap = { 1: "playing", 2: "paused", 3: "buffering", 0: "ended", 5: "ready" };
    loadYT().then((YT) => {
      if (!alive) return;
      const el = document.createElement("div");
      host.current.appendChild(el);
      player = new YT.Player(el, {
        width: "100%", height: "100%", videoId: source.embedId,
        playerVars: { controls: 0, rel: 0, playsinline: 1, modestbranding: 1, start: Math.floor(useCinema.getState().pendingSeek || 0), origin: window.location.origin },
        events: {
          onReady: () => {
            const a = useCinema.getState().audio;
            player.setVolume(a.muted ? 0 : Math.round(a.master * a.movie * 100));
            registerEmbed({
              play: () => player.playVideo(), pause: () => player.pauseVideo(),
              seek: (t) => player.seekTo(t, true), setVolume: (v) => player.setVolume(Math.round(v * 100)),
            });
            setCinema((s) => ({ playback: { ...s.playback, status: "ready", duration: player.getDuration() || 0, videoWidth: 16, videoHeight: 9 } }));
            poll = setInterval(() => {
              const t = player.getCurrentTime?.() || 0;
              const d = player.getDuration?.() || 0;
              setCinema((s) => ({ playback: { ...s.playback, currentTime: t, duration: d } }));
            }, 500);
          },
          onStateChange: (e) => statusMap[e.data] && setCinema((s) => ({ playback: { ...s.playback, status: statusMap[e.data] === "ended" ? "paused" : statusMap[e.data] } })),
          onError: (e) => setCinema((s) => ({ sourceError: YT_ERRORS[e.data] || "YouTube couldn't play this video.", playback: { ...s.playback, status: "error" } })),
        },
      });
    }).catch(() => setCinema({ sourceError: "The YouTube player couldn't load. It may be blocked by your network or an extension." }));
    return () => {
      alive = false;
      clearInterval(poll);
      registerEmbed(null);
      try { player?.destroy(); } catch { /* player not ready */ }
    };
  }, [source.embedId]);
  return <div ref={host} className="w-full h-full [&>iframe]:w-full [&>iframe]:h-full" data-testid="youtube-embed-host" />;
}

function VimeoPlayer({ source }) {
  useEffect(() => {
    setCinema((s) => ({ playback: { ...s.playback, status: "ready", videoWidth: 16, videoHeight: 9 } }));
  }, [source.embedId]);
  return (
    <iframe
      title="Vimeo player"
      data-testid="vimeo-embed-iframe"
      src={`https://player.vimeo.com/video/${source.embedId}?title=0&byline=0&portrait=0&dnt=1`}
      className="w-full h-full border-0"
      allow="autoplay; fullscreen; picture-in-picture"
    />
  );
}

// Official platform players can't be sampled into WebGL; they're CSS3D-transformed onto the screen plane instead.
export function EmbedSurface({ source, width, height, zOffset }) {
  const pxH = Math.round(PX * (height / width));
  return (
    <Html transform position={[0, 0, zOffset]} distanceFactor={(width * 400) / PX} zIndexRange={[5, 0]} pointerEvents="auto">
      <div style={{ width: PX, height: pxH, background: "#000" }} data-testid="embed-surface">
        {source.kind === "youtube" ? <YouTubePlayer source={source} /> : <VimeoPlayer source={source} />}
      </div>
    </Html>
  );
}
