import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Ticket, Film, Calendar, Armchair, Trash2, Clock, Sparkles } from "lucide-react";
import { fetchTicketStubs, deleteTicketStub } from "@/lib/ticket-vault";

export function TicketVaultModal({ open, onOpenChange }) {
  const [stubs, setStubs] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadStubs = async () => {
    setLoading(true);
    try {
      const data = await fetchTicketStubs();
      setStubs(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) loadStubs();
  }, [open]);

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    await deleteTicketStub(id);
    setStubs((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl border-white/10 bg-black/95 text-gray-100 max-h-[85vh] flex flex-col p-6 overflow-hidden backdrop-blur-2xl">
        <DialogHeader className="border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <Ticket className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="font-heading text-lg tracking-wider uppercase text-amber-200">
                Ticket Stub Vault
              </DialogTitle>
              <DialogDescription className="text-xs text-gray-400">
                Your minted vintage cinema collectibles from completed film screenings
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
          {loading ? (
            <div className="py-12 text-center text-sm text-gray-400">Opening Vault...</div>
          ) : stubs.length === 0 ? (
            <div className="py-16 text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-white/5 border border-white/10 text-gray-500">
                <Ticket className="h-7 w-7" />
              </div>
              <p className="font-medium text-gray-200">No ticket stubs collected yet</p>
              <p className="mt-1 text-xs text-gray-400 max-w-sm mx-auto">
                Watch 80% or more of any movie or video in CinemaPlay to automatically mint an authentic collectible vintage ticket stub!
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-1">
              {stubs.map((stub) => {
                const mins = Math.floor((stub.runtime_seconds || 0) / 60);
                const hrs = Math.floor(mins / 60);
                const remMins = mins % 60;
                const timeStr = hrs > 0 ? `${hrs}h ${remMins}m` : `${mins}m`;

                return (
                  <div
                    key={stub.id}
                    className="group relative flex flex-col sm:flex-row overflow-hidden rounded-xl border border-amber-500/30 bg-gradient-to-r from-amber-950/20 via-black to-zinc-950/40 p-0 shadow-lg transition-all hover:border-amber-400/60"
                  >
                    {/* Left Stub Brand Foil Edge */}
                    <div className="flex sm:w-28 items-center justify-center border-b sm:border-b-0 sm:border-r border-dashed border-amber-500/30 bg-amber-500/10 p-4 text-center">
                      <div>
                        <span className="font-mono text-[9px] uppercase tracking-widest text-amber-400/80 font-bold block">
                          CINEMAPLAY
                        </span>
                        <span className="mt-1 font-heading text-sm uppercase text-amber-200 block">
                          ADMIT ONE
                        </span>
                        <span className="mt-1 font-mono text-[9px] text-gray-400 block">
                          ★ VIP PASS ★
                        </span>
                      </div>
                    </div>

                    {/* Main Ticket Body */}
                    <div className="flex-1 p-4 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-heading text-base font-semibold text-gray-100 group-hover:text-amber-200 transition-colors">
                            {stub.movie_title}
                          </h4>
                          <button
                            onClick={(e) => handleDelete(stub.id, e)}
                            className="text-gray-500 hover:text-red-400 p-1 transition-colors"
                            aria-label="Remove ticket stub"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-gray-400 font-mono">
                          <span className="inline-flex items-center gap-1.5 text-gray-300">
                            <Calendar className="h-3.5 w-3.5 text-amber-400/70" />
                            {stub.watch_date}
                          </span>
                          {stub.runtime_seconds > 0 && (
                            <span className="inline-flex items-center gap-1.5 text-gray-300">
                              <Clock className="h-3.5 w-3.5 text-amber-400/70" />
                              {timeStr}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1.5 text-amber-300 font-medium">
                            <Armchair className="h-3.5 w-3.5 text-amber-400" />
                            Row {stub.seat_row} · Seat {stub.seat_number}
                          </span>
                        </div>
                      </div>

                      {/* Bottom Ticket Footer: Barcode & Theatre */}
                      <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between">
                        <span className="text-[11px] text-gray-400 font-mono uppercase">
                          {stub.theatre_name || "Auditorium"}
                        </span>
                        <span className="font-mono text-[9px] tracking-[0.2em] text-gray-500 select-all">
                          |||| ||| | ||||| | |||
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
