import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { setCinema } from "@/store/cinema-store";

export function GlassPanel({ open, title, id, children, wide }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          data-testid={id}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 24 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className={`glass-strong absolute right-2 top-2 bottom-28 z-50 flex flex-col overflow-hidden rounded-2xl sm:right-4 sm:top-4 sm:bottom-32 ${wide ? "w-[min(96vw,560px)]" : "w-[min(94vw,380px)]"}`}
        >
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
            <h2 className="font-heading text-lg uppercase tracking-[0.12em] text-gray-100">{title}</h2>
            <button data-testid={`${id}-close`} aria-label="Close panel" onClick={() => setCinema({ panel: null })} className="ctrl-btn"><X className="h-4 w-4" /></button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4 thin-scroll">{children}</div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export function Row({ label, hint, children }) {
  return (
    <div className="py-2.5">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm text-gray-200">{label}</span>
        {children}
      </div>
      {hint && <p className="mt-1 text-[11px] leading-relaxed text-gray-500">{hint}</p>}
    </div>
  );
}

export function Range({ id, value, min, max, step, onChange, label }) {
  return <input data-testid={id} aria-label={label} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className="vol-input w-36" />;
}

export function Toggle({ id, checked, onChange, disabled }) {
  return (
    <button data-testid={id} role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)} className={`relative h-5 w-9 rounded-full transition-colors ${checked ? "bg-red-600" : "bg-white/15"} disabled:opacity-40`}>
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${checked ? "translate-x-4" : "translate-x-0.5"}`} />
    </button>
  );
}

export function Segmented({ id, value, options, onChange }) {
  return (
    <div className="inline-flex rounded-lg border border-white/10 bg-black/40 p-0.5">
      {options.map((o) => (
        <button key={o.value} data-testid={`${id}-${o.value}`} disabled={o.disabled} title={o.title} onClick={() => onChange(o.value)}
          className={`rounded-md px-2.5 py-1 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${value === o.value ? "bg-red-700/80 text-white" : "text-gray-400 hover:text-gray-100"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
