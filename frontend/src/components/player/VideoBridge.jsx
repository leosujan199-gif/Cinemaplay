import { useEffect } from "react";
import { getVideo } from "@/lib/video-element";
import { useCinema, setCinema, selectedSeatFor } from "@/store/cinema-store";
import { mediaErrorMessage } from "@/lib/video-source";
import { saveProgress } from "@/lib/history";
import { triggerEffect } from "@/lib/effects";
import { engine } from "@/components/audio/AudioEngine";
import { media } from "@/lib/media";
import { THEATRES } from "@/lib/theatre-config";

const pb = (p) => setCinema((s) => ({ playback: { ...s.playback, ...p } }));

function persist() {
  const s = useCinema.getState();
  saveProgress(s.source, s.playback.currentTime, s.playback.duration, s.theatreId, selectedSeatFor(s).id);
}

// Mounted once: mirrors media element state into the store, runs cue scheduling, history and audio settings.
export function VideoBridge() {
  useEffect(() => {
    const v = getVideo();
    let lastT = 0;
    let lastSave = 0;
    let probeTimer = null;
    const on = {
      loadedmetadata: () => {
        clearTimeout(probeTimer);
        const seek = useCinema.getState().pendingSeek;
        if (seek && seek < v.duration - 2) v.currentTime = seek;
        setCinema({ pendingSeek: 0 });
        pb({ status: "ready", duration: v.duration, videoWidth: v.videoWidth, videoHeight: v.videoHeight });
        if (!v.videoWidth) setCinema({ sourceError: "This file's video track can't be decoded by this browser (or it has none) — only audio may play. Try an MP4 (H.264) or WebM file." });
      },
      canplay: () => {
        if (!useCinema.getState().autoplayPending) return;
        setCinema({ autoplayPending: false });
        media.play();
      },
      play: () => pb({ status: "playing" }),
      playing: () => pb({ status: "playing" }),
      pause: () => { pb({ status: "paused" }); persist(); },
      waiting: () => pb({ status: "buffering" }),
      ended: () => { pb({ status: "paused" }); persist(); },
      timeupdate: () => {
        const t = v.currentTime;
        const s = useCinema.getState();
        if (s.theatreId === "4dx" && s.effects.enabled && t > lastT && t - lastT < 1.5) {
          s.cues.forEach((c) => c.t > lastT && c.t <= t && triggerEffect(c.type));
        }
        lastT = t;
        let buffered = 0;
        if (v.buffered.length) buffered = v.buffered.end(v.buffered.length - 1);
        pb({ currentTime: t, buffered });
        if (Date.now() - lastSave > 5000) { lastSave = Date.now(); persist(); }
      },
      error: () => {
        clearTimeout(probeTimer);
        const s = useCinema.getState();
        if (!s.source || (s.source.kind !== "file" && s.source.kind !== "direct")) return;
        setCinema({ sourceError: mediaErrorMessage(v.error, s.source) });
        pb({ status: "error" });
      },
      loadstart: () => {
        const s = useCinema.getState().source;
        clearTimeout(probeTimer);
        if (s?.probe) probeTimer = setTimeout(() => {
          if (!v.duration) {
            v.removeAttribute("src");
            v.load();
            setCinema({ sourceError: mediaErrorMessage(null, s) });
            pb({ status: "error" });
          }
        }, 12000);
      },
    };
    Object.entries(on).forEach(([k, f]) => v.addEventListener(k, f));
    window.addEventListener("beforeunload", persist);
    const gesture = () => engine.resume();
    window.addEventListener("pointerdown", gesture, true);
    window.addEventListener("keydown", gesture, true);
    return () => {
      window.removeEventListener("pointerdown", gesture, true);
      window.removeEventListener("keydown", gesture, true);
      Object.entries(on).forEach(([k, f]) => v.removeEventListener(k, f));
      window.removeEventListener("beforeunload", persist);
    };
  }, []);

  useEffect(() => {
    const apply = (s) => {
      const playing = s.playback.status === "playing" || s.playback.status === "buffering";
      engine.apply(s.audio, THEATRES[s.theatreId], playing);
      if (s.source?.kind === "youtube") media.setEmbedVolume(s.audio.muted ? 0 : s.audio.master * s.audio.movie);
    };
    apply(useCinema.getState());
    return useCinema.subscribe((s, prev) => {
      if (s.audio !== prev.audio || s.theatreId !== prev.theatreId || s.playback.status !== prev.playback.status) apply(s);
    });
  }, []);
  return null;
}
