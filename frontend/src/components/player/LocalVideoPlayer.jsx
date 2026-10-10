import { useCallback, useEffect, useRef, useState } from "react";
import { loadFile } from "@/lib/media";
import { setCinema } from "@/store/cinema-store";

// Hidden file input + imperative open(). Files never leave the device: they are played through an object URL.
export function useLocalVideoPicker(onPicked) {
  const input = useRef(null);
  useEffect(() => {
    const el = document.createElement("input");
    el.type = "file";
    el.accept = "video/*,.mp4,.webm,.m4v,.mov,.ogv";
    el.style.display = "none";
    el.setAttribute("data-testid", "local-video-file-input");
    document.body.appendChild(el);
    input.current = el;
    return () => el.remove();
  }, []);
  useEffect(() => {
    const el = input.current;
    const handler = () => {
      const f = el.files?.[0];
      if (f) onPicked ? onPicked(f) : loadFile(f);
      el.value = "";
    };
    el.addEventListener("change", handler);
    return () => el.removeEventListener("change", handler);
  }, [onPicked]);
  return useCallback(() => input.current?.click(), []);
}

export function useVideoDrop(onFile) {
  const [over, setOver] = useState(false);
  const props = {
    onDragOver: (e) => {
      if ([...e.dataTransfer.types].includes("Files")) {
        e.preventDefault();
        setOver(true);
      }
    },
    onDragLeave: (e) => {
      if (e.currentTarget === e.target) setOver(false);
    },
    onDrop: (e) => {
      e.preventDefault();
      setOver(false);
      const f = e.dataTransfer.files?.[0];
      if (!f) return;
      if (f.type && !f.type.startsWith("video/")) return setCinema({ sourceError: `"${f.name}" isn't a video file.` });
      onFile ? onFile(f) : loadFile(f);
    },
  };
  return [over, props];
}

export function DropOverlay({ show }) {
  if (!show) return null;
  return (
    <div data-testid="drop-overlay" className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="rounded-2xl border border-dashed border-red-500/60 px-12 py-10 text-center">
        <p className="font-heading text-3xl uppercase tracking-wide text-gray-100">Drop to project</p>
        <p className="mt-2 text-sm text-gray-400">Played locally — nothing is uploaded</p>
      </div>
    </div>
  );
}
