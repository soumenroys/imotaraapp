// src/lib/connect/companionPresence.ts
// #332 P7: a minute is billed only while the COMPANION is there too.
//
// Before, only the user's screen ticked, so a companion who pressed Accept /
// Start and walked away kept the user's meter running. Now the companion's
// screen says "still here" (POST /api/connect/sessions/[id]/presence about every
// 30 s: the web session page, the in-app call page, and app builds from the
// 1.8.1 update on). ONLY that route writes companion_seen_at (connect_v56).
//
// A session whose companion never pinged (an older app build that has no ping)
// stays "unknown" and is billed exactly as before — so an old build in the
// stores can never have its sessions paused or ended by this rule.
//
//   seen within COMPANION_AWAY_MS  → "present": the tick bills the minute
//   longer than that               → "away":    the tick bills nothing
//   longer than COMPANION_GONE_MS  → "gone":    the session ends (what was
//                                     already used stays billed, nothing more)
//
// No v56 column yet (SQL not run) ⇒ "unknown" ⇒ billed exactly as before.
import type { getSupabaseAdmin } from "@/lib/supabaseServer";

type SupabaseAdmin = ReturnType<typeof getSupabaseAdmin>;

export const COMPANION_AWAY_MS = 3 * 60_000;
export const COMPANION_GONE_MS = 10 * 60_000;
/** How often the companion's screen sends "still here". */
export const COMPANION_PING_MS = 30_000;

export type CompanionState = "present" | "away" | "gone" | "unknown";

/** Pure rule — exported for tests.
 *  `seenAt` null ⇒ "unknown" (never pinged ⇒ old build ⇒ billed as before).
 *  Measured from the LATER of seenAt and startedAt, so a ping from days ago
 *  (a booking opened early) never ends a session that has just started. */
export function companionStateAt(args: {
  nowMs: number;
  seenAt: string | null;
  startedAt: string | null;
}): CompanionState {
  if (!args.seenAt) return "unknown";
  const seen = Date.parse(args.seenAt);
  if (Number.isNaN(seen)) return "unknown";
  const started = args.startedAt ? Date.parse(args.startedAt) : NaN;
  const t = Number.isNaN(started) ? seen : Math.max(seen, started);
  const since = args.nowMs - t;
  if (since <= COMPANION_AWAY_MS) return "present";
  if (since <= COMPANION_GONE_MS) return "away";
  return "gone";
}

/** Reads the session's companion_seen_at. "unknown" when the column is missing. */
export async function companionState(
  supabase: SupabaseAdmin,
  sessionId: string,
  startedAt: string | null,
  nowMs = Date.now(),
): Promise<CompanionState> {
  const { data, error } = await supabase
    .from("connect_sessions")
    .select("companion_seen_at")
    .eq("id", sessionId)
    .maybeSingle();
  if (error || !data) return "unknown";
  return companionStateAt({ nowMs, seenAt: (data as { companion_seen_at: string | null }).companion_seen_at, startedAt });
}

/** The companion is here now. Never throws; a missing column is ignored. */
export async function markCompanionSeen(supabase: SupabaseAdmin, sessionId: string): Promise<void> {
  try {
    await supabase
      .from("connect_sessions")
      .update({ companion_seen_at: new Date().toISOString() })
      .eq("id", sessionId)
      .in("status", ["pending", "active"]);
  } catch { /* best effort */ }
}

export const COMPANION_AWAY_MESSAGE =
  "Your companion seems to be away. You are not being charged until they are back.";

/** Shown to the user when the session ended because the companion left. */
export const COMPANION_LEFT_MESSAGE =
  "Your companion left, so the session ended. Minutes you did not use stay in your balance.";
