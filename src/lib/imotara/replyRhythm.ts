// src/lib/imotara/replyRhythm.ts
//
// #254 (owner, 13 Dec 2026): "the first answers are short, then very long answers come
// continuously — mix short and long." Measured in his test (labels only): 49, 245, then
// 554–818 characters on every turn. Cause: once a conversation counts as "deep", EVERY
// reply is told 3–5 sentences + an insight or story, so nothing short ever comes back.
//
// Rule, in CODE (a prompt "sometimes be short" is ignored — see the #17 / mythMinTurns trap):
// owner 18 Dec: "not mathematical (two long, one short) — mix it RANDOMLY". The longer the run
// of long replies, the likelier a short one: 1 long ⇒ 20 %, 2 ⇒ 45 %, 3 ⇒ 75 %, 4+ ⇒ always.
// Never two short in a row. The draw is seeded by the conversation (same chat + same turn ⇒
// same answer, so a retry does not flip it). A short reply = the same steps and the same
// tool, said in 1–2 sentences, and no story. Then the normal length returns.
//
// 🔑 OFF unless IMOTARA_REPLY_RHYTHM === "on". Off ⇒ the prompt is byte-identical.
// ⛔ Never on a crisis turn, a goodbye, light chat or the spoken opening (#229 already short).
// ⛔ LENGTH + STORY only — never which therapeutic tool, never the order of the steps.
// ⛔ The token limit is not lowered (a lower one cuts replies mid-sentence).

export function isReplyRhythmOn(env: Record<string, string | undefined> = process.env): boolean {
  return (env.IMOTARA_REPLY_RHYTHM ?? "").trim().toLowerCase() === "on";
}

/** Sentence ends in every script we speak (Latin, Indic danda, Arabic/Urdu, CJK). */
const SENTENCE_END = /[.!?।॥۔؟。！？]+/u;

/** Sentences with at least one letter (a lone emoji or number is not a sentence). */
export function sentenceCount(text: string): number {
  return String(text ?? "")
    .split(SENTENCE_END)
    .filter((s) => /\p{L}/u.test(s)).length;
}

const CJK = /[぀-ヿ㐀-鿿豈-﫿]/;

/**
 * A long reply: 4+ sentences, or a lot of text. CJK packs ~3× more meaning per character,
 * so its character bar is lower. (The owner's long replies were 554–818 chars.)
 */
export function isLongReply(text: string): boolean {
  const t = String(text ?? "").trim();
  if (!t) return false;
  const charBar = CJK.test(t) ? 160 : 450;
  return sentenceCount(t) >= 4 || [...t].length >= charBar;
}

/** How many replies in a row, counted from the latest, were long. */
export function longRunLength(assistantTexts: readonly string[], isLong: (t: string) => boolean = isLongReply): number {
  let n = 0;
  for (let i = assistantTexts.length - 1; i >= 0 && isLong(assistantTexts[i]); i--) n++;
  return n;
}

/** Chance of a short reply after `run` long ones in a row (owner 18 Dec: random, not fixed). */
export function shortTurnChance(run: number): number {
  return run <= 0 ? 0 : run === 1 ? 0.2 : run === 2 ? 0.45 : run === 3 ? 0.75 : 1;
}

/** A stable number in [0, 1) from a string (FNV-1a) — same chat and turn ⇒ same draw. */
export function seededUnit(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0) / 4294967296;
}

/**
 * Should this reply be short? Only after at least two replies, never right after a short
 * one; otherwise a seeded draw against the chance for the current run of long replies.
 */
export function shortTurnDue(assistantTexts: readonly string[], seed = "", isLong: (t: string) => boolean = isLongReply): boolean {
  if (assistantTexts.length < 2) return false;
  const run = longRunLength(assistantTexts, isLong);
  const chance = shortTurnChance(run);
  if (chance >= 1) return true;
  if (chance <= 0) return false;
  return seededUnit(`${seed}|${assistantTexts.length}|${String(assistantTexts[0] ?? "").slice(0, 80)}`) < chance;
}

/** Replaces the LENGTH line for this reply only. */
export const SHORT_TURN_LENGTH =
  "LENGTH: 1–2 sentences for this reply. Your last replies were long; a caring person also answers briefly sometimes. Say the one thing that matters most right now.";

/**
 * Placed at the END of the prompt (after the safety reminder), so it wins over the story /
 * quote / structure guidance above — but never over safety. Same wording pattern as the
 * proven spoken-opening note (#229).
 */
export const SHORT_TURN_NOTE = [
  "A SHORTER REPLY THIS TIME (this overrides only the LENGTH, STORY and QUOTE guidance above, for this reply; every safety rule above still wins):",
  "- Your recent replies were long. Answer this one briefly, the way a caring person sometimes just says the one thing that matters.",
  "- Follow exactly the same steps and the same tool choice as above — just in the fewest words. If a tool fits, offer it in ONE short sentence.",
  "- Do NOT tell any story, myth, parable or anecdote, and do NOT share any quote in this reply.",
  "- At most 2 sentences in total. Still specific to what they said — never generic.",
].join("\n");
