// src/lib/connect/money.ts
// Single source of truth for Connect session money. Every completion path
// (tick route, manual complete / userEnd, connect-orphans cron, consultant
// stale-session cleanup) calls splitSessionEarnings() — never its own maths.
//
// #261 (owner, 15 Dec 2026):
//  • The platform fee is PER COUNSELLOR (default 20 %, admin sets 0–30 %),
//    snapshotted per session in connect_session_terms. ⛔ Never shown to
//    counsellors or users.
//  • Translation is paid by the user who turns it on: each translated minute
//    uses TRANSLATION_MINUTE_FACTOR (1.1) of the minutes they bought. That
//    extra 0.1 minute is Imotara's (translation is Imotara's service), so it
//    goes wholly to the platform; the counsellor earns on real minutes only.
//  • ratePerMin is the price the user actually PAID per bought minute (locked
//    at session creation from their purchases), not the counsellor's current
//    price — a later price change only affects new purchases.
//
// consultantCredited is the REMAINDER (amountCharged − platformFee), so
// platformFee + consultantCredited === amountCharged by construction.

import type { getSupabaseAdmin } from "@/lib/supabaseServer";

type SupabaseAdmin = ReturnType<typeof getSupabaseAdmin>;

export const DEFAULT_PLATFORM_FEE_RATE = 0.20;
export const MAX_PLATFORM_FEE_RATE = 0.30;
export const TRANSLATION_MINUTE_FACTOR = 1.1;

export interface MoneySplit {
  /** What the user is charged (bought minutes consumed × price paid). */
  amountCharged: number;
  /** Imotara's share: fee on the counsellor part + the whole translation part. */
  platformFee: number;
  /** The counsellor's earnings. */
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
  return Math.min(MAX_PLATFORM_FEE_RATE, Math.max(0, n));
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
 *                           the translation part shrinks first, never the counsellor's.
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
  const counsellorMinutes = Math.min(realMin, creditMinutes);
  const translationMinutes = Math.max(0, creditMinutes - counsellorMinutes);

  const counsellorPart = r4(counsellorMinutes * ratePerMin);
  const translationPart = r4(translationMinutes * ratePerMin);
  const amountCharged = r4(counsellorPart + translationPart);
  const platformFee = r4(counsellorPart * fee + translationPart);
  const consultantCredited = r4(amountCharged - platformFee);
  return { amountCharged, platformFee, consultantCredited, creditMinutes };
}

/** The counsellor's current fee rate (admin-only table; default 20 % when unset). */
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

/** The fee rate snapshotted for a session; falls back to the counsellor's current rate. */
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
 * for this counsellor: (money paid − money already charged) ÷ minutes left.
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

/** Admin only: fee rates for many counsellors at once (default 20 % when unset). */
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
  if (!Number.isFinite(n) || n < 0 || n > MAX_PLATFORM_FEE_RATE * 100) return null;
  return +(n / 100).toFixed(4);
}
