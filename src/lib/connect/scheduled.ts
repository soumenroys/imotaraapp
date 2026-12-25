// #331 (owner OK 25 Dec 2026): scheduled meetings.
//
//   pending + confirmed_at NULL  = request, waiting for the companion's answer
//   pending + confirmed_at SET   = confirmed booking, not started yet
//   active                       = started at the meeting time (billing runs)
//
// No new status value on purpose: apps already in the stores (1.8.0, 1.8.1)
// only know pending/active/completed/declined/cancelled.

import type { SupabaseClient } from "@supabase/supabase-js";

/** The companion can start a confirmed booking this many minutes early. */
export const START_EARLY_MIN = 10;
/** Length used when the booking has none (same default as the overlap check). */
export const DEFAULT_DURATION_MIN = 60;

export type ScheduledRow = {
  type?: string | null;
  status?: string | null;
  scheduled_at?: string | null;
  scheduled_duration_min?: number | null;
  confirmed_at?: string | null;
};

export function durationMin(row: ScheduledRow): number {
  const d = row.scheduled_duration_min;
  return Number.isInteger(d) && (d as number) >= 5 ? (d as number) : DEFAULT_DURATION_MIN;
}

/** When the Start button opens and closes. null when the row has no time. */
export function startWindow(row: ScheduledRow): { opensAt: number; closesAt: number } | null {
  if (!row.scheduled_at) return null;
  const at = Date.parse(row.scheduled_at);
  if (Number.isNaN(at)) return null;
  return { opensAt: at - START_EARLY_MIN * 60_000, closesAt: at + durationMin(row) * 60_000 };
}

export type StartState = "too_early" | "open" | "missed";

export function startState(row: ScheduledRow, now = Date.now()): StartState {
  const w = startWindow(row);
  if (!w) return "open";
  if (now < w.opensAt) return "too_early";
  // A request nobody confirmed lapses at its booked time (not at the end).
  if (!row.confirmed_at && row.scheduled_at && now > Date.parse(row.scheduled_at)) return "missed";
  if (now > w.closesAt) return "missed";
  return "open";
}

/**
 * 🔴 Review 25 Dec: only the USER's screen sends billing ticks. A companion may
 * press Start up to START_EARLY_MIN early while the user is not in the app yet,
 * so a started booking with no tick is NOT abandoned until the user has had
 * JOIN_GRACE_MIN after the later of (Start, booked time) to arrive.
 */
export const JOIN_GRACE_MIN = 20;

/** The time after which a started session with NO tick yet counts as abandoned. */
export function noTickDeadline(
  row: { type?: string | null; started_at?: string | null; scheduled_at?: string | null },
  instantGraceMin: number,
): number | null {
  if (!row.started_at) return null;
  const started = Date.parse(row.started_at);
  if (row.type !== "scheduled") return started + instantGraceMin * 60_000;
  const at = row.scheduled_at ? Date.parse(row.scheduled_at) : NaN;
  const from = Number.isNaN(at) ? started : Math.max(started, at);
  return from + JOIN_GRACE_MIN * 60_000;
}

export function isScheduledRequest(row: ScheduledRow): boolean {
  return row.type === "scheduled" && row.status === "pending" && !row.confirmed_at;
}

export function isConfirmedBooking(row: ScheduledRow): boolean {
  return row.type === "scheduled" && row.status === "pending" && !!row.confirmed_at;
}

/** "Sat 26 Dec, 6:00 pm" in the given time zone (falls back to India time). */
export function formatWhen(iso: string, timeZone?: string | null): string {
  const tz = timeZone && /^[A-Za-z0-9/_+\-]{1,64}$/.test(timeZone) ? timeZone : "Asia/Kolkata";
  const opts: Intl.DateTimeFormatOptions = {
    weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: tz, timeZoneName: "short",
  };
  try {
    return new Intl.DateTimeFormat("en-IN", opts).format(new Date(iso));
  } catch {
    return new Intl.DateTimeFormat("en-IN", { ...opts, timeZone: "Asia/Kolkata" }).format(new Date(iso));
  }
}

export type ExpiredBooking = {
  id: string; user_id: string; consultant_id: string; confirmed: boolean;
};

/**
 * Cancels scheduled bookings whose time has gone:
 *  - a request nobody confirmed, once its time has passed;
 *  - a confirmed booking nobody started, once its start window has closed.
 * Each cancel is guarded on status = pending, so a Start in the same instant
 * wins cleanly. Nothing is charged: a pending session never ran.
 * Pass consultantId to sweep one companion only.
 */
export async function expireScheduledBookings(
  supabase: SupabaseClient,
  opts: { consultantId?: string; userId?: string } = {},
): Promise<ExpiredBooking[]> {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  // A confirmed booking can last up to 8 hours, so look that far back.
  let q = supabase
    .from("connect_sessions")
    .select("id, user_id, consultant_id, type, status, scheduled_at, scheduled_duration_min, confirmed_at")
    .eq("status", "pending")
    .eq("type", "scheduled")
    .lt("scheduled_at", nowIso)
    .limit(500);
  if (opts.consultantId) q = q.eq("consultant_id", opts.consultantId);
  if (opts.userId) q = q.eq("user_id", opts.userId);
  const { data, error } = await q;
  if (error) {
    console.error("[scheduled] expiry query failed:", error.message);
    return [];
  }
  const out: ExpiredBooking[] = [];
  for (const row of (data ?? []) as Array<ScheduledRow & { id: string; user_id: string; consultant_id: string }>) {
    const confirmed = !!row.confirmed_at;
    if (confirmed && startState(row, nowMs) !== "missed") continue;
    const { data: won } = await supabase
      .from("connect_sessions")
      .update({ status: "cancelled", ended_at: nowIso })
      .eq("id", row.id)
      .eq("status", "pending")
      .select("id");
    if (!won || won.length === 0) continue;
    out.push({ id: row.id, user_id: row.user_id, consultant_id: row.consultant_id, confirmed });
  }
  return out;
}

async function push(to: string | undefined | null, title: string, body: string, data: Record<string, string>) {
  if (!to) return;
  try {
    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ to, sound: "default", title, body, data }),
    });
  } catch { /* best effort */ }
}

/** Tell both people a booking lapsed. Best effort; never throws. */
export async function notifyExpiredBookings(supabase: SupabaseClient, list: ExpiredBooking[]): Promise<void> {
  for (const b of list) {
    try {
      const { data: u } = await supabase.auth.admin.getUserById(b.user_id);
      const userToken = u?.user?.user_metadata?.expo_connect_push_token as string | undefined;
      await push(
        userToken,
        b.confirmed ? "Session missed" : "Booking request expired",
        b.confirmed
          ? "Your booked session was not started in time. Nothing was charged. You can book again."
          : "Your companion did not confirm your booking in time. Nothing was charged. Please book again.",
        { session_id: b.id, type: "session_expired" },
      );
      const { data: c } = await supabase
        .from("connect_consultants").select("expo_push_token").eq("id", b.consultant_id).maybeSingle();
      await push(
        (c as { expo_push_token?: string | null } | null)?.expo_push_token,
        b.confirmed ? "Booked session missed" : "Booking request expired",
        b.confirmed
          ? "A booked session was not started in time and has been cancelled."
          : "A booking request you had not confirmed has been cancelled because its time passed.",
        { session_id: b.id, type: "session_expired_consultant" },
      );
    } catch { /* best effort */ }
  }
}
