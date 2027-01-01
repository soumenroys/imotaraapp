// src/lib/imotara/generatedExtras.ts
//
// #361 Phase 3 step 19 (1 Jan 2027): the companion letter, growth arc and year in review are made
// automatically (no button), so they never cost tokens or free replies — plan B2: "free, but limited":
// a letter once a week, an arc once a month, a year review once a year, per person (server-side).
// Only with the tokens switch on; with it off they stay ordinary replies, exactly as before.

export type GeneratedExtra = "letter" | "arc" | "yearReview";

const DAY = 86_400;
export const GENERATED_WINDOW_SECONDS: Record<GeneratedExtra, number> = {
  letter: 7 * DAY,
  arc: 30 * DAY,
  yearReview: 365 * DAY,
};

/** Which automatic extra this request makes: the web's flags (isLetterMode / isArcMode / isYearReviewMode)
 *  or the newer generatedMode field (phones/TV, once updated). null ⇒ an ordinary reply. */
export function generatedExtraOf(body: unknown): GeneratedExtra | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  if (b.generatedMode === "letter" || b.isLetterMode === true) return "letter";
  if (b.generatedMode === "arc" || b.isArcMode === true) return "arc";
  if (b.generatedMode === "yearReview" || b.isYearReviewMode === true) return "yearReview";
  return null;
}

/** Bucket name for the once-per-window count (lib/imotara/ipRateLimit.ts, fixed window per person). */
export const generatedBucket = (g: GeneratedExtra) => `gen-${g}`;
