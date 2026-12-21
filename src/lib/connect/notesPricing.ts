// src/lib/connect/notesPricing.ts
// #282 (owner 22 Dec 2026): session notes are paid by the USER at the real cost
// × 1.5 — speech-to-text for the words spoken in a call, plus writing the
// summary — converted at the day's dollar rate with the bank markup, like the
// call charge (callPricing.ts). Pure: no database, safe in the browser.

export interface NotesPricingSettings {
  /** Speech-to-text, USD per minute of speech sent. */
  sttUsdPerMin: number;
  /** Summary writer, USD per 1M input / output tokens. */
  inputUsdPer1M: number;
  outputUsdPer1M: number;
  fxMarkup: number;
  /** Owner's multiplier on cost (1.5 = cost + 50 %). */
  multiplier: number;
}

/** List prices checked 22 Dec 2026 (speech-to-text $0.0045/min; summary model $2 / $8 per 1M tokens). */
export const DEFAULT_NOTES_PRICING: NotesPricingSettings = {
  sttUsdPerMin: 0.0045,
  inputUsdPer1M: 2,
  outputUsdPer1M: 8,
  fxMarkup: 1.0413,
  multiplier: 1.5,
};

/** Rough size of one summary request, for the estimate shown before anyone says yes. */
export const ESTIMATE_SUMMARY_INPUT_TOKENS = 6000;
export const ESTIMATE_SUMMARY_OUTPUT_TOKENS = 900;
/** In a call both people talk; on average each speaks a bit under half the time. */
export const ESTIMATE_SPEECH_SHARE = 0.9;

const r2 = (n: number) => +n.toFixed(2);

export function normalizeNotesPricing(raw: unknown): NotesPricingSettings {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const pick = (k: keyof NotesPricingSettings, min: number, max: number) => {
    const n = Number(o[k]);
    return Number.isFinite(n) && n >= min && n <= max ? n : DEFAULT_NOTES_PRICING[k];
  };
  return {
    sttUsdPerMin: pick("sttUsdPerMin", 0, 1),
    inputUsdPer1M: pick("inputUsdPer1M", 0, 100),
    outputUsdPer1M: pick("outputUsdPer1M", 0, 200),
    fxMarkup: pick("fxMarkup", 1, 1.2),
    multiplier: pick("multiplier", 1, 5),
  };
}

export function usableUsdRate(usdToInr: unknown): number | null {
  const n = Number(usdToInr);
  return Number.isFinite(n) && n >= 50 && n <= 200 ? n : null;
}

/** Real cost in USD of what was used. */
export function notesCostUsd(
  p: NotesPricingSettings,
  speechSeconds: number,
  inputTokens: number,
  outputTokens: number,
): number {
  const sec = Math.max(0, Number(speechSeconds) || 0);
  const inp = Math.max(0, Number(inputTokens) || 0);
  const out = Math.max(0, Number(outputTokens) || 0);
  return (sec / 60) * p.sttUsdPerMin + (inp / 1e6) * p.inputUsdPer1M + (out / 1e6) * p.outputUsdPer1M;
}

/** What the user pays, in ₹ (cost × dollar rate × bank markup × 1.5), or null with no usable rate. */
export function notesChargeInr(p: NotesPricingSettings, costUsd: number, usdToInr: unknown): number | null {
  const fx = usableUsdRate(usdToInr);
  if (fx === null) return null;
  return r2(Math.max(0, costUsd) * fx * p.fxMarkup * p.multiplier);
}

/**
 * The estimate shown before saying yes: about how much notes add for a
 * session of `minutes` minutes. Chat has no speech-to-text.
 */
export function notesEstimateInr(
  p: NotesPricingSettings,
  mode: "chat" | "audio" | "video",
  minutes: number,
  usdToInr: unknown,
): number | null {
  const speechSec = mode === "chat" ? 0 : Math.max(0, minutes) * 60 * ESTIMATE_SPEECH_SHARE;
  const cost = notesCostUsd(p, speechSec, ESTIMATE_SUMMARY_INPUT_TOKENS, ESTIMATE_SUMMARY_OUTPUT_TOKENS);
  const inr = notesChargeInr(p, cost, usdToInr);
  return inr === null ? null : Math.max(1, Math.round(inr));
}

/**
 * ₹ → bought minutes. The balance is counted in the companion's chat minutes
 * (₹ per minute = the session's locked chat rate). A free session (rate 0)
 * charges nothing. Never more than what is left.
 */
export function notesCreditFor(chargeInr: number, chatRatePaid: number, balanceLeft: number): number {
  const rate = Number(chatRatePaid);
  if (!Number.isFinite(rate) || rate <= 0) return 0;
  const want = Math.max(0, Number(chargeInr) || 0) / rate;
  const left = Math.max(0, Number(balanceLeft) || 0);
  return r2(Math.min(want, left));
}

/** Notes run only when BOTH people said yes. */
export function notesAgreed(s: { notes_user_ok?: unknown; notes_companion_ok?: unknown } | null | undefined): boolean {
  return s?.notes_user_ok === true && s?.notes_companion_ok === true;
}

/**
 * Seconds of speech the server accepts for one spoken turn: what the browser
 * says, but never more than 60 s (the recorder's longest turn) and never more
 * than the time since the call started.
 */
export const MAX_TURN_SECONDS = 60;
export function acceptedSpeechSeconds(claimed: unknown, sinceStartSec: number): number {
  const n = Number(claimed);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return +Math.min(n, MAX_TURN_SECONDS, Math.max(0, sinceStartSec)).toFixed(1);
}
