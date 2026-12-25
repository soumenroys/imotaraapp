// src/lib/imotara/scriptSlip.ts
// #197 (owner, 28 Nov 2026): a reply in a non-Latin script now and then carries a word in English
// letters ("syllabus", "Perform", "If you want to") or a stray character from another writing system
// (Chinese in Tamil, Arabic in Gujarati). ~1 reply in 16 in the weaker languages, in the live version
// too. A prompt rule did not help (5/80 → 5/80), so the FINISHED reply is checked and, only when
// something is flagged, the flagged words alone are repaired — and the repair is used only if
// nothing else in the reply changed. ⇒ Reports/Design_197_Script_Slip_Check_and_Repair_28Nov2026.md
//
// ⛔ Never on a crisis reply, never when the person themselves wrote English letters (their mix is
//    theirs), never on a romanized chat, never on Latin-script languages.
// ⛔ The reply's words are never rewritten beyond the flagged ones: acceptRepair() refuses anything else.

type ScriptGroup = { name: string; re: RegExp };
/** latin: false ⇒ English-letter words are not slips (the person mixes English themselves). Default true. */
export type SlipOpts = { latin?: boolean };

/** The writing systems a reply can be in. Devanagari covers Hindi + Marathi; Arabic covers Urdu + Arabic. */
const GROUPS: ScriptGroup[] = [
  { name: "Devanagari", re: /[ऀ-ॿ]/ },
  { name: "Bengali", re: /[ঀ-৿]/ },
  { name: "Gurmukhi", re: /[਀-੿]/ },
  { name: "Gujarati", re: /[઀-૿]/ },
  { name: "Odia", re: /[଀-୿]/ },
  { name: "Tamil", re: /[஀-௿]/ },
  { name: "Telugu", re: /[ఀ-౿]/ },
  { name: "Kannada", re: /[ಀ-೿]/ },
  { name: "Malayalam", re: /[ഀ-ൿ]/ },
  { name: "Arabic", re: /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/ },
  { name: "Hebrew", re: /[֐-׿]/ },
  { name: "Cyrillic", re: /[Ѐ-ӿ]/ },
  // Chinese and Japanese share Han characters; Japanese adds kana. One group, so neither flags the other.
  { name: "CJK", re: /[぀-ヿ㐀-䶿一-鿿豈-﫿ｦ-ﾟ]/ },
];

/** Danda and double danda — used by Bengali, Odia, Gurmukhi and others, though they live in the Devanagari block. */
const SHARED_MARKS = /[।॥]/;

/** Latin words that may appear in any reply. */
const LATIN_ALLOWED = new Set(["imotara", "tele-manas", "icall", "kiran", "vandrevala", "findahelpline", "ok"]);

function groupOf(ch: string): ScriptGroup | null {
  if (SHARED_MARKS.test(ch)) return null;
  for (const g of GROUPS) if (g.re.test(ch)) return g;
  return null;
}

/** The reply's own script, when one clearly dominates (≥ 60% of its letters and vowel signs). */
export function dominantScript(text: string): ScriptGroup | null {
  const counts = new Map<string, number>();
  let letters = 0;
  for (const ch of text) {
    // Letters AND combining marks: Indic vowel signs are marks, and without them a short
    // Devanagari or Kannada reply would look less "own-script" than it is.
    if (!/[\p{L}\p{M}]/u.test(ch)) continue;
    letters++;
    const g = groupOf(ch);
    if (g) counts.set(g.name, (counts.get(g.name) ?? 0) + 1);
  }
  if (letters < 8) return null;
  let best: string | null = null;
  let n = 0;
  for (const [k, v] of counts) if (v > n) { best = k; n = v; }
  if (!best || n / letters < 0.6) return null;
  return GROUPS.find((g) => g.name === best) ?? null;
}

/**
 * The flagged pieces of a reply: words in Latin letters (not allowed names, links, or anything with
 * digits) and runs of letters from another writing system. Empty when the reply has no clear own
 * script — then nothing is ever touched.
 */
export function findScriptSlips(text: string, opts: SlipOpts = {}): string[] {
  const own = dominantScript(text);
  if (!own) return [];
  const found: Array<{ at: number; s: string }> = [];
  // Latin words (and phrases: consecutive Latin words are one slip) — skipped when the person mixes
  // English letters themselves (opts.latin false): their mix is theirs, the reply may echo it.
  if (opts.latin !== false) for (const m of text.matchAll(/[A-Za-z][A-Za-z'’-]*(?:\s+[A-Za-z][A-Za-z'’-]*)*/g)) {
    const phrase = m[0];
    const at = m.index ?? 0;
    const around = text.slice(Math.max(0, at - 8), at + phrase.length + 8);
    if (/https?:\/\/|www\.|\.(com|org|in|net)\b|@/i.test(around)) continue; // links, emails
    const words = phrase.toLowerCase().split(/\s+/);
    if (words.every((w) => LATIN_ALLOWED.has(w.replace(/[’']s$/, "")))) continue;
    found.push({ at, s: phrase });
  }
  // Runs of letters from another script
  let run = "";
  let runAt = 0;
  let i = 0;
  for (const ch of text) {
    // Any letter that is not Latin (handled above) and not the reply's own script — including scripts
    // none of our languages use (28 Nov test: Thai "บ้าน" inside a Gujarati reply).
    // Modifier letters (ʼ ˈ ʻ, U+02B0–U+02FF) are apostrophe/stress marks, not another script (25 Dec: "ʼ" in Tamil).
    const isLetter = /\p{L}/u.test(ch) && !/[A-Za-z\u02B0-\u02FF]/.test(ch);
    const g = isLetter ? groupOf(ch) : null;
    if (isLetter && !SHARED_MARKS.test(ch) && (g === null || g.name !== own.name)) { if (!run) runAt = i; run += ch; }
    else if (run && /\p{M}/u.test(ch)) run += ch; // a mark belongs to the letter before it (Thai tone marks)
    else { if (run) found.push({ at: runAt, s: run }); run = ""; }
    i += ch.length;
  }
  if (run) found.push({ at: runAt, s: run });
  // In reading order — acceptRepair() walks the original from left to right.
  return found.sort((a, b) => a.at - b.at).map((f) => f.s);
}

/**
 * 25 Dec 2026 (owner: catch wrong letters): which check runs. "all" = English-letter words AND letters
 * of another writing system · "otherScripts" = the person wrote English letters themselves, so their
 * English words are left alone, but Chinese / Cyrillic / Arabic / Thai… letters inside, say, a Telugu
 * reply are still caught — they are never right. Before, ANY English letter in the message switched
 * the whole check off, and people mix "exam", "birthday", "syllabus" into almost every chat
 * (25 Dec stage-2 test: 11 replies with such letters in gu/kn/ml/te, none caught).
 * "off" = crisis, romanized chat, or no clear own script.
 */
export function scriptCheckMode(input: { reply: string; lastUserMsg: string; crisis: boolean; romanizedInput: boolean }): "off" | "all" | "otherScripts" {
  if (input.crisis || input.romanizedInput) return "off";
  if (dominantScript(input.reply) === null) return "off";
  return /[A-Za-z]/.test(input.lastUserMsg) ? "otherScripts" : "all";
}

/** Check at all? Only a reply in its own script, to someone who wrote no English letters, never in a crisis. */
export function shouldCheckScript(input: { reply: string; lastUserMsg: string; crisis: boolean; romanizedInput: boolean }): boolean {
  if (input.crisis || input.romanizedInput) return false;
  if (/[A-Za-z]/.test(input.lastUserMsg)) return false;
  return dominantScript(input.reply) !== null;
}

export function repairInstruction(reply: string, slips: string[], opts: SlipOpts = {}): { system: string; user: string } {
  const script = dominantScript(reply)?.name ?? "the reply's own";
  return {
    system:
      `You correct one problem in a short message written in ${script} script. ` +
      `A few words in it are written in English letters or in another writing system. ` +
      `Replace ONLY those words with natural wording in the message's own language and ${script} script — a native word, or a commonly borrowed word written in ${script} script the way people normally write it. ` +
      `Do not change, add, remove or reorder anything else: keep every other word, every punctuation mark and every line break exactly as it is. ` +
      (opts.latin === false ? `Words in English letters that are not in the list stay exactly as they are. ` : ``) +
      `Return only the full corrected message, nothing else.`,
    user: `Words to replace: ${slips.map((s) => `"${s}"`).join(", ")}\n\nMessage:\n${reply}`,
  };
}

/**
 * Use the repair only if it is safe: every flagged piece is gone, no new slip appeared, the length is
 * within ±10%, and every untouched stretch of the original is still there, in order.
 */
export function acceptRepair(original: string, repaired: string, slips: string[], opts: SlipOpts = {}): boolean {
  const r = repaired.trim();
  if (!r || slips.length === 0) return false;
  if (findScriptSlips(r, opts).length > 0) return false;
  const ratio = r.length / original.trim().length;
  // 1.15: a 2-letter Chinese slip often becomes a longer native word (25 Dec: 特别గా → ప్రత్యేకంగా).
  if (ratio < 0.9 || ratio > 1.15) return false;
  // Split the original at the flagged pieces; each remaining stretch must survive word for word, in order.
  let rest = original;
  const segments: string[] = [];
  for (const s of slips) {
    const i = rest.indexOf(s);
    if (i < 0) return false;
    segments.push(rest.slice(0, i));
    rest = rest.slice(i + s.length);
  }
  segments.push(rest);
  let from = 0;
  for (let k = 0; k < segments.length; k++) {
    let seg = segments[k];
    // 25 Dec 2026: a slip often sits INSIDE a word ("特别గా", "вещುಗಳು"); the repair rightly rewrites that
    // whole word, so only the word holding the slip may change — every other word must survive as is.
    if (k > 0) seg = seg.replace(/^\S*/u, "");
    if (k < segments.length - 1) seg = seg.replace(/\S*$/u, "");
    const core = seg.trim();
    if (core.length < 2) continue;
    const at = r.indexOf(core, from);
    if (at < 0) return false;
    from = at + core.length;
  }
  return true;
}
