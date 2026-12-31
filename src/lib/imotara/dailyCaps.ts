/**
 * #361 tokens, Phase 1 step 8 (31 Dec 2026): per-PERSON daily caps on free extras that cost us money
 * and had none (only per-minute limits, or nothing). Generous on purpose — far above what a person
 * uses — so they stop scripted or runaway use without touching normal use. No price change.
 *
 * Already capped before this (left as they are): free natural voice 15 a day (/api/tts),
 * microphone 20 a day (/api/voice/transcribe), settings search 30 a day (/api/settings-search).
 * Not capped on purpose: birthplace map tiles (OpenStreetMap through our server, CDN-cached, no cost);
 * the satellite view has its own Google key limit (3,000 a day).
 *
 * Counted in the same locked table as every rate limit (check_bucketed_rate_limit), keyed by the
 * person ("u:<id>"), never by address; a 24-hour window. Fail-open like every rate check.
 */
import { checkPersistentIpRateLimit } from "@/lib/imotara/ipRateLimit";

export const DAILY_CAPS = {
  /** History "mindset insight" — one paid model call each. */
  mindset: 20,
  /** Your stars: a NEW reading written (cached readings are free and never counted). */
  astroReadingWrite: 30,
  /** Connect: tap-to-translate one message. */
  connectTranslate: 200,
  /** Voice: the script helper (romanised text ⇒ native script for the voice). */
  transliterate: 300,
} as const;

export type DailyCap = keyof typeof DAILY_CAPS;

export function withinPersonDailyCap(cap: DailyCap, userId: string): Promise<boolean> {
  return checkPersistentIpRateLimit(`day-${cap}`, `u:${userId}`, DAILY_CAPS[cap], 86_400);
}
