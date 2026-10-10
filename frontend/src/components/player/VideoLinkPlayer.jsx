import { useState } from "react";
import { Link2, AlertTriangle, Film } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useCinema, setCinema } from "@/store/cinema-store";
import { parseVideoUrl } from "@/lib/video-source";
import { loadParsed, SAMPLE } from "@/lib/media";

export function VideoLinkModal({ onLoaded }) {
  const open = useCinema((s) => s.linkOpen);
  const [value, setValue] = useState("");
  const [error, setError] = useState(null);
  const close = () => { setCinema({ linkOpen: false }); setError(null); };
  const submit = (e) => {
    e.preventDefault();
    const p = parseVideoUrl(value);
    if (!p.ok) return setError(p.error);
    loadParsed(p);
    close();
    setValue("");
    onLoaded?.();
  };
  return (
    <Dialog open={open} onOpenChange={(o) => (o ? setCinema({ linkOpen: true }) : close())}>
      <DialogContent data-testid="video-link-modal" className="glass-strong border-white/10 bg-[#0b0b0e]/90 text-gray-100 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl uppercase tracking-wide">Open video link</DialogTitle>
          <DialogDescription className="text-gray-400">Direct MP4 / WebM links play on the 3D screen as a live texture. YouTube and Vimeo use their official embedded players aligned to the screen.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="mt-2 space-y-4">
          <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-black/50 px-3 focus-within:border-red-600/60">
            <Link2 className="h-4 w-4 text-gray-500" />
            <input
              data-testid="video-link-input"
              autoFocus
              value={value}
              onChange={(e) => { setValue(e.target.value); setError(null); }}
              placeholder="https://example.com/film.mp4"
              className="h-11 w-full bg-transparent text-sm text-gray-100 outline-none placeholder:text-gray-600"
            />
          </div>
          {error && (
            <div data-testid="video-link-error" className="flex gap-2 rounded-lg border border-red-900/60 bg-red-950/40 p-3 text-sm text-red-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" data-testid="video-link-sample-btn" onClick={() => { loadParsed(SAMPLE); close(); onLoaded?.(); }} className="inline-flex items-center gap-2 text-xs text-gray-400 transition-colors hover:text-gray-100">
              <Film className="h-3.5 w-3.5" /> Use sample film (Sintel trailer)
            </button>
            <button type="submit" data-testid="video-link-submit-btn" className="btn-primary">Project on screen</button>
          </div>
          <p className="text-[11px] leading-relaxed text-gray-500">DRM-protected services (Netflix, Disney+, etc.) can't be embedded and we won't bypass protection. Servers must allow cross-origin playback for direct links.</p>
        </form>
      </DialogContent>
    </Dialog>
  );
}
