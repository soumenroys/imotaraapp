// #361 step 24: plain words for the token history (web /tokens now; the apps later). Words come from
// pageText/tokens (22 languages, step 25); English is the default. A reason we don't know yet ⇒ "Other" (never the
// raw code). Nothing here ever says what was said — only what kind of thing was used.

import TOKENS_EN from "@/lib/lang/pageText/tokens/en.json";

type T = typeof TOKENS_EN;

// Same as pageText fmt(), kept here so this file stays free of client-only imports.
const fmt = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (all, k: string) => v[k] ?? all);

const REASONS = [
  "chat_reply", "story_voice", "yoga_voice", "stars_question", "stars_reading", "mindset_insight",
  "connect_notes", "connect_translation", "connect_free_companion", "pack", "welcome", "old_credits",
  "old_credits_back", "refund", "family_return", "gift", "adjustment",
] as const;

/** English labels by reason code (kept for callers that have no page language, e.g. tests). */
export const TOKEN_REASON_LABEL: Record<string, string> = Object.fromEntries(
  REASONS.map((r) => [r, TOKENS_EN[`r_${r}` as keyof T]]),
);

export function tokenReasonLabel(reason: string, pack?: string | null, t: T = TOKENS_EN): string {
  if (reason === "pack" && pack) {
    const n = /(\d+)$/.exec(pack)?.[1];
    if (n) return fmt(t.packN, { n: Number(n).toLocaleString("en-IN") });
  }
  const key = `r_${reason}` as keyof T;
  return (REASONS as readonly string[]).includes(reason) ? t[key] : t.r_other;
}

/** "Today 14:02" / "Yesterday" / "31 Dec" — in the viewer's own time zone, month name in their language. */
export function tokenLineWhen(iso: string, now: Date = new Date(), t: T = TOKENS_EN, lang = "en"): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86_400_000);
  const hm = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (diff === 0) return fmt(t.today, { time: hm });
  if (diff === 1) return t.yesterday;
  let loc = lang === "en" ? "en-GB" : lang;
  try { Intl.DateTimeFormat(loc); } catch { loc = "en-GB"; }
  return d.toLocaleDateString(loc, { day: "numeric", month: "short" });
}

/** Rupees for a pack, and a rough US-dollar guide for visitors outside India (the web charges in rupees). */
export function packPrice(paise: number): string {
  return `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
}
export function packPriceGuide(paise: number, region: string | null | undefined, t: T = TOKENS_EN): string | null {
  if (!region || region.toUpperCase() === "IN") return null;
  const usd = paise / 100 / 85;
  return fmt(t.aboutUsd, { n: usd < 10 ? usd.toFixed(2) : String(Math.round(usd)) });
}
