// src/lib/imotara/freeAllowance.ts
//
// #361 Phase 2 step 15 (31 Dec 2026): HOW MANY FREE CLOUD REPLIES A DAY, AND WHEN THE DAY STARTS.
//
// Switch OFF (today) ⇒ exactly as before: 20 a day, counted from UTC midnight. Nothing here changes it.
// Switch ON (Day 0, owner's OK):
//   - the day starts at midnight India time (the one clock, tokenClock.ts);
//   - accounts made ON or AFTER Day 0 get the price list's free replies a day (settled plan: 6);
//   - accounts made BEFORE Day 0 (free accounts and guests) keep 20 a day until Day 30, after the
//     30-day notice (owner decisions 13 + 17 revised), then move to 6;
//   - Day 0 not set ⇒ everyone keeps 20 (never take anything away by a missing setting).
// Paid, trial and organisation accounts stay unlimited — the callers already pass no limit for them.
//
// Old apps see the same answer shape: a limit reply is still { text:"", meta:{ from:"quota_exceeded",
// reason:"daily_limit", used, limit } } — they only read meta.from.

import type { SupabaseClient } from "@supabase/supabase-js";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import { istDayStart } from "@/lib/imotara/tokenClock";
import { DEFAULT_TOKEN_PRICES, readTokenPrices } from "@/lib/imotara/tokenPrices";
import { FREE_DAILY_MESSAGES } from "@/lib/astro/sharedQuota";
import { CLAIM_MARGIN } from "@/lib/imotara/claimReply";

/** The Day 0 date, as an ISO date or time (e.g. 2027-02-01T00:00:00+05:30). Set on Day 0 with the switch. */
export const TOKENS_DAY0_ENV = "IMOTARA_TOKENS_DAY0";
/** Accounts made before Day 0 move to the new daily number this long after it (the 30-day notice). */
export const OLD_USERS_MOVE_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

export function tokensDay0(): Date | null {
  const raw = (process.env[TOKENS_DAY0_ENV] ?? "").trim();
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isFinite(d.getTime()) ? d : null;
}

/** When accounts made before Day 0 move (Day 0 + 30 days), or null when Day 0 is not set. */
export function oldUsersMoveAt(day0: Date | null = tokensDay0()): Date | null {
  return day0 ? new Date(day0.getTime() + OLD_USERS_MOVE_AFTER_MS) : null;
}

/** The instant today's free replies started counting. */
export function freeDayStart(now: Date = new Date()): Date {
  if (tokensEnabled()) return istDayStart(now);
  const d = new Date(now);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

/**
 * The daily free number for one free account, when its creation time is known.
 * `newLimit` = the price list's freeRepliesPerDay.
 */
export function freeLimitFor(a: { createdAt: Date | null; now: Date; newLimit: number; day0: Date | null }): number {
  if (!tokensEnabled() || !a.day0) return FREE_DAILY_MESSAGES;
  const moveAt = oldUsersMoveAt(a.day0)!;
  if (a.now >= moveAt) return a.newLimit;
  // Unknown creation time ⇒ treat as an existing account (the generous answer).
  if (!a.createdAt) return FREE_DAILY_MESSAGES;
  return a.createdAt >= a.day0 ? a.newLimit : FREE_DAILY_MESSAGES;
}

// The price list is read at most once a minute per server instance (it changes only from the admin
// screen), so the hot reply path does not gain a database trip per message.
let priceMemo: { at: number; value: number } | null = null;
const PRICE_MEMO_MS = 60_000;

export async function newDailyFreeReplies(db: SupabaseClient, nowMs: number = Date.now()): Promise<number> {
  if (priceMemo && nowMs - priceMemo.at < PRICE_MEMO_MS) return priceMemo.value;
  const value = (await readTokenPrices(db)).freeRepliesPerDay ?? DEFAULT_TOKEN_PRICES.freeRepliesPerDay;
  priceMemo = { at: nowMs, value };
  return value;
}

let paidMemo: { at: number; value: number } | null = null;

/**
 * Owner 1 Jan 2027: nothing is unlimited. Plus, paid organisations and trials get this many free chat
 * replies a day, then pay tokens like everyone — from Day 30 (after the 30-day notice), the same day
 * existing free users move. Switch off, Day 0 unset, or before Day 30 ⇒ null (no daily limit, as today).
 * A failed price read ⇒ the default 12 (owner 1 Jan, option B).
 */
export async function paidDailyFreeLimit(db: SupabaseClient, now: Date = new Date()): Promise<number | null> {
  if (!tokensEnabled()) return null;
  const day0 = tokensDay0();
  if (!day0 || now < oldUsersMoveAt(day0)!) return null;
  const nowMs = now.getTime();
  if (paidMemo && nowMs - paidMemo.at < PRICE_MEMO_MS) return paidMemo.value;
  let value: number = DEFAULT_TOKEN_PRICES.paidFreeRepliesPerDay;
  try { value = (await readTokenPrices(db)).paidFreeRepliesPerDay ?? value; } catch { /* default */ }
  paidMemo = { at: nowMs, value };
  return value;
}

/** Tests only. */
export function _resetFreeAllowanceMemo() {
  priceMemo = null;
  paidMemo = null;
}

/**
 * The daily free number for a FREE account on the reply path. Switch off ⇒ 20, no reads at all.
 * The account's creation time is looked up only when it can matter: inside the 30-day window and
 * near or past the new number (below it, both numbers allow the reply).
 * ⛔ Any failure ⇒ 20 (never cap someone harder because a read failed).
 */
export async function dailyFreeLimit(db: SupabaseClient, userId: string, usedToday: number, now: Date = new Date()): Promise<number> {
  if (!tokensEnabled()) return FREE_DAILY_MESSAGES;
  const day0 = tokensDay0();
  if (!day0) return FREE_DAILY_MESSAGES;
  try {
    const newLimit = await newDailyFreeReplies(db, now.getTime());
    if (now >= oldUsersMoveAt(day0)!) return newLimit;
    if (usedToday + CLAIM_MARGIN < newLimit) return newLimit;
    const { data, error } = await db.auth.admin.getUserById(userId);
    if (error || !data?.user?.created_at) return FREE_DAILY_MESSAGES;
    return freeLimitFor({ createdAt: new Date(data.user.created_at), now, newLimit, day0 });
  } catch {
    return FREE_DAILY_MESSAGES;
  }
}
