import { Upload, Link2, Film, AlertTriangle, Loader2, X } from "lucide-react";
import { useCinema, setCinema } from "@/store/cinema-store";
import { loadParsed, clearSource, SAMPLE } from "@/lib/media";

// Status overlays around the screen: empty state, buffering, errors.
export function VideoSourcePicker({ openPicker }) {
  const source = useCinema((s) => s.source);
  const status = useCinema((s) => s.playback.status);
  const error = useCinema((s) => s.sourceError);
  return (
    <>
      {!source && !error && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-4">
          <div data-testid="empty-source-panel" className="pointer-events-auto w-full max-w-[420px] glass rounded-2xl p-6 text-center animate-fade-up">
            <p className="font-heading text-2xl uppercase tracking-wide text-gray-100">The screen is ready</p>
            <p className="mt-1 text-sm text-gray-400">Choose what to project. Local files never leave your device.</p>
            <div className="mt-5 grid gap-2">
              <button data-testid="cinema-play-local-btn" onClick={openPicker} className="btn-primary justify-center"><Upload className="h-4 w-4" /> Play local video</button>
              <button data-testid="cinema-open-link-btn" onClick={() => setCinema({ linkOpen: true })} className="btn-ghost justify-center"><Link2 className="h-4 w-4" /> Open video link</button>
              <button data-testid="cinema-sample-btn" onClick={() => loadParsed(SAMPLE)} className="btn-ghost justify-center"><Film className="h-4 w-4" /> Sample film (Sintel)</button>
            </div>
            <p className="mt-4 text-[11px] text-gray-500">Tip: drag & drop a video anywhere.</p>
          </div>
        </div>
      )}
      {(status === "loading" || status === "buffering") && !error && (
        <div data-testid="buffering-indicator" className="absolute left-1/2 top-6 z-30 -translate-x-1/2 glass flex items-center gap-2 rounded-full px-4 py-2 text-xs text-gray-200">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-red-500" /> {status === "loading" ? "Loading film…" : "Buffering…"}
        </div>
      )}
      {error && (
        <div data-testid="source-error-panel" className="pointer-events-auto absolute left-1/2 top-1/2 z-30 w-[min(92vw,460px)] -translate-x-1/2 -translate-y-1/2 glass-strong rounded-2xl p-6">
          <div className="flex gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-red-500" />
            <div>
              <p className="font-heading text-xl uppercase tracking-wide text-gray-100">Can't project this source</p>
              <p data-testid="source-error-message" className="mt-1 text-sm text-gray-300">{error}</p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <button data-testid="error-pick-file-btn" onClick={() => { setCinema({ sourceError: null }); openPicker(); }} className="btn-primary"><Upload className="h-4 w-4" /> Local file</button>
            <button data-testid="error-open-link-btn" onClick={() => setCinema({ sourceError: null, linkOpen: true })} className="btn-ghost"><Link2 className="h-4 w-4" /> Another link</button>
            <button data-testid="error-dismiss-btn" onClick={() => { const bad = useCinema.getState().playback.status === "error"; if (bad) clearSource(); else setCinema({ sourceError: null }); }} className="btn-ghost"><X className="h-4 w-4" /> Dismiss</button>
          </div>
        </div>
      )}
    </>
  );
}
