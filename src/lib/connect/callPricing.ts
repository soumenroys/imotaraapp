// src/lib/connect/callPricing.ts
// #281 (owner, 19 + 21 Dec 2026): money for Connect AUDIO and VIDEO sessions.
// Pure functions only — every route calls these, never its own maths.
//
// Per minute of an audio/video session:
//   companion part = the companion's rate for that mode (locked at session start)
//   call part       = the call charge (locked from the user's latest purchase
//                     with that companion; today's charge when there is none)
//   the user pays both. The platform fee applies to the companion part only
//   (audio/video default 25 %, admin 0–35 %, hidden like the chat fee); the
//   call part is wholly Imotara's (it pays the calling service).
//
// Call charge = provider price per participant-minute × 2 people
//               × USD→INR × bank markup (1.0413) × owner multiplier (1.5).
//
// Balance: one balance per companion (owner 21 Dec), kept internally in the
// chat-minute units the user bought (credit minutes) so every existing reader
// (wallet, balance RPC, orphan cron, phone app) stays correct. One minute of
// mode m consumes (companion part + call part) ÷ chat price paid credit
// minutes — the same mechanism as translation (1 minute = 1.1 credit minutes).
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";

export type CallMode = "audio" | "video";
export type SessionMode = "chat" | CallMode;

export const DEFAULT_CALL_FEE_RATE = 0.25;
export const MAX_CALL_FEE_RATE = 0.35;

export interface CallPricingSettings {
  /** Provider price, USD per participant-minute. */
  videoUsdPerParticipantMin: number;
  audioUsdPerParticipantMin: number;
  /** Bank / card markup on the dollar bill. */
  fxMarkup: number;
  /** Owner's multiplier on cost (1.5 = cost + 50 %). */
  multiplier: number;
  /** People in a 1:1 call. */
  participants: number;
}

/** Calling service list price (checked 21 Dec 2026): $0.004 per participant-minute, audio and video alike. */
export const DEFAULT_CALL_PRICING: CallPricingSettings = {
  videoUsdPerParticipantMin: 0.004,
  audioUsdPerParticipantMin: 0.004,
  fxMarkup: 1.0413,
  multiplier: 1.5,
  participants: 2,
};

const r4 = (n: number) => +n.toFixed(4);
const r2 = (n: number) => +n.toFixed(2);

export function isCallMode(m: unknown): m is CallMode {
  return m === "audio" || m === "video";
}

export function normalizeSessionMode(m: unknown): SessionMode {
  return isCallMode(m) ? m : "chat";
}

/** Clamp an audio/video fee rate into 0–35 %; unusable → 25 %. */
export function normalizeCallFeeRate(rate: unknown): number {
  const n = Number(rate);
  if (rate === null || rate === undefined || rate === "" || !Number.isFinite(n)) return DEFAULT_CALL_FEE_RATE;
  // #361 (owner 30 Dec): never below 10 % from Day 0 (tokens switch on); 0 % allowed before, as always.
  return Math.min(MAX_CALL_FEE_RATE, Math.max(tokensEnabled() ? 0.10 : 0, n));
}

/** Whole-percent admin input (0–35) → rate, or null when out of range. */
export function callFeePercentToRate(percent: unknown): number | null {
  if (percent === null || percent === undefined || percent === "") return null;
  const n = Number(percent);
  if (!Number.isFinite(n) || n < 0 || n > MAX_CALL_FEE_RATE * 100) return null;
  return +(n / 100).toFixed(4);
}

/** Settings row → safe settings (any bad field falls back to the default). */
export function normalizeCallPricing(raw: unknown): CallPricingSettings {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const pick = (k: keyof CallPricingSettings, min: number, max: number) => {
    const n = Number(o[k]);
    return Number.isFinite(n) && n >= min && n <= max ? n : DEFAULT_CALL_PRICING[k];
  };
  return {
    videoUsdPerParticipantMin: pick("videoUsdPerParticipantMin", 0, 1),
    audioUsdPerParticipantMin: pick("audioUsdPerParticipantMin", 0, 1),
    fxMarkup: pick("fxMarkup", 1, 1.2),
    multiplier: pick("multiplier", 1, 5),
    participants: pick("participants", 2, 2),
  };
}

/**
 * Call charge per minute in INR for one 1:1 session, or null when the dollar
 * rate is unusable (callers must then refuse to sell / start a call rather
 * than guess a price).
 */
export function callChargePerMin(
  mode: CallMode,
  usdToInr: number,
  pricing: CallPricingSettings = DEFAULT_CALL_PRICING,
): number | null {
  if (!Number.isFinite(usdToInr) || usdToInr < 50 || usdToInr > 200) return null;
  const usd = mode === "video" ? pricing.videoUsdPerParticipantMin : pricing.audioUsdPerParticipantMin;
  return r4(usd * pricing.participants * usdToInr * pricing.fxMarkup * pricing.multiplier);
}

/** What one minute of this mode costs the user (companion part + call part). */
export function pricePerMin(mode: SessionMode, modeRate: number, callCharge: number): number {
  const rate = Math.max(0, Number(modeRate) || 0);
  if (mode === "chat") return r4(rate);
  return r4(rate + Math.max(0, Number(callCharge) || 0));
}

/**
 * Credit (chat-minute) units one real minute of this mode consumes.
 * null ⇒ cannot be expressed (chat price 0 with a paid call) — refuse the booking.
 */
export function creditPerMinute(mode: SessionMode, minutePrice: number, chatRatePaid: number): number | null {
  if (mode === "chat") return 1;
  if (minutePrice <= 0) return 0;
  if (!Number.isFinite(chatRatePaid) || chatRatePaid <= 0) return null;
  return r4(minutePrice / chatRatePaid);
}

export interface CallMoneySplit {
  amountCharged: number;
  platformFee: number;
  consultantCredited: number;
  creditMinutes: number;
  /** Part of amountCharged that paid for the call (Imotara's). */
  callPart: number;
}

/**
 * Split for `minutes` real minutes of an audio/video session.
 * creditCap (optional): credit minutes actually available — when the last
 * minute is only partly covered, the call part shrinks first, never the
 * companion's earned part.
 */
export function splitCallSessionEarnings(
  minutes: number,
  modeRate: number,
  callCharge: number,
  feeRate: number,
  chatRatePaid: number,
  creditCap?: number,
): CallMoneySplit {
  const fee = normalizeCallFeeRate(feeRate);
  const m = Math.max(0, minutes);
  const rate = Math.max(0, Number(modeRate) || 0);
  const call = Math.max(0, Number(callCharge) || 0);

  let companionPart = r4(m * rate);
  let callPart = r4(m * call);
  let amount = r4(companionPart + callPart);

  if (creditCap !== undefined && Number.isFinite(creditCap) && chatRatePaid > 0) {
    const affordable = r4(Math.max(0, creditCap) * chatRatePaid);
    if (affordable < amount) {
      // Shrink the call part first, then the companion part.
      const shortBy = r4(amount - affordable);
      const callCut = Math.min(callPart, shortBy);
      callPart = r4(callPart - callCut);
      companionPart = r4(Math.max(0, companionPart - (shortBy - callCut)));
      amount = r4(companionPart + callPart);
    }
  }

  const platformFee = r4(companionPart * fee + callPart);
  const consultantCredited = r4(amount - platformFee);
  const creditMinutes = chatRatePaid > 0 ? r2(amount / chatRatePaid) : 0;
  return { amountCharged: amount, platformFee, consultantCredited, creditMinutes, callPart };
}

/** Rupee balance from credit minutes left and the chat price paid. */
export function balanceInRupees(creditMinutesLeft: number, chatRatePaid: number): number {
  if (!(creditMinutesLeft > 0) || !(chatRatePaid > 0)) return 0;
  return r2(creditMinutesLeft * chatRatePaid);
}

/** "≈ N minutes" of a mode that a rupee balance buys (whole minutes, floor). */
export function minutesAffordable(rupees: number, minutePrice: number): number {
  if (!(rupees > 0) || !(minutePrice > 0)) return 0;
  return Math.floor(rupees / minutePrice + 1e-9);
}

/** A companion's audio/video price: a whole number 1–10000 (no free calls — the call itself costs). */
export function parseCallRate(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 10000 ? n : null;
}
