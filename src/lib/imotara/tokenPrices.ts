// src/lib/imotara/tokenPrices.ts
//
// #361 Phase 2 step 14 (31 Dec 2026): ONE price list for every place that charges tokens.
// Defaults = the owner's SETTLED PLAN (Reports/Imotara_Tokens_Plan_v2_Full_Review_31Dec2026.md, 31 Dec).
// The admin screen can override any number in app_settings "token_prices" — no deploy needed.
// A stored value that is missing or not a sane whole number falls back to the default, so a typo
// can never make something free by accident or cost 10,000.
//
// ⛔ Nothing charges from this yet: the tokens switch (IMOTARA_TOKENS) is off.

import type { SupabaseClient } from "@supabase/supabase-js";

export const TOKEN_PRICES_KEY = "token_prices";

export const DEFAULT_TOKEN_PRICES = {
  /** Free cloud chat replies a day (every free account and guest). */
  freeRepliesPerDay: 6,
  /** Owner 1 Jan 2027: nothing is unlimited — Plus, paid organisations and trials get this many free chat
   *  replies a day, then pay chatReply tokens like everyone. */
  paidFreeRepliesPerDay: 12,
  /** Given once to every real account (email, Google, Apple) — never to guests. */
  welcomeTokens: 60,
  chatReply: 6,
  starsQuestion: 18,
  mindsetInsight: 18,
  /** A reading for another saved person, per reading per period. */
  starsOtherReading: 6,
  storyVoice: 8,
  yogaVoice: 5,
  connectNotesPer30Min: 25,
  translationPerMinute: 1,
  /** Platform charge for a session with a free companion: tokens per 2 minutes. */
  connectFreeCompanionPer2Min: 1,
  familyChatPerMinute: 1,
  familyAudioPerMinute: 2,
  familyVideoPerMinute: 3,
  /** #361 step 22 (plan J14): tokens added to an organisation's pool per seat each month (roll-over). */
  orgTokensPerSeatMonth: 500,
} as const;

export type TokenPriceKey = keyof typeof DEFAULT_TOKEN_PRICES;
export type TokenPrices = Record<TokenPriceKey, number>;

/** The packs on sale from Day 0 (store IDs + rupee price on the website). */
export const TOKEN_PACKS = [
  { id: "tokens_v2_100", tokens: 100, inr: 99 },
  { id: "tokens_v2_250", tokens: 250, inr: 249 },
  { id: "tokens_v2_600", tokens: 600, inr: 599 },
  { id: "tokens_v2_1800", tokens: 1800, inr: 1799 },
] as const;

const MAX = 1000;

/** Stored overrides on top of the defaults; anything not a whole number 0–1000 is ignored. */
export function pricesFrom(value: unknown): TokenPrices {
  const v = (value ?? {}) as Record<string, unknown>;
  const out = { ...DEFAULT_TOKEN_PRICES } as TokenPrices;
  for (const k of Object.keys(DEFAULT_TOKEN_PRICES) as TokenPriceKey[]) {
    const n = v[k];
    if (typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= MAX) out[k] = n;
  }
  return out;
}

/** ⛔ Any failure ⇒ the defaults. */
export async function readTokenPrices(db: SupabaseClient): Promise<TokenPrices> {
  try {
    const { data } = await db.from("app_settings").select("value").eq("key", TOKEN_PRICES_KEY).maybeSingle();
    // Stored as { prices, by } by the admin screen.
    return pricesFrom((data?.value as { prices?: unknown } | null)?.prices);
  } catch {
    return { ...DEFAULT_TOKEN_PRICES };
  }
}
