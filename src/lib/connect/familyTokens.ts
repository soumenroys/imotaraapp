// src/lib/connect/familyTokens.ts
//
// #361 Phase 3 step 21 (01 Jan 2027): family calls in tokens — docs/sql/tokens_p3_family.sql.
// One token balance per family link; either person buys into it; on unlink each buyer gets back
// what is left of theirs. Calls cost 1 / 2 / 3 tokens a minute (chat / audio / video), locked when
// the call starts. The OLD rupee balance is spent first (and stays refundable).
//
// ⛔ Only used while the tokens switch (IMOTARA_TOKENS) is on. A call started with the switch off has
//    no token rate and is billed in rupees exactly as before.
// ⛔ Every helper returns null on ANY failure — callers never guess a balance.

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readTokenPrices, DEFAULT_TOKEN_PRICES, type TokenPrices } from "@/lib/imotara/tokenPrices";
import type { FamilyMode } from "@/lib/connect/family";
import { PRODUCT_CATALOG } from "@/lib/imotara/pricing";
import { grantTokens, ledgerPaymentRef } from "@/lib/imotara/tokenLedger";

/** The call warns when the balance covers this many minutes or fewer (plan D2: "2 minutes before the end"). */
export const FAMILY_WARN_MINUTES = 2;

const RATE_KEY: Record<FamilyMode, keyof TokenPrices> = {
  chat: "familyChatPerMinute",
  audio: "familyAudioPerMinute",
  video: "familyVideoPerMinute",
};

let memo: { at: number; prices: TokenPrices } | null = null;
/** Tokens a minute for this kind of call (admin price list, 60 s memo). */
export async function familyTokenRate(db: SupabaseClient, mode: FamilyMode, nowMs: number = Date.now()): Promise<number> {
  if (!memo || nowMs - memo.at >= 60_000) memo = { at: nowMs, prices: await readTokenPrices(db) };
  const n = memo.prices[RATE_KEY[mode]] ?? DEFAULT_TOKEN_PRICES[RATE_KEY[mode]];
  return Number.isInteger(n) && n > 0 ? n : DEFAULT_TOKEN_PRICES[RATE_KEY[mode]];
}
export function _resetFamilyRateMemo() {
  memo = null;
}

/** The link's token balance, or null when it can't be read. */
export async function familyTokenBalance(db: SupabaseClient, linkId: string): Promise<number | null> {
  try {
    const { data, error } = await db.rpc("imotara_family_token_balance", { p_link: linkId });
    if (error) return null;
    const n = Number(data);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

/**
 * Whole minutes the balance still covers: old rupees first, then tokens.
 * (Rounded down on each part, so the number shown is never more than the truth.)
 */
export function familyMinutesLeftAll(
  balancePaise: number, ratePaiseMin: number, tokens: number, rateTokensMin: number | null,
): number {
  const rupeeMin = ratePaiseMin > 0 ? Math.max(0, balancePaise) / ratePaiseMin : 0;
  const tokenMin = rateTokensMin && rateTokensMin > 0 ? Math.max(0, tokens) / rateTokensMin : 0;
  return Math.floor(rupeeMin + tokenMin);
}

/** What a call screen shows: "≈ N minutes" and whether to warn. */
export function familyMinutesView(minutes: number): { minutesLeft: number; warn: boolean } {
  const m = Math.max(0, Math.floor(minutes));
  return { minutesLeft: m, warn: m <= FAMILY_WARN_MINUTES };
}

export interface FamilyTokenCharge {
  ok: boolean;              // false ⇒ the balance ran out (what it still covered was billed)
  secondsBilled: number;
  chargedPaise: number;
  chargedTokens: number;
  balancePaise: number | null;
  tokensLeft: number | null;
}

/** Bill one stretch of a token-mode call (rupees first, then tokens). null = the charge failed. */
export async function chargeFamilyTokens(db: SupabaseClient, callId: string, seconds: number): Promise<FamilyTokenCharge | null> {
  try {
    const { data, error } = await db.rpc("imotara_family_charge_tokens", { p_call_id: callId, p_seconds: seconds });
    if (error) return null;
    const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
    if (!row || typeof row.ok !== "boolean") return null;
    const num = (v: unknown) => (v == null ? null : Number.isFinite(Number(v)) ? Number(v) : null);
    return {
      ok: row.ok,
      secondsBilled: num(row.seconds_billed) ?? 0,
      chargedPaise: num(row.charged_paise) ?? 0,
      chargedTokens: num(row.charged_tokens) ?? 0,
      balancePaise: num(row.balance_paise),
      tokensLeft: num(row.tokens_left),
    };
  } catch {
    return null;
  }
}

/** After an unlink: each buyer's unused tokens go back to their own balance. null = failed (safe to retry). */
export async function returnFamilyTokens(db: SupabaseClient, linkId: string): Promise<number | null> {
  try {
    const { data, error } = await db.rpc("imotara_family_tokens_return", { p_link: linkId });
    if (error) return null;
    const n = Number(data);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export type FamilyGrantOutcome = "granted" | "already" | "no_link";
/** Tokens bought into (or given to) a link. Used by the purchase routes (later step). */
export async function grantFamilyTokens(
  db: SupabaseClient,
  a: { linkId: string; buyerId: string; amount: number; reason: "bought" | "gift"; ref?: string | null; meta?: Record<string, unknown> },
): Promise<FamilyGrantOutcome | null> {
  if (!Number.isInteger(a.amount) || a.amount <= 0) return null;
  try {
    const { data, error } = await db.rpc("imotara_family_token_grant", {
      p_link: a.linkId, p_buyer: a.buyerId, p_amount: a.amount, p_reason: a.reason,
      p_ref: a.ref ?? null, p_meta: a.meta ?? {},
    });
    if (error) return null;
    return data === "granted" || data === "already" || data === "no_link" ? data : null;
  } catch {
    return null;
  }
}

// ── #361 step 24: a token pack bought INTO a family balance (website; apps in step 28) ──────────────────
export const FAMILY_TOKENS_PURPOSE = "connect_family_tokens";

/** Where the pack was paid: the website (Razorpay) or an app store (#361 step 28). */
export type FamilyPackSource = "razorpay" | "google_play" | "apple";

export type FamilyPackSettle = { ok: true; granted: boolean; tokens: number; personal: boolean } | { ok: false; reason: "bad_product" | "amount_mismatch" | "failed" };

/**
 * Adds a paid pack to the link's token balance, keyed by the payment id (a second call — verify and the
 * webhook both run — adds nothing). The product and amount come from the ORDER our server made, read back
 * from the payment provider, never from the browser. Only a Day-0 or old token pack, paid in full.
 */
export async function settleFamilyPack(
  db: SupabaseClient,
  a: { linkId: string; userId: string; productId: string; paise: number; paymentId: string; source?: FamilyPackSource },
): Promise<FamilyPackSettle> {
  const source: FamilyPackSource = a.source ?? "razorpay";
  const product = (PRODUCT_CATALOG as Record<string, { type: string; tokens?: number; paise: number }>)[a.productId];
  if (!product || product.type !== "token_pack" || !product.tokens) return { ok: false, reason: "bad_product" };
  if (a.paise !== product.paise) return { ok: false, reason: "amount_mismatch" };
  const ref = ledgerPaymentRef(a.paymentId);
  if (!ref) return { ok: false, reason: "failed" };
  const r = await grantFamilyTokens(db, {
    linkId: a.linkId, buyerId: a.userId, amount: product.tokens, reason: "bought", ref,
    meta: { productId: a.productId, source },
  });
  if (r === null) return { ok: false, reason: "failed" };
  if (r === "no_link") {
    // Paid, but the link was removed (or is no longer accepted) in the meantime ⇒ the tokens go to the
    // buyer's OWN balance, with the same payment ref, so nothing is lost and a refund still finds them.
    const own = await grantTokens(db, { userId: a.userId, amount: product.tokens, kind: "bought", reason: "pack", ref, meta: { productId: a.productId, source, familyLink: a.linkId } });
    if (own === null) return { ok: false, reason: "failed" };
    return { ok: true, granted: own === "granted", tokens: product.tokens, personal: true };
  }
  return { ok: true, granted: r === "granted", tokens: product.tokens, personal: false };
}

/** Invoice line for a pack bought into a family balance: "Imotara Connect · Family tokens · 250 tokens". */
export function familyPackInvoiceLabel(productId: string): string {
  const t = (PRODUCT_CATALOG as Record<string, { tokens?: number }>)[productId]?.tokens;
  return `Imotara Connect · Family tokens${t ? ` · ${t.toLocaleString("en-IN")} tokens` : ""}`;
}
