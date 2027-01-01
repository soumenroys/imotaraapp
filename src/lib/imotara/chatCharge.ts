// src/lib/imotara/chatCharge.ts
//
// #361 Phase 3 step 18 (1 Jan 2027): chat replies past the free ones cost tokens — charged once per
// message, only AFTER the reply arrives (docs/sql/tokens_p3_chat_charge.sql).
//
// #361 step 22: for an organisation seat holder the charge uses personal free/gift/converted tokens, then
// the organisation pool, then their own bought tokens (docs/sql/tokens_p3_org_pool.sql — same functions).
//
// Used ONLY with the tokens switch on. Switch off ⇒ the Phase 1 claim (claimReply.ts) runs as before.
// Either helper answering null (function missing, network) ⇒ the caller falls back to the Phase 1
// claim — the same fail-open the reply path has always had.

import type { ClaimArgs } from "@/lib/imotara/claimReply";
import { readTokenPrices, DEFAULT_TOKEN_PRICES } from "@/lib/imotara/tokenPrices";
import type { SupabaseClient } from "@supabase/supabase-js";

export type TokenClaimOutcome = "already" | "uncapped" | "free" | "needs_tokens" | "limit";
export type ChargeOutcome = "spent" | "insufficient" | "already";

type RpcDb = {
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>;
};

const CLAIMS: ReadonlySet<string> = new Set(["already", "uncapped", "free", "needs_tokens", "limit"]);
const CHARGES: ReadonlySet<string> = new Set(["spent", "insufficient", "already"]);

/** Before the reply. null ⇒ could not ask (the caller uses the Phase 1 claim). */
export async function claimReplyTokens(db: RpcDb, a: ClaimArgs & { price: number }): Promise<TokenClaimOutcome | null> {
  if (!Number.isInteger(a.price) || a.price <= 0) return null;
  try {
    const { data, error } = await db.rpc("imotara_claim_reply_tokens", {
      p_user: a.userId,
      p_message_id: a.messageId,
      p_mode: a.mode,
      p_free_limit: a.freeLimit,
      p_since: a.sinceIso,
      p_price: a.price,
      p_platform: a.platform ?? null,
      p_emotion: a.emotion ?? null,
    });
    if (error) return null;
    return typeof data === "string" && CLAIMS.has(data) ? (data as TokenClaimOutcome) : null;
  } catch {
    return null;
  }
}

/** After the reply arrived. null ⇒ not charged (logged by the caller; the reply is never taken back). */
export async function chargeReply(
  db: RpcDb,
  a: { userId: string; messageId: string | null; mode: "reply" | "fallback"; price: number; platform?: string | null; emotion?: string | null },
): Promise<ChargeOutcome | null> {
  if (!Number.isInteger(a.price) || a.price <= 0) return null;
  try {
    const { data, error } = await db.rpc("imotara_charge_reply", {
      p_user: a.userId,
      p_message_id: a.messageId,
      p_mode: a.mode,
      p_price: a.price,
      p_platform: a.platform ?? null,
      p_emotion: a.emotion ?? null,
    });
    if (error) return null;
    return typeof data === "string" && CHARGES.has(data) ? (data as ChargeOutcome) : null;
  } catch {
    return null;
  }
}

// The chat price from the price list, read at most once a minute per server instance.
let memo: { at: number; value: number } | null = null;
export async function chatReplyPrice(db: SupabaseClient, nowMs: number = Date.now()): Promise<number> {
  if (memo && nowMs - memo.at < 60_000) return memo.value;
  const value = (await readTokenPrices(db)).chatReply ?? DEFAULT_TOKEN_PRICES.chatReply;
  memo = { at: nowMs, value };
  return value;
}
/** Tests only. */
export function _resetChatPriceMemo() {
  memo = null;
}
