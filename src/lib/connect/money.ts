// src/lib/connect/money.ts
// Single source of truth for Connect session money. Every completion path
// (tick route, manual complete / userEnd, connect-orphans cron, consultant
// stale-session cleanup) calls splitSessionEarnings() — never its own maths.
//
// #261 (owner, 15 Dec 2026):
//  • The platform fee is PER COMPANION (default 20 %, admin sets 0–30 %),
//    snapshotted per session in connect_session_terms. ⛔ Never shown to
//    companions or users.
//  • Translation is paid by the user who turns it on: each translated minute
//    uses TRANSLATION_MINUTE_FACTOR (1.1) of the minutes they bought. That
//    extra 0.1 minute is Imotara's (translation is Imotara's service), so it
//    goes wholly to the platform; the companion earns on real minutes only.
//  • ratePerMin is the price the user actually PAID per bought minute (locked
//    at session creation from their purchases), not the companion's current
//    price — a later price change only affects new purchases.
//
// consultantCredited is the REMAINDER (amountCharged − platformFee), so
// platformFee + consultantCredited === amountCharged by construction.

import type { getSupabaseAdmin } from "@/lib/supabaseServer";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import {
  DEFAULT_CALL_FEE_RATE,
  creditPerMinute,
  normalizeCallFeeRate,
  normalizeSessionMode,
  pricePerMin,
  splitCallSessionEarnings,
  type SessionMode,
} from "@/lib/connect/callPricing";

type SupabaseAdmin = ReturnType<typeof getSupabaseAdmin>;

export const DEFAULT_PLATFORM_FEE_RATE = 0.20;
export const MAX_PLATFORM_FEE_RATE = 0.30;
/** #361 (owner 30 Dec, plan B5): the platform fee on companion minutes is never below 10 % — from Day 0
 *  (tokens switch on). Switch off ⇒ 0 % allowed, as before. Applies to chat, audio and video. */
export const MIN_PLATFORM_FEE_RATE = 0.10;
export function platformFeeFloor(): number {
  return tokensEnabled() ? MIN_PLATFORM_FEE_RATE : 0;
}
export const TRANSLATION_MINUTE_FACTOR = 1.1;

export interface MoneySplit {
  /** What the user is charged (bought minutes consumed × price paid). */
  amountCharged: number;
  /** Imotara's share: fee on the companion part + the whole translation part. */
  platformFee: number;
  /** The companion's earnings. */
  consultantCredited: number;
  /** Bought minutes consumed (real minutes + 0.1 per translated minute). */
  creditMinutes: number;
}

const r4 = (n: number) => +n.toFixed(4);
const r2 = (n: number) => +n.toFixed(2);

/** Clamp a fee rate into the allowed range; anything unusable → default. */
export function normalizeFeeRate(rate: unknown): number {
  const n = Number(rate);
  if (rate === null || rate === undefined || !Number.isFinite(n)) return DEFAULT_PLATFORM_FEE_RATE;
  return Math.min(MAX_PLATFORM_FEE_RATE, Math.max(platformFeeFloor(), n));
}

/** Bought minutes one billed minute consumes. */
export function creditStep(translationOn: boolean): number {
  return translationOn ? TRANSLATION_MINUTE_FACTOR : 1;
}

/** Bought minutes consumed by `minutes` real minutes of which `translatedMinutes` had translation. */
export function creditMinutesFor(minutes: number, translatedMinutes: number): number {
  const m = Math.max(0, minutes);
  const t = Math.min(Math.max(0, translatedMinutes), m);
  return r2(m + t * (TRANSLATION_MINUTE_FACTOR - 1));
}

/**
 * @param minutes            real minutes billed
 * @param ratePerMin         price paid per bought minute
 * @param feeRate            this session's platform fee (0–0.30)
 * @param translatedMinutes  how many of `minutes` had translation on
 * @param creditCap          optional: bought minutes actually available/consumed —
 *                           when the last minute could not be fully covered,
 *                           the translation part shrinks first, never the companion's.
 */
export function splitSessionEarnings(
  minutes: number,
  ratePerMin: number,
  feeRate: number = DEFAULT_PLATFORM_FEE_RATE,
  translatedMinutes = 0,
  creditCap?: number,
): MoneySplit {
  const fee = normalizeFeeRate(feeRate);
  const realMin = Math.max(0, minutes);
  let creditMinutes = creditMinutesFor(realMin, translatedMinutes);
  if (creditCap !== undefined && Number.isFinite(creditCap)) {
    creditMinutes = r2(Math.max(0, Math.min(creditMinutes, creditCap)));
  }
  const companionMinutes = Math.min(realMin, creditMinutes);
  const translationMinutes = Math.max(0, creditMinutes - companionMinutes);

  const companionPart = r4(companionMinutes * ratePerMin);
  const translationPart = r4(translationMinutes * ratePerMin);
  const amountCharged = r4(companionPart + translationPart);
  const platformFee = r4(companionPart * fee + translationPart);
  const consultantCredited = r4(amountCharged - platformFee);
  return { amountCharged, platformFee, consultantCredited, creditMinutes };
}

/** The companion's current fee rate (admin-only table; default 20 % when unset). */
export async function getConsultantFeeRate(supabase: SupabaseAdmin, consultantId: string): Promise<number> {
  const { data, error } = await supabase
    .from("connect_consultant_terms")
    .select("platform_fee_rate")
    .eq("consultant_id", consultantId)
    .maybeSingle();
  if (error) {
    console.error("[connect/money] fee-rate read failed — using default:", error.message, "consultant:", consultantId);
    return DEFAULT_PLATFORM_FEE_RATE;
  }
  return normalizeFeeRate(data?.platform_fee_rate);
}

/** The fee rate snapshotted for a session; falls back to the companion's current rate. */
export async function getSessionFeeRate(
  supabase: SupabaseAdmin,
  sessionId: string,
  consultantId: string,
): Promise<number> {
  const { data, error } = await supabase
    .from("connect_session_terms")
    .select("platform_fee_rate")
    .eq("session_id", sessionId)
    .maybeSingle();
  if (!error && data && data.platform_fee_rate !== null && data.platform_fee_rate !== undefined) {
    return normalizeFeeRate(data.platform_fee_rate);
  }
  if (error) console.error("[connect/money] session fee read failed:", error.message, "session:", sessionId);
  return getConsultantFeeRate(supabase, consultantId);
}

/**
 * The price the user actually paid per bought minute that is still unused,
 * for this companion: (money paid − money already charged) ÷ minutes left.
 * Falls back to `fallbackRate` when there is nothing to average.
 */
export async function lockedRateFromPurchases(
  supabase: SupabaseAdmin,
  userId: string,
  consultantId: string,
  fallbackRate: number,
): Promise<number> {
  const [{ data: recharges, error: rErr }, { data: sessions, error: sErr }] = await Promise.all([
    supabase
      .from("connect_recharges")
      .select("amount, minutes_credited")
      .eq("user_id", userId)
      .eq("consultant_id", consultantId)
      .eq("status", "completed"),
    supabase
      .from("connect_sessions")
      .select("amount_charged, minutes_used, credit_minutes_used")
      .eq("user_id", userId)
      .eq("consultant_id", consultantId)
      .in("status", ["completed", "active"]),
  ]);
  if (rErr || sErr) {
    console.error("[connect/money] locked-rate read failed — using current price:", rErr?.message ?? sErr?.message);
    return fallbackRate;
  }
  const rList = Array.isArray(recharges) ? recharges : [];
  const sList = Array.isArray(sessions) ? sessions : [];
  const paid = rList.reduce((a, r) => a + Number(r.amount ?? 0), 0);
  const bought = rList.reduce((a, r) => a + Number(r.minutes_credited ?? 0), 0);
  const charged = sList.reduce((a, s) => a + Number(s.amount_charged ?? 0), 0);
  const used = sList.reduce(
    (a, s) => a + Number(s.credit_minutes_used ?? s.minutes_used ?? 0),
    0,
  );
  const minutesLeft = bought - used;
  const moneyLeft = paid - charged;
  if (minutesLeft <= 0 || moneyLeft < 0 || bought <= 0) return fallbackRate;
  return r4(moneyLeft / minutesLeft);
}

/** Admin only: fee rates for many companions at once (default 20 % when unset). */
export async function getFeeRatesFor(supabase: SupabaseAdmin, consultantIds: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const id of consultantIds) out[id] = DEFAULT_PLATFORM_FEE_RATE;
  if (consultantIds.length === 0) return out;
  const { data, error } = await supabase
    .from("connect_consultant_terms")
    .select("consultant_id, platform_fee_rate")
    .in("consultant_id", consultantIds);
  if (error) {
    console.error("[connect/money] fee-rates read failed — showing default:", error.message);
    return out;
  }
  for (const r of data ?? []) out[r.consultant_id] = normalizeFeeRate(r.platform_fee_rate);
  return out;
}

/** Whole-percent input (0–30) → rate, or null when out of range / not a number. */
export function feePercentToRate(percent: unknown): number | null {
  if (percent === null || percent === undefined || percent === "") return null;
  const n = Number(percent);
  if (!Number.isFinite(n) || n < platformFeeFloor() * 100 || n > MAX_PLATFORM_FEE_RATE * 100) return null;
  return +(n / 100).toFixed(4);
}

// ── #281 audio/video: one entry point for every completion path ────────────
// Every route that bills or completes a session calls getSessionPriceTerms()
// once and then splitForSession() / creditStepFor() — never its own maths.
// Reading the call columns is a SEPARATE query that degrades to chat on any
// error, so chat billing keeps working even if the v46 SQL has not run.

export interface SessionPriceTerms {
  mode: SessionMode;
  /** Companion's per-minute rate for the mode (calls only). */
  modeRate: number;
  /** Locked call charge per minute (calls only). */
  callCharge: number;
  /** Chat platform fee (0–30 %). */
  feeRate: number;
  /** Audio/video platform fee (0–35 %). */
  callFeeRate: number;
}

export async function getSessionPriceTerms(
  supabase: SupabaseAdmin,
  sessionId: string,
  consultantId: string,
  opts: { strict?: boolean } = {},
): Promise<SessionPriceTerms> {
  const feeRate = await getSessionFeeRate(supabase, sessionId, consultantId);
  const chat: SessionPriceTerms = { mode: "chat", modeRate: 0, callCharge: 0, feeRate, callFeeRate: DEFAULT_CALL_FEE_RATE };
  // A passing read error must not bill a call as chat: try up to 3 times.
  // Only a missing column (v46 not run, code 42703) means "chat" for sure.
  let data: unknown = null;
  let error: { code?: string; message: string } | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await supabase
      .from("connect_sessions")
      .select("mode, mode_rate_per_min, call_charge_per_min")
      .eq("id", sessionId)
      .maybeSingle();
    data = r.data;
    error = r.error;
    if (!error || error.code === "42703") break;
    await new Promise((res) => setTimeout(res, 200 * (attempt + 1)));
  }
  if (error && error.code !== "42703") {
    console.error("[money] session price read failed after retries:", error.message, "session:", sessionId);
    // strict (the per-minute tick): refuse, the next tick tries again.
    if (opts.strict) throw new Error("session price terms unavailable");
  }
  if (error || !data) return chat;
  const row = data as { mode?: unknown; mode_rate_per_min?: unknown; call_charge_per_min?: unknown };
  const mode = normalizeSessionMode(row.mode);
  if (mode === "chat") return chat;
  const { data: t } = await supabase
    .from("connect_session_terms")
    .select("call_fee_rate")
    .eq("session_id", sessionId)
    .maybeSingle();
  return {
    mode,
    modeRate: Math.max(0, Number(row.mode_rate_per_min) || 0),
    callCharge: Math.max(0, Number(row.call_charge_per_min) || 0),
    feeRate,
    callFeeRate: normalizeCallFeeRate((t as { call_fee_rate?: unknown } | null)?.call_fee_rate),
  };
}

/** The split for any session — chat keeps the #261 maths byte-for-byte. */
export function splitForSession(
  terms: SessionPriceTerms,
  minutes: number,
  chatRatePaid: number,
  translatedMinutes = 0,
  creditCap?: number,
): MoneySplit {
  if (terms.mode === "chat") {
    return splitSessionEarnings(minutes, chatRatePaid, terms.feeRate, translatedMinutes, creditCap);
  }
  const s = splitCallSessionEarnings(minutes, terms.modeRate, terms.callCharge, terms.callFeeRate, chatRatePaid, creditCap);
  return {
    amountCharged: s.amountCharged,
    platformFee: s.platformFee,
    consultantCredited: s.consultantCredited,
    creditMinutes: s.creditMinutes,
  };
}

/** Credit (chat-minute) units one billed minute consumes. */
export function creditStepFor(terms: SessionPriceTerms, chatRatePaid: number, translating: boolean): number {
  if (terms.mode === "chat") return creditStep(translating);
  const step = creditPerMinute(terms.mode, pricePerMin(terms.mode, terms.modeRate, terms.callCharge), chatRatePaid);
  // null (no chat price) cannot happen for a booked call — booking refuses it;
  // stop billing defensively rather than bill nothing.
  return step ?? Number.POSITIVE_INFINITY;
}

/** #281 admin only: audio/video fee rates for many companions (25 % when unset or before v46). */
export async function getCallFeeRatesFor(supabase: SupabaseAdmin, consultantIds: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const id of consultantIds) out[id] = DEFAULT_CALL_FEE_RATE;
  if (consultantIds.length === 0) return out;
  const { data, error } = await supabase
    .from("connect_consultant_terms")
    .select("consultant_id, call_fee_rate")
    .in("consultant_id", consultantIds);
  if (error) return out;
  for (const r of (data ?? []) as Array<{ consultant_id: string; call_fee_rate?: unknown }>) {
    out[r.consultant_id] = normalizeCallFeeRate(r.call_fee_rate);
  }
  return out;
}
