"use client";

// #331: a companion's confirmed bookings. Start opens START_EARLY_MIN minutes
// before the booked time; nothing is billed until Start.

import { useEffect, useState } from "react";
import { Calendar, Loader2 } from "lucide-react";
import { startState, formatWhen, START_EARLY_MIN } from "@/lib/connect/scheduled";

type Booking = {
  id: string;
  type: string;
  status: string;
  mode?: string | null;
  scheduled_at: string | null;
  scheduled_duration_min?: number | null;
  confirmed_at?: string | null;
  scheduled_note: string | null;
};

function localTz(): string | undefined {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return undefined; }
}

export default function UpcomingBookings({
  sessions, busy, loadingId, hasActive, onStart, onCancel,
}: {
  sessions: Booking[];
  busy: boolean;
  loadingId: string | null;
  hasActive: boolean;
  onStart: (id: string) => void;
  onCancel: (id: string) => void;
}) {
  // Re-check every 30 s so Start turns on by itself at the right time.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const tz = localTz();

  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-sky-300">
        Upcoming bookings ({sessions.length})
      </p>
      <div className="space-y-2">
        {sessions.map((s) => {
          const state = startState(s, now);
          const at = s.scheduled_at ?? "";
          const opens = at ? new Date(Date.parse(at) - START_EARLY_MIN * 60_000).toISOString() : "";
          const canStart = state === "open" && !hasActive;
          return (
            <div key={s.id} className="imotara-glass-card rounded-xl p-4">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="flex items-center gap-1 text-sm font-medium text-zinc-100">
                  <Calendar size={13} className="text-sky-300" />
                  {at ? formatWhen(at, tz) : "Booked session"}
                </span>
                <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-xs font-medium text-sky-300">Confirmed</span>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-zinc-300">
                  {s.mode === "video" ? "🎥 Video call" : s.mode === "audio" ? "📞 Audio call" : "💬 Chat"}
                </span>
              </div>
              {s.scheduled_note && (
                <p className="mb-3 rounded-lg bg-white/5 px-3 py-2 text-xs italic text-zinc-300">
                  &ldquo;{s.scheduled_note}&rdquo;
                </p>
              )}
              <div className="flex gap-2">
                <button
                  onClick={() => onStart(s.id)}
                  disabled={busy || !canStart}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600/80 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-50"
                >
                  {loadingId === s.id ? <Loader2 size={12} className="animate-spin" /> : null}
                  {state === "too_early" && opens ? `Start from ${formatWhen(opens, tz)}`
                    : hasActive ? "Finish your current session first"
                    : "Start session"}
                </button>
                <button
                  onClick={() => onCancel(s.id)}
                  disabled={busy}
                  className="flex flex-1 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                >
                  Cancel booking
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
