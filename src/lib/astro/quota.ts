// #334 round 3 (owner 26 Dec 2026): Your stars questions count INSIDE Imotara's free 20 messages a day
// (chat and Your stars share them). Owner 27 Dec 2026: a stars answer costs THREE (sharedQuota.ts) —
// it is answered free only while 3 free messages are left; otherwise it uses 3 recharge credits, else "recharge".
// Same tier rule as chat (resolveUserTier: paid, org seat or launch-offer grant ⇒ no daily cap).
// The daily reading is free and not counted.
import "server-only";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { resolveUserTier } from "@/lib/imotara/org";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";

import { FREE_DAILY_MESSAGES, STARS_ANSWER_COST, sharedUnitsToday } from "@/lib/astro/sharedQuota";
export { FREE_DAILY_MESSAGES, STARS_ANSWER_COST };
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
  /** true ⇒ this answer spends STARS_ANSWER_COST recharge credits. */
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
  // #361 step 19: with the tokens switch on, a stars question costs its own tokens (18) for EVERYONE
  // (owner 1 Jan) — charged by the ask route; the free messages and old credits are no longer used here.
  // Only the quiet cost-safety ceiling stays, now for everyone.
  if (tokensEnabled()) {
    try {
      const { count } = await db.from("usage_events").select("id", { count: "exact", head: true })
        .eq("user_id", userId).eq("event_type", "astro_ask").gte("created_at", since);
      const used = count ?? 0;
      return { capped: false, used, limit: PAID_STARS_CEILING, credits: 0, allowed: used < PAID_STARS_CEILING, spendsCredit: false };
    } catch {
      return { capped: false, used: 0, limit: PAID_STARS_CEILING, credits: 0, allowed: true, spendsCredit: false };
    }
  }
  const sharedP = sharedUnitsToday(db as any, userId, since).catch(() => null);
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
    const used = (await sharedP) ?? 0;
    const credits = Number(tier.data.tokenBalance ?? 0) || 0;
    // Answered free only while a whole answer's worth (3) of free messages is left; the 1–2 left over stay for chat.
    if (used + STARS_ANSWER_COST <= FREE_DAILY_MESSAGES) return { capped: true, used, limit: FREE_DAILY_MESSAGES, credits, allowed: true, spendsCredit: false };
    const canPay = credits >= STARS_ANSWER_COST;
    return { capped: true, used, limit: FREE_DAILY_MESSAGES, credits, allowed: canPay, spendsCredit: canPay };
  } catch {
    // Fail open like chat: a database hiccup never blocks an answer.
    return { capped: false, used: 0, limit: FREE_DAILY_MESSAGES, credits: 0, allowed: true, spendsCredit: false };
  }
}

/** After a paid-for stars answer past the free messages: STARS_ANSWER_COST (3) credits. */
export async function spendCredit(userId: string, credits: number): Promise<void> {
  if (credits < STARS_ANSWER_COST) return;
  await getSupabaseAdmin().from("licenses").update({ token_balance: credits - STARS_ANSWER_COST }).eq("user_id", userId).gte("token_balance", STARS_ANSWER_COST);
}
