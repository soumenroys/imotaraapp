import type { SpokenStage } from "@/lib/imotara/spokenOpening";

/**
 * ⏱️ #231 + #229 (10 Dec 2026): the one line per reply that /api/chat-reply logs.
 * COUNTS ONLY — never the words, never who. #229 adds whether the message was spoken,
 * which short-reply stage applied, and the reply's length in characters, so the
 * live effect of short spoken openings can be read from the logs.
 */
export function formatReplyTimingLine(
  path: "stream" | "json",
  t: { start: number; model: number; first: number; end: number },
  usage?: { promptTokens: number; cachedTokens: number } | null,
  extra?: { spoken?: boolean; stage?: SpokenStage | null; replyChars?: number; checks?: CheckTimings | null; shortTurn?: boolean; sw?: readonly string[] } | null,
): string {
  return (
    `[chat-reply] timing path=${path} before_model_ms=${t.model - t.start}` +
    (t.first ? ` first_word_ms=${t.first - t.start}` : "") +
    ` total_ms=${t.end - t.start}` +
    (usage ? ` prompt_tokens=${usage.promptTokens} cached_tokens=${usage.cachedTokens}` : "") +
    (extra
      ? ` spoken=${extra.spoken ? 1 : 0} spoken_stage=${extra.stage ?? "none"}` +
        (typeof extra.replyChars === "number" ? ` reply_chars=${extra.replyChars}` : "") +
        (extra.shortTurn ? " short_turn=1" : "") + // #254: counts only
        (extra.sw && extra.sw.length ? ` sw=${extra.sw.join(",")}` : "") // #295: which switches shaped this reply
      : "") +
    formatCheckTimings(extra?.checks)
  );
}

/**
 * ⏱️ #231 A (owner, 10 Dec 2026): how long each before-reply check took, in ms — numbers only.
 * ratelimit = the per-IP limit · auth = the sign-in check · quota = plan + today's count ·
 * second_round = the extra name/quota read a cookie sign-in needs. Read for a week, then the
 * slowest is fixed with proof. A check that did not run (or has not finished) is left out.
 */
export type CheckTimings = { ratelimitMs?: number; authMs?: number; quotaMs?: number; secondRoundMs?: number };

function formatCheckTimings(c?: CheckTimings | null): string {
  if (!c) return "";
  const n = (k: string, v?: number) => (typeof v === "number" && Number.isFinite(v) ? ` ${k}=${Math.max(0, Math.round(v))}` : "");
  return n("ratelimit_ms", c.ratelimitMs) + n("auth_ms", c.authMs) + n("quota_ms", c.quotaMs) + n("second_round_ms", c.secondRoundMs);
}

/** Notes how long `p` took into `done` — the SAME promise is returned, so callers await exactly what they did before. */
export function timedCheck<T>(p: Promise<T>, done: (ms: number) => void): Promise<T> {
  const t0 = Date.now();
  p.then(() => done(Date.now() - t0), () => done(Date.now() - t0));
  return p;
}

/**
 * #295 (owner, 26 Dec 2026): which reply-quality switches actually shaped THIS reply — names only, never the
 * words, never who. Lets the logs count, per switch, how many live replies it touched. Fixed order, only the
 * known names (a typo cannot leak anything else into the line).
 */
export const SWITCH_TAGS = [
  "variety", "finish", "first_turn", "story_fit", "story_hard", "quality", "round2", "natural2", "ar_dialect", "roman2", "safe_fix",
] as const;
export type SwitchTag = (typeof SWITCH_TAGS)[number];

export function switchTags(flags: Partial<Record<SwitchTag, boolean>>): SwitchTag[] {
  return SWITCH_TAGS.filter((k) => flags[k] === true);
}
