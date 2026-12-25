// 25 Dec night (owner chose "Build both + test"). Live baseline, 12 replies:
//  ① app set to English + Banglish / Hinglish typing ⇒ the reply came in ENGLISH 6/6 — the language comes only from
//    the app setting, so "ami aaj khub tired" was answered "Oh, that sounds really draining…".
//  ② app set to bn / hi ⇒ romanised reply, but Bengali used তুই (tui … re, nibi, korish na) though the person never did,
//    switched levels inside the chat, opened "samajh sakta hoon" twice (our own example taught it), 1–2 sentences only.
// Everything here is behind IMOTARA_REPLY_ROMAN2 (off ⇒ "" / null ⇒ the route is exactly as before).
type Env = Record<string, string | undefined>;
export const isRoman2On = (env: Env = process.env) => (env.IMOTARA_REPLY_ROMAN2 ?? "").trim().toLowerCase() === "on";

// Words that are sure signs of the language in Latin letters — none of them an English word (no "to", "me", "hi",
// "is", "na", "bat", "main" — "main" is also English). Counted as whole words, case ignored.
const BN = /\b(?:ami|amar|amake|tumi|tomar|tomake|achi|achhi|ache|achhe|korchi|korchhi|korbo|korcho|korchho|koro|bhalo|valo|lagche|lagchhe|laglo|lagche|kichui|kichu|keno|kemon|hobe|hoye|hoyeche|hoyechhe|bujhte|bujhchi|parchi|parchhi|parbo|khub|ekta|ekhon|ekhono|shob|sob|sobai|sobar|kotha|bolbo|bolo|bollo|jabo|jete|abar|samne|shamne|kharap|mon|moner)\b/gi;
const HI = /\b(?:hai|hain|hoon|hun|nahi|nahin|kya|kyun|kyu|raha|rahi|rahe|tha|thi|the|mujhe|mujhko|mera|meri|mere|tumhe|tumhara|tumhari|bahut|bohot|accha|acha|achha|lag|lagta|lagti|laga|kuch|karun|karu|karna|kaise|mein|nhi|yaar|samajh|thaka|thaki|daanta|bura|phir|fir|jaana|jana)\b/gi;
// ambiguous between the two (aaj, kal, kya…) are kept in one list only; "the" is English — only counted in HI when
// another sure Hindi word is there too (handled by the 2-word minimum below and the English gate).
const ENGLISH_GATE = /\b(?:I'm|I've|I'll|don't|doesn't|didn't|can't|won't|isn't|aren't|wasn't|because|although|however|everything|something|nothing|anything|feel|feeling|really|today|tomorrow)\b/gi;

const count = (re: RegExp, s: string) => (s.match(re) ?? []).length;

/**
 * App set to English: is this message clearly romanised Bengali or Hindi? Two sure words at least, a clear lead over
 * the other language, mostly Latin letters, and not an English sentence with a borrowed word ("I'm so tired yaar").
 */
export function romanLangForEnglishApp(message: string, env: Env = process.env): "bn" | "hi" | null {
  if (!isRoman2On(env) || !message) return null;
  const letters = (message.match(/\p{L}/gu) ?? []).length;
  const latin = (message.match(/[a-zA-Z]/g) ?? []).length;
  if (letters < 8 || latin / letters < 0.9) return null;
  // "the" counts for neither side here
  const s = message.replace(/\bthe\b/gi, " ");
  const b = count(BN, s), h = count(HI, s), en = count(ENGLISH_GATE, s);
  const words = (s.match(/[a-zA-Z']+/g) ?? []).length;
  if (en >= 2 || en * 3 > words) return null;
  if (b >= 2 && b >= 2 * h && b * 4 >= words) return "bn";
  if (h >= 2 && h >= 2 * b && h * 4 >= words) return "hi";
  return null;
}

/** Better examples (no "I understand" opener — 25 Dec baseline). Only the languages fixed tonight; others keep theirs. */
export const ROMAN2_EXAMPLES: Readonly<Record<string, string>> = {
  // 25 Dec rerun lesson: an example about the test's own topic (boss scolding) was copied word for word ⇒ examples
  // are about other, everyday things — they show the FORM (romanised, casual, warm), never content to reuse.
  bn: "e.g. 'ish, raat e ghum na hole porer din ta emni bhari lage. kal raat koto ghonta ghumote parle?' (form only — NOT Bengali script; NOT English)",
  hi: "e.g. 'arre, poori raat neend na aaye toh agla din waise hi bhaari lagta hai. kal raat kitna so paaye?' (form only — NOT Devanagari; NOT English)",
  kn: "e.g. 'ayyo, raatri nidde barlilla andre mardina full bhaara anisutte. ninne raatri eshtu hottu malagidri?' (form only — NOT Kannada script; NOT English)",
  or: "e.g. 'aare, raati re nida na hele pura dina bhari laage. kali raati kete ghanta soi paarila?' (form only — NOT Odia script; NOT English)",
  ml: "e.g. 'ayyo, raathri urakkam kittiyillenkil pittennu muzhuvan bhaaram aayirikkum. innale ethra neram urangi?' (form only — NOT Malayalam script; NOT English)",
};

const BN_TUI = /\b(?:tui|tor|toke|tora|toder|bol|kor|kis|korish|bolish)\b/i;
const HI_TU = /\b(?:tu|tera|teri|tere|tujhe|tujhse)\b/i;
const HI_AAP = /\b(?:aap|aapka|aapki|aapko|aapse)\b/i;

/** The "you" level line for romanised bn / hi: start tumi / tum, mirror what the person uses, never mix. */
export function roman2LevelLine(lang: string, userTexts: readonly string[]): string {
  const all = userTexts.join(" ");
  if (lang === "bn") return BN_TUI.test(all)
    ? "ADDRESS: the person uses tui — mirror it all through (tui / tor / toke; bol, kor), never switch to tumi inside the reply."
    : "ADDRESS: tumi all through (tumi / tomar / tomake; verbs koro, bolo, nao, korcho) — never tui / tor / toke / -ish / -bi / 're', the person has not used them.";
  if (lang === "hi") return HI_AAP.test(all)
    ? "ADDRESS: the person uses aap — reply with aap all through (aap / aapka / aapko; kijiye, bataiye)."
    : HI_TU.test(all)
      ? "ADDRESS: the person uses tu — mirror it all through (tu / tera / tujhe), never switch inside the reply."
      : "ADDRESS: tum all through (tum / tumhara / tumhe; karo, batao) — never tu / tera / tujhe.";
  return "";
}

export const ROMAN2_LENGTH_LINE = "Usually 2–3 short sentences, like a close friend texting back; one gentle question at the end when it fits (not every time). Always finish your last sentence.";

export function roman2FinalCheck(langName: string, lang: string, userTexts: readonly string[]): string {
  const level = roman2LevelLine(lang, userTexts);
  return [
    `FINAL CHECK before you write: romanised ${langName} only — the everyday words people really type in chats, never an English sentence and never native script.`,
    "Do not open with 'I understand' in any form (samajh sakta hoon / ami bujhte parchi / naan purinjukkiren …) — react to what they said instead.",
    // 25 Dec re-run: "ageo to kichu din eta niye chinta korechile" — a past the person never told. The main prompt has
    // this rule (HONEST_NOW); this short prompt did not.
    "Only what they told you in THIS chat — never say they felt this before, on earlier days or in past chats, unless they said so.",
    level,
  ].filter(Boolean).join("\n");
}
