// replyFirstTurn — owner 25 Dec 2026 ("first reply + gender fix"), two problems the 25 Dec blind review found.
//
// 1. SHORT FIRST MESSAGE ANSWERED WITH A HELLO (switch IMOTARA_REPLY_FIRST_TURN). "שוב רבתי עם אמא" (fought with mom
//    again) ⇒ "היי, מה שלומך היום?". Same in ru, ar, id, mr, ta, te, kn, ml (our own test chats, 25 Dec): a message of
//    ≤5 words with no word from the emotion list counts as a casual hello (route isLightCasual), and the casual rule
//    then says "do NOT reference the situation — there is no situation yet". Fix: the everyday mood phrases
//    (replyKnow.moodPhrase) also end casual mode, and the casual rule + a final-check line say: if the short message
//    tells you something that happened or a feeling, answer THAT. A real "hi" still gets a short hello back.
//
// 2. MASCULINE WORDS FOR A WOMAN BEFORE HER GENDER IS KNOWN (switch IMOTARA_REPLY_GENDER_NEUTRAL). "briguei com a
//    minha mãe de novo" ⇒ "deve estar te deixando meio cansado"; Urdu "آپ خود الگ پلان بنا رہے ہوں" before she wrote
//    "تھک گئی ہوں". Once her own words show it, the gender line (replyRound2.userGenderLine) already works. The
//    "gender not given — prefer neutral phrasing" rule sits mid-prompt, where it is drowned (trap 18 Dec #266), so a
//    short final-check line with a neutral example in that language.
// Both: only languages in the tested list (replyQualityLangOk); off ⇒ prompt exactly as before.

import { replyQualityLangOk } from "@/lib/imotara/replyRound2";

type Env = Record<string, string | undefined>;
const on = (env: Env, k: string) => String(env[k] ?? "").trim().toLowerCase() === "on";
const code = (lang: string | null | undefined) => String(lang ?? "").trim().toLowerCase().split("-")[0] || "en";
export const isFirstTurnFixOn = (env: Env = process.env) => on(env, "IMOTARA_REPLY_FIRST_TURN");
export const isGenderNeutralOn = (env: Env = process.env) => on(env, "IMOTARA_REPLY_GENDER_NEUTRAL");
export const firstTurnFixOk = (lang: string | null | undefined, env: Env = process.env) => isFirstTurnFixOn(env) && replyQualityLangOk(lang, env);
export const genderNeutralOk = (lang: string | null | undefined, env: Env = process.env) => isGenderNeutralOn(env) && replyQualityLangOk(lang, env);

/** Replaces the old casual-chat rule when the switch is on (the old one forbade referencing the situation). */
export const CASUAL_CHAT_RULE_FIXED = [
  "SHORT MESSAGE MODE: the user's message is short.",
  "If it is only a greeting or a light opener (hi, hello, what's up, good morning), say hello back warmly, like a friend, and invite them to share whatever is on their mind — 1 sentence, no deep reflections, no story, no quote.",
  "But if the short message tells you something that happened or how they feel (a fight, bad news, a loss, a worry, being tired or fed up), it is NOT a greeting: answer exactly that, warmly, in 1–2 short sentences, and ask one gentle question about it. Never answer it with only a hello.",
].join("\n");

/** Final-check line (just before "Now write") while the short-message mode is on. */
export const FIRST_TURN_FINAL_LINE =
  "SHORT MESSAGE: if it says what happened or how they feel, reply to THAT (1–2 warm sentences + one gentle question about it) — never only a greeting.";

// The languages where words about "you" show gender. bn, ta, te, kn, ml, or, zh, ja, id, de (2nd person) hide it.
// NOT ar / he: every "you" verb there shows gender, so "neutral" came out as slash forms (25 Dec test: את/ה מרגיש/ה,
// even after she wrote אני אוהבת) — they keep the old mid-prompt rule + the gender line once her words show it.
// Each example: a neutral way to say "you must be tired", the commonest slip.
const NEUTRAL_EXAMPLE: Readonly<Record<string, string>> = {
  hi: "'ये सच में थका देने वाला होगा' — not 'तुम थक गए होगे / थक गई होगी'",
  mr: "'हे खरंच थकवणारं असेल' — not 'तुम्ही थकला असाल / थकल्या असाल'",
  pa: "'ਇਹ ਸੱਚੀਂ ਬਹੁਤ ਥਕਾਉਣ ਵਾਲਾ ਹੋਊ' — not 'ਤੁਸੀਂ ਥੱਕ ਗਏ ਹੋਵੋਗੇ / ਥੱਕ ਗਈਆਂ ਹੋਵੋਗੀਆਂ'",
  ur: "'یہ واقعی تھکا دینے والا ہوگا' — not 'آپ تھک گئے ہوں گے / تھک گئی ہوں گی'",
  gu: "'આ ખરેખર થકવી નાખે એવું હશે' — not 'તમે થાકી ગયા હશો / ગયાં હશો'",
  fr: "'ça doit être épuisant' — not 'tu dois être épuisé(e)'",
  es: "'debe ser agotador' — not 'debes estar cansado/cansada'",
  pt: "'deve estar sendo cansativo pra você' — not 'você deve estar cansado/cansada'",
  ru: "'тебе, наверное, очень тяжело' — not 'ты, наверное, устал/устала'",
};
/** Final-check line when neither the profile nor the person's own words show their gender ("" if the language hides it). */
export function genderNeutralLine(lang: string | null | undefined): string {
  const ex = NEUTRAL_EXAMPLE[code(lang)];
  if (!ex) return "";
  return `THEIR GENDER IS NOT KNOWN YET: no word about them that shows gender — say it neutrally (${ex}); no slash forms. Once their own words show it, follow that.`;
}
