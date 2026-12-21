// src/lib/connect/billingFresh.ts
// #261 F4: a message is accepted only while the session's per-minute billing
// is alive. Mirrors public.connect_session_billing_fresh() (connect_v44),
// which guards the direct-insert path; this guards the API path (translated
// messages, inserted with the service role, which bypasses that policy).
import type { getSupabaseAdmin } from "@/lib/supabaseServer";

type SupabaseAdmin = ReturnType<typeof getSupabaseAdmin>;

export const BILLING_FRESH_MS = 150_000;

export const BILLING_PAUSED_MESSAGE =
  "Reconnecting to the session… please try again in a moment.";

/** Pure rule — exported for tests. */
export function isBillingFresh(args: {
  nowMs: number;
  lastTickAt: string | null;
  clientFirstMessageAt: string | null;
}): boolean {
  const { nowMs, lastTickAt, clientFirstMessageAt } = args;
  if (lastTickAt) return nowMs - Date.parse(lastTickAt) <= BILLING_FRESH_MS;
  if (!clientFirstMessageAt) return true; // no tick yet, the client hasn't written yet
  return nowMs - Date.parse(clientFirstMessageAt) <= BILLING_FRESH_MS;
}

export async function sessionBillingFresh(
  supabase: SupabaseAdmin,
  session: { id: string; user_id: string; last_tick_at: string | null },
): Promise<boolean> {
  if (session.last_tick_at) {
    return isBillingFresh({ nowMs: Date.now(), lastTickAt: session.last_tick_at, clientFirstMessageAt: null });
  }
  const { data } = await supabase
    .from("connect_messages")
    .select("created_at")
    .eq("session_id", session.id)
    .eq("sender_id", session.user_id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  return isBillingFresh({ nowMs: Date.now(), lastTickAt: null, clientFirstMessageAt: data?.created_at ?? null });
}

/**
 * #281 calls: a join token is handed out only while billing is alive —
 * a tick in the last 150 s, or no tick yet and the session started under
 * 150 s ago (the first tick comes 60 s after the user's call screen opens).
 */
export function isCallBillingFresh(args: { nowMs: number; lastTickAt: string | null; startedAt: string | null }): boolean {
  const { nowMs, lastTickAt, startedAt } = args;
  if (lastTickAt) return nowMs - Date.parse(lastTickAt) <= BILLING_FRESH_MS;
  if (!startedAt) return false;
  return nowMs - Date.parse(startedAt) <= BILLING_FRESH_MS;
}
