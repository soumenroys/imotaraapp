// src/lib/imotara/replyRhythm.ts
//
// #254 (owner, 13 Dec 2026): "the first answers are short, then very long answers come
// continuously — mix short and long." Measured in his test (labels only): 49, 245, then
// 554–818 characters on every turn. Cause: once a conversation counts as "deep", EVERY
// reply is told 3–5 sentences + an insight or story, so nothing short ever comes back.
//
// Rule, in CODE (a prompt "sometimes be short" is ignored — see the #17 / mythMinTurns trap):
// when the last TWO replies were both long, this one is short — the same steps and the same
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

/** The last two replies were both long ⇒ this one should be short. */
export function shortTurnDue(assistantTexts: readonly string[]): boolean {
  if (assistantTexts.length < 2) return false;
  const [a, b] = assistantTexts.slice(-2);
  return isLongReply(a) && isLongReply(b);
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
  "- Your last two replies were long. Answer this one briefly, the way a caring person sometimes just says the one thing that matters.",
  "- Follow exactly the same steps and the same tool choice as above — just in the fewest words. If a tool fits, offer it in ONE short sentence.",
  "- Do NOT tell any story, myth, parable or anecdote, and do NOT share any quote in this reply.",
  "- At most 2 sentences in total. Still specific to what they said — never generic.",
].join("\n");
