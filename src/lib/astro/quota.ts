// #334 round 3 (owner 26 Dec 2026): Your stars questions count INSIDE Imotara's free 20 messages a day
// (chat and Your stars share them); past 20, recharge credits are used one by one, else "recharge".
// Same tier rule as chat (resolveUserTier: paid, org seat or launch-offer grant ⇒ no daily cap).
// The daily reading is free and not counted.
import "server-only";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { resolveUserTier } from "@/lib/imotara/org";

export const FREE_DAILY_MESSAGES = 20;
/** Event types that spend the shared free 20 (chat replies + Your stars answers). */
export const SHARED_QUOTA_EVENTS = ["chat_reply", "astro_ask"] as const;
/** A paid / unlimited account still has a quiet daily ceiling on stars questions (cost safety, never shown). */
export const PAID_STARS_CEILING = 100;

export interface StarsQuota {
  /** true ⇒ free tier: `used` of 20 is shown on the page. */
  capped: boolean;
  used: number;
  limit: number;
  credits: number;
  /** false ⇒ show "recharge" instead of answering. */
  allowed: boolean;
  /** true ⇒ this answer spends one recharge credit. */
  spendsCredit: boolean;
}

function todayStartIso(): string {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d.toISOString();
}

export async function starsQuota(userId: string): Promise<StarsQuota> {
  const db = getSupabaseAdmin();
  const since = todayStartIso();
  const sharedP = Promise.resolve(
    db.from("usage_events").select("id", { count: "exact", head: true })
      .eq("user_id", userId).in("event_type", [...SHARED_QUOTA_EVENTS]).gte("created_at", since),
  ).catch(() => null);
  try {
    const tier = await resolveUserTier(userId);
    if (!tier.ok) throw new Error("tier");
    const free = tier.data.effectiveTier === "free";
    const grant = tier.data.expiresAt ? new Date(tier.data.expiresAt) > new Date() : false;
    if (!free || grant) {
      const { count } = await db.from("usage_events").select("id", { count: "exact", head: true })
        .eq("user_id", userId).eq("event_type", "astro_ask").gte("created_at", since);
      const used = count ?? 0;
      return { capped: false, used, limit: PAID_STARS_CEILING, credits: 0, allowed: used < PAID_STARS_CEILING, spendsCredit: false };
    }
    const shared = await sharedP;
    const used = shared?.count ?? 0;
    const credits = Number(tier.data.tokenBalance ?? 0) || 0;
    if (used < FREE_DAILY_MESSAGES) return { capped: true, used, limit: FREE_DAILY_MESSAGES, credits, allowed: true, spendsCredit: false };
    return { capped: true, used, limit: FREE_DAILY_MESSAGES, credits, allowed: credits > 0, spendsCredit: credits > 0 };
  } catch {
    // Fail open like chat: a database hiccup never blocks an answer.
    return { capped: false, used: 0, limit: FREE_DAILY_MESSAGES, credits: 0, allowed: true, spendsCredit: false };
  }
}

/** After a paid-for answer past the free 20: one credit (same update chat uses). */
export async function spendCredit(userId: string, credits: number): Promise<void> {
  if (credits <= 0) return;
  await getSupabaseAdmin().from("licenses").update({ token_balance: credits - 1 }).eq("user_id", userId).gt("token_balance", 0);
}
