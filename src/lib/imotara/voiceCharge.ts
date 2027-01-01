// src/lib/imotara/voiceCharge.ts
//
// #361 Phase 3 step 18 (1 Jan 2027): listening to a story (8 tokens) or a guided yoga session (5 tokens).
// Reading stays free. OWNER 1 Jan: EVERYONE pays for these two — Plus, organisations and trials too.
//
// How it works (only with the tokens switch on):
//   • The page labels every voice request with what it is for (purpose "story" | "yoga") and one
//     id for the whole listen (session). Only the FIRST clip of a listen (chunkIndex 0) is charged.
//   • Before the voice is made: the person must hold the price in personal tokens, else 402 and the
//     page falls back to the device's own voice (as it does today at any limit). Nothing is made.
//   • After the voice service answered: the tokens are taken once, with ref "<purpose>:<session>",
//     so a retry of the same listen is never charged twice ('already').
//   • Personal tokens only (free → gift → converted → bought) — never family or organisation money.
//   • Any failure reading or charging ⇒ the voice is still served (never punish a person for our fault).
//
// ⚠️ Known gap (noted in the tracker): a request without a purpose is treated as a chat reply read
//    aloud, which is included in the reply's 6 tokens. An altered client could leave the label off.

import type { SupabaseClient } from "@supabase/supabase-js";
import { readTokenPrices, DEFAULT_TOKEN_PRICES } from "@/lib/imotara/tokenPrices";
import { spendTokens, tokenBalances, type SpendOutcome, type TokenKind } from "@/lib/imotara/tokenLedger";

export type VoicePurpose = "story" | "yoga";
export const PERSONAL_KINDS: readonly TokenKind[] = ["free", "gift", "converted", "bought"];

const SESSION = /^[A-Za-z0-9_-]{8,80}$/;

/** What a voice request is for — only the two paid purposes are recognised; anything else ⇒ null (a reply). */
export function voicePurpose(v: unknown): VoicePurpose | null {
  return v === "story" || v === "yoga" ? v : null;
}

/** The ledger ref for one listen, or null when the session id is missing or malformed. */
export function voiceSessionRef(purpose: VoicePurpose, session: unknown): string | null {
  return typeof session === "string" && SESSION.test(session) ? `${purpose}:${session}` : null;
}

let memo: { at: number; story: number; yoga: number } | null = null;
export async function voicePrice(db: SupabaseClient, purpose: VoicePurpose, nowMs: number = Date.now()): Promise<number> {
  if (!memo || nowMs - memo.at >= 60_000) {
    const p = await readTokenPrices(db);
    memo = { at: nowMs, story: p.storyVoice ?? DEFAULT_TOKEN_PRICES.storyVoice, yoga: p.yogaVoice ?? DEFAULT_TOKEN_PRICES.yogaVoice };
  }
  return purpose === "story" ? memo.story : memo.yoga;
}
export function _resetVoicePriceMemo() {
  memo = null;
}

/** true / false, or null when the balance could not be read (the caller then serves the voice). */
export async function canPayForVoice(db: SupabaseClient, userId: string, price: number): Promise<boolean | null> {
  const b = await tokenBalances(db, userId);
  if (!b) return null;
  const have = PERSONAL_KINDS.reduce((s, k) => s + Math.max(0, Number(b[k] ?? 0)), 0);
  return have >= price;
}

/** Takes the tokens for one listen, once. null on any failure. */
export async function chargeVoice(
  db: SupabaseClient,
  a: { userId: string; purpose: VoicePurpose; ref: string; price: number },
): Promise<SpendOutcome | null> {
  if (!Number.isInteger(a.price) || a.price <= 0) return null;
  return spendTokens(db, { userId: a.userId, amount: a.price, reason: `${a.purpose}_voice`, ref: a.ref, order: PERSONAL_KINDS });
}
