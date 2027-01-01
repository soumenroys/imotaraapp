// src/lib/imotara/tokenCharge.ts
//
// #361 Phase 3 step 19 (1 Jan 2027): one small pattern for every paid extra (Stars question 18, a Stars
// reading for another saved person 6, Mindset insight 18; later steps reuse it):
//   1. price from the admin price list (60 s memo);
//   2. BEFORE the paid work: does the person hold the price in PERSONAL tokens? (no ⇒ nothing is made);
//   3. AFTER the work succeeded: take the tokens once, with a ref that makes a retry free ('already').
// OWNER 1 Jan: EVERYONE pays for these — Plus, organisations and trials too.
// Any failure reading or charging ⇒ the caller serves the work anyway (never punish a person for our fault).

import type { SupabaseClient } from "@supabase/supabase-js";
import { readTokenPrices, DEFAULT_TOKEN_PRICES, type TokenPrices } from "@/lib/imotara/tokenPrices";
import { spendTokens, tokenBalances, type SpendOutcome } from "@/lib/imotara/tokenLedger";
import { PERSONAL_KINDS } from "@/lib/imotara/voiceCharge";

export type PaidExtra =
  | "starsQuestion" | "starsOtherReading" | "mindsetInsight"
  // #361 step 20: Connect — notes 25 per 30 min, translation mode 1 a minute, a free companion 1 per 2 min.
  | "connectNotesPer30Min" | "translationPerMinute" | "connectFreeCompanionPer2Min";
const REASON: Record<PaidExtra, string> = {
  starsQuestion: "stars_question",
  starsOtherReading: "stars_reading",
  mindsetInsight: "mindset_insight",
  connectNotesPer30Min: "connect_notes",
  translationPerMinute: "connect_translation",
  connectFreeCompanionPer2Min: "connect_free_companion",
};

/** Session notes: the price per started 30 minutes (a session shorter than 30 minutes = one block). */
export function notesTokensFor(minutes: number, per30: number): number {
  const m = Number.isFinite(minutes) && minutes > 0 ? minutes : 1;
  return Math.ceil(m / 30) * per30;
}

let memo: { at: number; prices: TokenPrices } | null = null;
export async function extraPrice(db: SupabaseClient, extra: PaidExtra, nowMs: number = Date.now()): Promise<number> {
  if (!memo || nowMs - memo.at >= 60_000) memo = { at: nowMs, prices: await readTokenPrices(db) };
  return memo.prices[extra] ?? DEFAULT_TOKEN_PRICES[extra];
}
export function _resetExtraPriceMemo() {
  memo = null;
}

/** true / false, or null when the balance could not be read (the caller then serves the work). */
export async function canPay(db: SupabaseClient, userId: string, price: number): Promise<boolean | null> {
  if (price <= 0) return true;
  const b = await tokenBalances(db, userId);
  if (!b) return null;
  return PERSONAL_KINDS.reduce((s, k) => s + Math.max(0, Number(b[k] ?? 0)), 0) >= price;
}

/** Takes the price once for this ref. null on any failure (or a non-positive price). */
export async function chargeExtra(
  db: SupabaseClient,
  a: { userId: string; extra: PaidExtra; ref: string; price: number },
): Promise<SpendOutcome | null> {
  if (!Number.isInteger(a.price) || a.price <= 0 || !a.ref) return null;
  return spendTokens(db, { userId: a.userId, amount: a.price, reason: REASON[a.extra], ref: a.ref, order: PERSONAL_KINDS });
}

/** The answer every paid extra gives when the person is short: 402 + how many tokens it needs. */
export const NEEDS_TOKENS = "needs_tokens" as const;
