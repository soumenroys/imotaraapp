// src/lib/imotara/replyRound2.ts
//
// Owner 25 Dec 2026: "finish the reply-quality work — very carefully, quality must not drop. Sentences
// complete, real variation, never monotonous or 'prototyped'. Speak Bengali / Hindi / local languages like a
// normal person. Mix short and long replies. Ask the person what they enjoy / do in free time and talk
// about it (sports, current affairs …) so they engage more."
//
// Baseline (our own silent test chats, en + bn + hi, 3 chats × 8 turns, production switches ON) found:
//   1. INVENTED NOW — "did you see the last match?" ⇒ "I caught the highlights, Kohli pulled off a
//      masterclass" (en, bn, hi). The model has no news after its training and cannot watch anything.
//   2. STORIES FROM MEMORY — after the first story the checked list is empty ("tell none"), but the long
//      prompt still talks about myths, so the model told more from memory: 3 in one Hindi chat, Karna twice
//      in Bengali, and an INVENTED Draupadi line ("walking in the hills lightens life's burdens").
//   3. FORMULA — nearly every reply = name the feeling + a general "Sometimes …" truth + question/advice
//      ("Sometimes" / কখনও কখনও / कभी-कभी in most replies).
//   4. LENGTH — light chat got 3-sentence, 250–450-character replies every time; the short-reply rule
//      (replyRhythm) only counts 4+ sentences / 450+ characters as long, so it almost never fired.
//   5. NEVER CURIOUS about the person's own world (hobbies, team, films …).
//   6. তুমি ⇒ তুই — a quoted story line ("‘তুই ওদের মতো…’") in our own reply was read as how WE address
//      them (addressLevel.ts), so the next replies switched to তুই.
//
// 🔑 Every part has its OWN switch, OFF unless set to "on" ⇒ with all of them off the prompt is
// byte-identical. ⛔ Never on a crisis turn (the caller skips every line). ⛔ Crisis wording, the safety
// reminder, the therapeutic tool and its order are untouched — these lines only shape surface, length,
// honesty and curiosity. Placed at the very end (a mid-prompt rule is drowned — trap 18 Dec #266).

import { arabicDialect, AR_DIALECT_LINE } from "@/lib/imotara/arDialect";
import { storyTextRows } from "@/lib/imotara/storyTexts";
type Env = Record<string, string | undefined>;
import { S2_CRUTCH, S2_GENDER, S2_GENERAL_TRUTH, S2_INTIMATE, S2_PRONOUN_FIX, S2_QUESTION, S2_UNNATURAL } from "@/lib/imotara/replyStage2Data";
import { S3_CRUTCH, S3_GENDER, S3_GENERAL_TRUTH, S3_INTIMATE, S3_LANGS, S3_PRONOUN_FIX, S3_QUESTION, S3_UNNATURAL } from "@/lib/imotara/replyStage3Data";

const on = (env: Env, k: string) => (env[k] ?? "").trim().toLowerCase() === "on";
const code = (lang: string | null | undefined) => String(lang ?? "").trim().toLowerCase().split("-")[0] || "en";
/** Stage 3 (fr … id) not listed yet ⇒ every helper behaves exactly as before stage 3 (defence in depth: the route
 * only reaches them through gated paths anyway). */
const s3Off = (lang: string | null | undefined) => S3_LANGS.has(code(lang)) && !replyQualityLangOk(lang);

export const isArDialectOn = (env: Env = process.env) => on(env, "IMOTARA_REPLY_AR_DIALECT");
export const isHonestNowOn = (env: Env = process.env) => on(env, "IMOTARA_REPLY_HONEST_NOW");
export const isStoryOnceOn = (env: Env = process.env) => on(env, "IMOTARA_REPLY_STORY_ONCE");
export const isFreshShapeOn = (env: Env = process.env) => on(env, "IMOTARA_REPLY_FRESH");
export const isLightLengthOn = (env: Env = process.env) => on(env, "IMOTARA_REPLY_LIGHT_LENGTH");
export const isInterestsOn = (env: Env = process.env) => on(env, "IMOTARA_REPLY_INTERESTS");
export const isNatural2On = (env: Env = process.env) => on(env, "IMOTARA_REPLY_NATURAL2");

// ── 1. Honest about "now" ──────────────────────────────────────────────────────────────────────────────
export const HONEST_NOW_LINE = [
  "HONEST ABOUT NOW:",
  "- You cannot watch, read or follow anything: no matches, news, shows, weather or social media. Never say or hint that you saw, watched, read, heard about or followed something — not 'I caught the highlights', not 'yes, I heard', not 'the news is full of it' (bn 'শুনেছি', 'খবরে দেখছি'; hi 'सुना है', 'खबरें आ रही हैं').",
  "- Your knowledge of the world stops some time ago. Never state a score, result, date, record or any detail of a recent or current event, and never agree with details the person did not give.",
  "- When they bring one up, be genuinely curious about THEM: say simply that you couldn't follow it, and ask what happened, what they saw or how they felt about it. General, well-known background you are sure of (a player's style, a place, a tradition) is fine.",
].join("\n");

// ── 2. One story per chat — and never one from memory ─────────────────────────────────────────────────
export function storyOnceLine(lang: string | null | undefined): string {
  const myths = code(lang) === "bn" ? "মহাভারত, রামায়ণ, পুরাণ" : code(lang) === "hi" ? "महाभारत, रामायण, पुराण" : "Mahabharata, Ramayana, Puranas";
  return `NO STORY IN THIS REPLY: there is no checked story for this reply (or one was already shared in this conversation). Do not tell, retell or mention ANY story, myth, epic episode (${myths} …), parable, Jataka tale, doha, scripture verse or famous quote — not even a different one, and never one you remember yourself. Talk plainly, in your own everyday words, about what the person said.`;
}

/** Did an earlier reply in this chat tell one of the CHECKED stories (in this language or English)?
 * replyVariety's name markers miss ~1 in 3 checked stories once they are told outside English (25 Dec scan:
 * 959 of 2,614 rows — e.g. the Japanese bamboo story in Hindi), so a second story could be offered. This
 * matches the checked text itself: 4+ shared word-triples (CJK: 6-character runs) with one checked row
 * (25 Dec test replies: real stories shared 4–80, ordinary replies at most 3 — "क्या होने वाला है"). */
const SOURCE_GRAMS = new Map<string, Set<string>[]>();
export function toldCheckedStoryText(texts: readonly string[], lang: string | null | undefined): boolean {
  const l = code(lang);
  const rows = storyTextRows(l);
  const cjk = l === "zh" || l === "ja";
  const grams = (t: string): Set<string> => {
    const norm = String(t ?? "").toLowerCase().normalize("NFC").replace(/[^\p{L}\p{M}\p{N}\s]+/gu, " ");
    const out = new Set<string>();
    if (cjk) { const c = norm.replace(/\s+/g, ""); for (let i = 0; i + 6 <= c.length; i++) out.add(c.slice(i, i + 6)); return out; }
    const w = norm.split(/\s+/).filter(Boolean);
    for (let i = 0; i + 3 <= w.length; i++) out.add(w.slice(i, i + 3).join(" "));
    return out;
  };
  const said = texts.map(grams).filter((g) => g.size > 0);
  if (!said.length) return false;
  const key = rows.length ? l : "en";
  let sources = SOURCE_GRAMS.get(key);
  if (!sources) {
    sources = (rows.length ? rows.flatMap(([en, native]) => [native, en]) : storyTextRows("hi").map(([en]) => en)).map(grams);
    SOURCE_GRAMS.set(key, sources);
  }
  for (const g of sources) {
    for (const s of said) { let n = 0; for (const x of g) if (s.has(x) && ++n >= 4) return true; }
  }
  return false;
}

// ── 3. Fresh, not formula ─────────────────────────────────────────────────────────────────────────────
/** The general-truth habit, per language — examples of the crutch only (naming a "right" phrase makes the
 * model reuse it everywhere — trap 18 Dec #266). */
const GENERAL_TRUTH: Readonly<Record<string, string>> = {
  en: "'Sometimes …', 'It's completely normal to …', 'Many people …', 'There's something about …'",
  bn: "'কখনও কখনও …', 'মাঝে মাঝে …', 'এটা খুবই স্বাভাবিক …', 'অনেকেরই এমন হয় …'",
  hi: "'कभी-कभी …', 'ऐसा होना बिल्कुल नॉर्मल है …', 'बहुत लोगों के साथ होता है …', 'कई बार …'",
  ...S2_GENERAL_TRUTH, // stage 2 (mr pa gu or ur ta te kn ml) — off until IMOTARA_REPLY_QUALITY_LANGS lists them
  ...S3_GENERAL_TRUTH, // stage 3 (fr es de pt ru ar he zh ja id) — the same
};
/** The filler openers, found in this chat's earlier replies (25 Dec test: Hindi 'कभी-कभी' 9× in 24 replies even
 * with the general rule — so the ones ALREADY used are named for this reply). Wrong forms only, never a "right" one. */
const CRUTCH: Readonly<Record<string, readonly [RegExp, string][]>> = {
  en: [[/\bsometimes\b/i, "Sometimes"], [/\b(?:completely|totally|perfectly|so|very|really) (?:normal|natural|understandable)\b/i, "It's completely normal / natural"], [/\b(?:many|a lot of) people\b/i, "Many people"], [/there['’]s something (?:about|really)/i, "There's something about"], [/(?:^|[.!?]\s+)(?:you said|when you say|so you['’]re saying)\b/i, "repeating their words back ('You said…')"], [/\bhonestly\b|\bto be honest\b/i, "Honestly"]],
  bn: [[/কখনও কখনও|কখনো কখনো/u, "কখনও কখনও"], [/মাঝে মাঝে|মাঝেমধ্যে/u, "মাঝে মাঝে"], [/স্বাভাবিক/u, "…স্বাভাবিক (normal)"], [/অনেকেরই|সবারই/u, "অনেকেরই / সবারই এমন হয়"], [/সত্যি (?:বলতে|কথা বলতে|বলছি)/u, "সত্যি বলতে"], [/তুমি (?:যে(?:ভাবে)? )?(?:বললে|লিখলে|বলেছিলে|জানতে চেয়েছ)/u, "তুমি বললে… / তুমি লিখলে… (repeating their words back)"]],
  hi: [[/कभी-कभी|कभी कभी|कभी–कभी/u, "कभी-कभी"], [/कई बार/u, "कई बार"], [/नॉर्मल|नैचुरल|स्वाभाविक|लाज़मी|लाजमी/u, "नॉर्मल / नैचुरल / स्वाभाविक / लाज़मी है"], [/बहुत लोगों|अकेले नहीं हो/u, "बहुत लोगों के साथ / तुम अकेले नहीं हो"], [/सच (?:बताऊँ|बताऊं|कहूँ|कहूं|बोलूँ|बोलूं|में)/u, "सच बताऊँ / सच कहूँ / सच में"], [/तुमने (?:जो )?(?:कहा|बताया|लिखा)|तुम्हारा ये (?:कहना|पूछना)/u, "तुमने कहा… / तुम्हारा ये पूछना… (repeating their words back)"]],
  ...S2_CRUTCH,
  ...S3_CRUTCH,
};
export function usedCrutches(assistantTexts: readonly string[], lang: string | null | undefined): string[] {
  const list = CRUTCH[code(lang)];
  if (!list || s3Off(lang)) return [];
  const recent = assistantTexts.slice(-6).join("\n");
  return list.filter(([re]) => re.test(recent)).map(([, name]) => name);
}

export function freshShapeLine(lang: string | null | undefined, alreadyUsed: readonly string[] = []): string {
  const s3 = !s3Off(lang);
  const ex = (s3 ? GENERAL_TRUTH[code(lang)] : undefined) ?? GENERAL_TRUTH.en;
  const used = alreadyUsed.length
    ? [`- You ALREADY used ${alreadyUsed.map((u) => `'${u}'`).join(", ")} earlier in this conversation — do not use ${alreadyUsed.length > 1 ? "them" : "it"} again in this reply.`]
    : [];
  return [
    "FRESH, NOT A FORMULA:",
    ...used,
    `- Do not pad the reply with general truths about people (${ex}). At most ONE such sentence, and only if it truly adds something — talk about THIS person's own situation, in their own words.`,
    "- Do not build every reply the same way (name the feeling ⇒ general truth ⇒ question). Sometimes start with a direct reaction, a short answer to what they asked, or plain curiosity.",
    "- A question always ends with a question mark '?' — in Bengali and Hindi too, never '।' or '.' after a question.",
    ...(code(lang) === "ur" ? ["- In Urdu a question ends with '؟'."] : []),
    ...(s3 && code(lang) === "ar" ? ["- In Arabic a question ends with '؟'."] : []),
    ...(s3 && code(lang) === "zh" ? ["- In Chinese a question ends with the full-width '？' (a statement with '。')."] : []),
    ...(s3 && code(lang) === "ja" ? ["- In Japanese a casual question ends with the full-width '？' (a polite …か。 is fine). A yes/no question often has no question word (少しは眠れた？ / 何か食べた？ / 話せそう？), so only the '？' shows it is one: written with '。' it reads as a claim about them."] : []),
    ...(s3 && code(lang) === "es" ? ["- In Spanish a question also opens with '¿', around the asking part only ('Y tú, ¿qué piensas?')."] : []),
    ...(code(lang) === "bn" ? ["- In Bengali a yes/no question often has no question word, so only the '?' shows it is one: written with '।' ('…কিছু করতে ইচ্ছে করছে।') it reads as a claim about them."] : []),
  ].join("\n");
}

// ── 4. Length ─────────────────────────────────────────────────────────────────────────────────────────
export const LIGHT_LENGTH_LINE =
  "LIGHT EVERYDAY CHAT: this is a relaxed, everyday exchange — answer like a friend texting back: usually 1–2 short sentences, never more than 3. No advice or life lessons unless they ask for them.";

/** replyRhythm's "long" bar is 4+ sentences / 450+ characters, so 3-sentence replies never counted and a
 * short reply almost never came. With the switch on: 3+ sentences or 300+ characters is long. */
export function isLongReplyR2(text: string): boolean {
  const t = String(text ?? "").trim();
  if (!t) return false;
  const cjk = /[぀-ヿ㐀-鿿豈-﫿]/.test(t);
  const sentences = t.split(/[.!?।॥۔؟。！？]+/u).filter((s) => /\p{L}/u.test(s)).length;
  return sentences >= 3 || [...t].length >= (cjk ? 110 : 300);
}

// ── 5. Their world ────────────────────────────────────────────────────────────────────────────────────
export const INTERESTS_LINE = [
  "THEIR WORLD (curiosity about the person, not only their problems):",
  "- If this conversation has not yet shown what they enjoy (a sport or team, films or shows, music, cooking, games, books, travel …) and the moment is relaxed, you may ask about it ONCE — naturally, growing out of what they just said (e.g. how they like to unwind), never like a survey and never in a sad or heavy moment.",
  "- If they have already told you, bring it back when it fits: ask about it, connect to it, enjoy it with them — like a friend who remembers. Keep the HONEST ABOUT NOW rule: ask, don't claim.",
  "- At most one question in the reply.",
].join("\n");

// ── 6. Natural speech, round 2 ────────────────────────────────────────────────────────────────────────
/** Wrong or word-for-word forms from the 25 Dec baseline — only the WRONG forms are listed. */
export const UNNATURAL_R2: Readonly<Record<string, string>> = {
  // 25 Dec blind reviews (en): 'Oof' (a voice may read it as 'oaf'), stock sign-offs, retelling their whole story back.
  en: "'Oof' (say: Oh, or Ouch), stock sign-offs like 'drop back in anytime', 'I'm here whenever you need', 'feel free to reach out' (end on something about THEM instead), retelling their whole story back to them ('So your friend forgot your birthday, didn't call, and…' — pick ONE detail, never a recap), 'I hear you' / 'That's valid' as an opener",
  bn: "'নিজের জন্য একটু নরম হওয়া' (English 'be gentle with yourself' translated), 'শুধু নির্ভর করে কিছু দেখে ঘুমিয়ে পড়া', 'ছোট্ট নিঃশ্বাস নেওয়াটাই দরকার', 'তোমার মস্তিষ্কও তো মানুষ' (say: মাথারও তো বিশ্রাম লাগে), 'আমি তোমার অনুভূতিগুলোকে সম্মান করি' (therapy English — say: তোমার যা লাগছে, সেটা ঠিকই লাগছে), 'তুমি কি এটা সম্পর্কে কথা বলতে চাও?' (say: বলবে একটু, কী হয়েছিল?), 'সেটা শুনে আমি অত্যন্ত দুঃখিত' (say: ইশ, শুনে খারাপ লাগল), bookish 'উদ্বেগ / পরিকল্পনা / মানসিক চাপ অনুভব করছ' (say: টেনশন হচ্ছে? / প্ল্যান / চাপ লাগছে), dialect '-তেছ' forms ('দিতেছ', 'করতেছ' — say দিচ্ছ, করছ), and a তুমি verb must end like তুমি ('তুমি চাইছ', never 'তুমি … চাইছে' — that is the he/she form)",
  hi: "'वही उत्साह मिलती है' (उत्साह is masculine: मिलता है), 'इसे मुग़लों ने लाया' (say: मुग़ल लाए), 'ये तो अक्सर सबसे बड़ा ब्रेक आ जाता है', 'एकदम संबंधित है' (English 'relatable' translated — say: समझ में आता है), 'तुम्हारी भावनाएँ मान्य हैं' (English 'your feelings are valid' — say: ऐसा लगना बिल्कुल बनता है), 'मैं समझता हूँ कि तुम क्या अनुभव कर रहे हो' (say: थोड़ा-थोड़ा समझ आ रहा है), bookish 'हताश / सहायता / प्रयास / निर्णय / चिंतित' (say: हिम्मत टूट रही है / मदद / कोशिश / फ़ैसला / परेशान), 'इस पैमाने पर तुम्हारा तनाव कितना है?' (say: एक से दस में कितना भारी लग रहा है?) — and check that every verb agrees in gender and number with its subject. Keep YOUR OWN gender in 'मैं' sentences the same all through the conversation (never 'मैं देख नहीं पाई' in one reply and 'मैं समझ सकता हूँ' in another); if no gender is set for you, prefer 'मैं' phrasing that avoids it, 'खुद को मौके दिया' (मौका is singular here: खुद को मौका दिया)",
  ...S2_UNNATURAL,
  ...S3_UNNATURAL,
};
// 25 Dec blind reviews: "এই ক'দিন ধরে", "इतने दिनों का बोझ", "कल तक" — about things told minutes ago in this chat.
const TIME_FRAME_LINE =
  "Everything they told you was said in THIS conversation, just now — never say 'for days', 'these past few days', 'till yesterday' (bn 'এই ক'দিন ধরে', hi 'इतने दिनों', 'कल तक') unless THEY said it. Every sentence must make plain sense when read aloud; if one is hard to say, split it into two short ones.";
export function natural2Line(lang: string | null | undefined): string {
  const u = s3Off(lang) ? undefined : UNNATURAL_R2[code(lang)];
  return u
    ? `MORE PHRASES A NATIVE SPEAKER WOULD NOT SAY — never write these or anything like them: ${u}. ${TIME_FRAME_LINE}`
    : "";
}

/** Quoted speech (a story character, someone they quote) is not how the speaker addresses the other person. */
export function withoutQuotes(text: string): string {
  return String(text ?? "").replace(/[‘“"«「『][^’”"»」』]{0,400}[’”"»」』]/gu, " ");
}

// ── 7. A question ends with "?" — in code ──────────────────────────────────────────────────────────────
/** 25 Dec test: the prompt rule alone did not help (Bengali 7 ⇒ 8 questions ending in '।' per 24 replies).
 * So the sentence END is fixed in code — only where the sentence is plainly a question (high precision; a
 * statement wrongly turned into a question is worse than a missed one). en / bn / hi only for now. */
const BN_L = "\\u0980-\\u09FF";
const HI_L = "\\u0900-\\u097F";
const QUESTION_TEST: Readonly<Record<string, { is: RegExp; not: RegExp }>> = {
  // কোন… (which) but not কোনো/কোনও (any); কেমন but not কেমন যেন (somehow); কেন but not কেন জানি; নাকি = "or …?"; তাই না = "isn't it?"
  bn: {
    is: new RegExp(`(?<![${BN_L}])(কোন(?![োও])[${BN_L}]*|কেমন(?!\\s+যেন)|কোথায়|কখন(?![${BN_L}])|কেন(?!\\s+জানি)(?![${BN_L}])|নাকি|না কি|কতটা|তাই না)(?![${BN_L}])`, "u"),
    not: new RegExp(`(?<![${BN_L}])(যদি|যে|যা|যেটা|যেটুকু|যখন|যেখানে|যেখান|যেমন|সেটা|সেটাই|জিজ্ঞেস|জানতে|প্রশ্ন|দেখলেন|দেখল|দেখে|চিনতে|বুঝতে|ভেবে|দেখো|দেখ|বলো|ভাবো|খেয়াল করো|জানিও|জানাও|বুঝে নাও|মনে রেখো|জানি না|জানো তো)(?![${BN_L}])`, "u"),
  },
  // क्या at the START (yes/no question), or a question word anywhere — but not in a "that/what" clause.
  hi: {
    is: new RegExp(`^\\s*क्या(?![${HI_L}])|(?<![${HI_L}])(कौन[${HI_L}]*|कैसे(?!\\s+भी)|कैसा|कैसी|कहाँ|कब(?![${HI_L}])|क्यों|कितना|कितनी|कितने)(?![${HI_L}])`, "u"),
    not: new RegExp(`(?<![${HI_L}])(कि|जो|जब|जहाँ|अगर|चाहे|जैसे|पता|देखो|बताओ|बताना|सोचो|याद रखना|क्या बताऊँ|क्या कहूँ|क्या कहें)(?![${HI_L}])`, "u"),
  },
  // wh + a verb + a subject ("How are you …", "Which part … do you …", "What's up") — not "What followed was …".
  en: {
    is: /^\s*(?:(?:what|how|which|why|who)(?:['’](?:s|re)\b|(?:\s+\S+){0,4}?\s+(?:is|are|was|were|do|does|did|can|could|would|will|should)\s+(?:you|your|it|there|that|this|they|we|he|she|i|the)\b)|(?:is|are|was|were|do|does|did|can|could|would|will|have|has)\s+(?:you|it|there|that|this|they|we|he|she|i|your)\b)/i,
    not: /\b(if|whether|imagine|wonder|let me know|tell me)\b/i,
  },
  ...S2_QUESTION,
  ...S3_QUESTION,
};

const BN_ASK_END = new RegExp(`(?<![${BN_L}])(?:(?:বলবে|জানাবে)(?:\\s+(?:একটু|তো))?|তোমার কী মনে হ(?:য়|চ্ছে))\\s*$`, "u");
const BN_RELATIVE = new RegExp(`(?<![${BN_L}])(?:যদি|যে|যা|যেটা|যেটুকু|সেটা|সেটাই)(?![${BN_L}])`, "u");
const AR_LT = "\\u0621-\\u063A\\u0640-\\u065F\\u0670-\\u06D3";
const AR_OR_START = new RegExp(`^(?:هو|هي|هما|يعني|يا\\s+ترى)\\s+(?:[${AR_LT}]+\\s+){0,8}?ولا\\s+(?!حتى|كأن|كأنك|كلمة|حاجة|شي|حد|حدا|مرة|واحد|واحدة)[${AR_LT}]`, "u");
const AR_SEE_WHAT = new RegExp(`^(?:(?:إنت|إنتي|إنتِ|انت|انتي)\\s+)?(?:شايف|شايفة|شايفين|رأيك|تفتكر|تفتكري)\\s+(?:إيه|ايه|شو)(?![${AR_LT}])`, "u");
const AR_OR_HALF = new RegExp(`^ولا\\s+(?!حتى|كأن|كأنك|كلمة|حاجة|شي|حد|حدا|مرة|واحد|واحدة|أي|يوم|لحظة)[${AR_LT}]`, "u");
function isArOrQuestion(sentence: string, before: string): boolean {
  if (AR_OR_START.test(sentence) || AR_SEE_WHAT.test(sentence)) return true;
  return AR_OR_HALF.test(sentence) && /[؟?]\s*$/u.test(before);
}

export function fixQuestionMarks(text: string, lang: string | null | undefined): string {
  const t = QUESTION_TEST[code(lang)];
  if (!t || !text || s3Off(lang)) return text;
  // bn / hi: "…शुरुआत तो एकदम सही हुई तुम्हारी. तुम्हें…" — a full stop after a native letter in a reply that uses '।'.
  if ((code(lang) === "bn" || code(lang) === "hi") && text.includes("।")) {
    const L = code(lang) === "bn" ? BN_L : HI_L;
    // the word before the dot has 3+ letters: "ড." / "डॉ." (Dr.) stay.
    text = text.replace(new RegExp(`(?<![${L}])([${L}]{3,})\\.(?=\\s|$)`, "gu"), "$1।");
  }
  // "When things get dark, …" is not a question: when/where only start a question with a verb after them — left out.
  // a sentence = run of text up to । or . (not "..." / "2.5" / "e.g."), followed by space, quote-close or end
  // Urdu: the sentence ends with '۔' and a question with '؟'.
  const l = code(lang);
  const ur = l === "ur";
  // stage 3: Arabic asks with '؟'; Chinese / Japanese end a sentence with '。' and a question with '？' — a
  // half-width '?' right after their own script is turned into theirs.
  const ar = l === "ar", cjk = l === "zh" || l === "ja";
  if (ar) text = text.replace(/(?<=[\u0600-\u06FF][^\S\n]*)\?/gu, "؟");
  if (cjk) text = text.replace(/(?<=[\u3040-\u30FF\u3400-\u9FFF][^\S\n]*)\?/gu, "？");
  const SENT = ur ? /([^۔؟?!.\n]+)([۔.])(?=\s|$)/gu
    : ar ? /([^؟?!.\n]+)(\.)(?=\s|$)/gu
    : cjk ? /([^。？！?!.\n]+)(。|\.(?=\s|$))/gu
    : /([^।?!.\n]+)([।.])(?=\s|$)/gu;
  const Q = ur || ar ? "؟" : cjk ? "？" : "?";
  const minLen = cjk ? 2 : 4;
  return text.replace(SENT, (whole, body: string, end: string, offset: number) => {
    if (end === "." && /\.\s*$/.test(body)) return whole;
    const sentence = body.replace(/^[\s"“'‘(—–-]+/, "");
    // 25 Dec review: a sentence-final "…বলবে একটু।" / "তোমার কী মনে হয়।" is a question too — unless it sits in a
    // relative clause ("যা মনে হচ্ছে, সেটা বলবে।").
    if (code(lang) === "bn" && BN_ASK_END.test(sentence) && !BN_RELATIVE.test(sentence)) return body + "?";
    // 25 Dec ja paid test: "それとも…。" — the "or …?" half of a question — ended with '。' in every run (11 times). A
    // sentence that opens with それとも is always a question, whatever else it holds (何も, なんか …).
    if (l === "ja" && /^それとも/u.test(sentence)) return body + Q;
    // 25 Dec ar review (79 saved replies): an "A or B" question ended with '.' 4 times — "هو الإهمال نفسه ولا …",
    // "إنتي شايفة إيه أكتر — … ولا …", and the "or …" half after a question ("…؟ ولا كنت هتشوف …"). Leading ولا also
    // means "not even" (ولا كلمة / ولا كأنك), so that one counts only right after a '؟' and not before those words.
    if (l === "ar" && isArOrQuestion(sentence, text.slice(0, offset))) return body + Q;
    if (sentence.length < minLen || !t.is.test(sentence) || t.not.test(sentence)) return whole;
    // Spanish opens a question with '¿' too (only where the sentence has none yet — the test above asks for the
    // question word at the start, so that is where it goes).
    if (l === "es" && !sentence.includes("¿")) return body.slice(0, body.length - sentence.length) + "¿" + sentence + Q;
    return body + Q;
  });
}

// ── Assembly ──────────────────────────────────────────────────────────────────────────────────────────
export type Round2Ctx = {
  lang: string | null | undefined;
  isCrisisAdjacent: boolean;
  isClosureIntent: boolean;
  /** No checked story is offered for this reply (and no other no-story line already covers it). */
  noStoryOffered: boolean;
  /** Light conversation: no emotional depth, and the latest message carries no emotional signal. */
  isLightChat: boolean;
  /** The one-sentence casual-greeting mode is active (it has its own length rule). */
  isLightCasual: boolean;
  /** Latest user message carries an emotional signal. */
  lastHasEmotion: boolean;
  /** Conversation depth (detectEmotionalArc). */
  depth: "light" | "moderate" | "deep";
  userTurnCount: number;
  /** The user's own messages (to tell a slip of OUR "you" from theirs). */
  userTexts?: readonly string[];
  /** This chat's earlier replies (for the filler words already used). */
  assistantTexts?: readonly string[];
};

/** Every round-2 line that applies to this reply, in a fixed order; "" when none (⇒ prompt unchanged). */
// 25 Dec round-3 test: in a hurt chat the companion itself slipped from তুমি to তুই (তুই/তোর/দে) at turn 6 and stayed
// there — the user never wrote তুই. The address line says তুমি, but a reply already in তুই pulls the next one along.
// So when OUR last reply used the intimate form and the user never did, say so plainly, right before "Now write".
// `user` (stage 3): THEIR words are checked with it instead of `re` (any formal form of theirs counts).
const INTIMATE: Readonly<Record<string, { re: RegExp; fix: string; user?: RegExp }>> = {
  bn: { re: /(?<![\u0980-\u09FF])(?:তুই|তোর|তোকে|তোরা|তোদের)(?![\u0980-\u09FF])/u, fix: "তুই (তুই / তোর / তোকে / বল / কর / দে) — that was a mistake; this reply uses তুমি only (তুমি / তোমার / তোমাকে / বলো / করো / দাও)" },
  hi: { re: /(?<![\u0900-\u097F])(?:तू|तेरा|तेरी|तेरे|तुझे|तुझसे|तुझको)(?![\u0900-\u097F])/u, fix: "तू (तू / तेरा / तुझे / बता / कर) — that was a mistake; this reply uses तुम only (तुम / तुम्हारा / तुम्हें / बताओ / करो)" },
  // stage 2 (25 Dec): the very intimate "you" of each language, when the default is more polite (addressLevel DEFAULT).
  // Urdu: not a bare تو (it also means "then") — only تجھے / تیرا … (replyStage2Data).
  ...S2_INTIMATE,
  // stage 3: the reverse — the warm form is the default there, our slip is to the FORMAL one (vous / usted / Sie / вы / 您 / Anda).
  ...S3_INTIMATE,
  mr: { re: /(?<![\u0900-\u097F])(?:तू|तुला|तुझा|तुझी|तुझे|तुझ्या)(?![\u0900-\u097F])/u, fix: "तू (तू / तुला / तुझा) — that was a mistake; this reply uses तुम्ही only (तुम्ही / तुम्हाला / तुमचा)" },
  pa: { re: /(?<![\u0A00-\u0A7F])(?:ਤੂੰ|ਤੈਨੂੰ|ਤੇਰਾ|ਤੇਰੀ|ਤੇਰੇ)(?![\u0A00-\u0A7F])/u, fix: "ਤੂੰ (ਤੂੰ / ਤੈਨੂੰ / ਤੇਰਾ) — that was a mistake; this reply uses ਤੁਸੀਂ only (ਤੁਸੀਂ / ਤੁਹਾਨੂੰ / ਤੁਹਾਡਾ)" },
  gu: { re: /(?<![\u0A80-\u0AFF])(?:તું|તને|તારો|તારી|તારું|તારા)(?![\u0A80-\u0AFF])/u, fix: "તું (તું / તને / તારું) — that was a mistake; this reply uses તમે only (તમે / તમને / તમારું)" },
  or: { re: /(?<![\u0B00-\u0B7F])(?:ତୁ|ତୋର|ତତେ|ତୋତେ)(?![\u0B00-\u0B7F])/u, fix: "ତୁ (ତୁ / ତୋର / ତତେ) — that was a mistake; this reply uses ତୁମେ only (ତୁମେ / ତୁମର / ତୁମକୁ)" },
  ta: { re: /(?<![\u0B80-\u0BFF])(?:நீ|உனக்கு|உன்னை|உன்)(?![\u0B80-\u0BFF])/u, fix: "நீ (நீ / உனக்கு / உன்) — that was a mistake; this reply uses நீங்க only (நீங்க / உங்களுக்கு / உங்க)" },
  // user: 25 Dec Telugu review — "నీతో మాట్లాడాక…" is the informal level too (నీతో / నీ వల్ల / నీలా / నీ దగ్గర / నువ్వే).
  te: { re: /(?<![\u0C00-\u0C7F])(?:నువ్వు|నీకు|నిన్ను)(?![\u0C00-\u0C7F])/u, user: /(?<![\u0C00-\u0C7F])(?:నువ్వు|నువ్వే|నీకు|నిన్ను|నీతో|నీవల్ల|నీలా|నీ)(?![\u0C00-\u0C7F])/u, fix: "నువ్వు (నువ్వు / నీకు / నిన్ను) — that was a mistake; this reply uses మీరు only (మీరు / మీకు / మిమ్మల్ని)" },
  kn: { re: /(?<![\u0C80-\u0CFF])(?:ನೀನು|ನಿನಗೆ|ನಿನ್ನ|ನಿನ್ನನ್ನು)(?![\u0C80-\u0CFF])/u, fix: "ನೀನು (ನೀನು / ನಿನಗೆ / ನಿನ್ನ) — that was a mistake; this reply uses ನೀವು only (ನೀವು / ನಿಮಗೆ / ನಿಮ್ಮ)" },
  ml: { re: /(?<![\u0D00-\u0D7F])(?:നീ|നിനക്ക്|നിന്നെ|നിന്റെ)(?![\u0D00-\u0D7F])/u, fix: "നീ (നീ / നിനക്ക് / നിന്റെ) — that was a mistake; this reply uses നിങ്ങൾ only (നിങ്ങൾ / നിങ്ങൾക്ക് / നിങ്ങളുടെ)" },
};
export function intimateSlipLine(lang: string | null | undefined, assistantTexts: readonly string[], userTexts: readonly string[]): string {
  const x = INTIMATE[code(lang)];
  if (!x) return "";
  if (s3Off(lang)) return ""; // stage 3: gated here too (defence in depth)
  const last = withoutQuotes(assistantTexts[assistantTexts.length - 1] ?? "");
  if (!x.re.test(last)) return "";
  if (userTexts.some((u) => (x.user ?? x.re).test(withoutQuotes(u)))) return ""; // they use it themselves — mirroring is right
  return `YOUR LAST REPLY SLIPPED INTO ${x.fix}.`;
}

// 25 Dec blind review: a woman wrote "शायद मैं किसी के लिए उतनी ज़रूरी हूँ ही नहीं" and was answered "हल्का महसूस कर
// रहे हो" (masculine). When her/his own words show the gender, say it plainly; otherwise nothing (the model avoids it).
const HI_SELF_F = /(?:रही|सकती|चाहती|पाती|लगती|करती|होती|जाती) (?:हूँ|हूं)|(?:थकी|अकेली|उतनी|इतनी)[^।?!]{0,15}(?:हूँ|हूं)|ूँगी|ूंगी|मैं[^।?!]{0,30}(?:गई|गयी|थी)(?![\u0900-\u097F])/u;
const HI_SELF_M = /(?:रहा|सकता|चाहता|पाता|लगता|करता|होता|जाता) (?:हूँ|हूं)|(?:थका|अकेला|उतना|इतना)[^।?!]{0,15}(?:हूँ|हूं)|ूँगा|ूंगा|मैं[^।?!]{0,30}(?:गया|था)(?![\u0900-\u097F])/u;
export function userGenderLine(lang: string | null | undefined, userTexts: readonly string[]): string {
  const s2 = S2_GENDER[code(lang)] ?? S3_GENDER[code(lang)]; // stage 2 + stage 3
  if (s2) {
    if (!replyQualityLangOk(lang)) return ""; // gated here too (defence in depth)
    // stage 2: the same count, sentence by sentence (a guard such as நான் / ನಾನು must be in the same sentence)
    let f2 = 0, m2 = 0;
    for (const u of userTexts) for (const sent of withoutQuotes(u).split(/[.!?।۔؟\n]+/u)) {
      if (s2.guard && !s2.guard.test(sent)) continue;
      if (s2.f.test(sent)) f2++;
      if (s2.m.test(sent)) m2++;
    }
    return f2 > m2 ? s2.fLine : m2 > f2 ? s2.mLine : "";
  }
  if (code(lang) !== "hi") return "";
  let f = 0, m = 0;
  for (const u of userTexts) { const t = withoutQuotes(u); if (HI_SELF_F.test(t)) f++; if (HI_SELF_M.test(t)) m++; }
  if (f > m) return "THE PERSON WRITES ABOUT HERSELF IN THE FEMININE — every word about her agrees (तुम चाहती हो, कर रही हो, थकी हुई हो, ठीक महसूस कर रही हो); never a masculine form for her.";
  if (m > f) return "THE PERSON WRITES ABOUT HIMSELF IN THE MASCULINE — every word about him agrees (तुम चाहते हो, कर रहे हो, थके हुए हो); never a feminine form for him.";
  return "";
}

// Owner 25 Dec 2026: the new reply behaviour is tested (two blind reviews) only in en / bn / hi. The switches are
// global, so a language list limits it — every other language stays exactly as before until it is tested.
// IMOTARA_REPLY_QUALITY_LANGS = "en,bn,hi" (default) · a comma list · "all".
export function replyQualityLangOk(lang: string | null | undefined, env: Env = process.env): boolean {
  const raw = String(env.IMOTARA_REPLY_QUALITY_LANGS ?? "").trim().toLowerCase() || "en,bn,hi";
  if (raw === "all") return true;
  return raw.split(",").map((x) => x.trim()).includes(code(lang) || "en");
}

// 25 Dec bn retest: "তোকে একটা কথা বলি" in a তুমি chat. The slip line fixes the NEXT reply; this fixes THIS one —
// only object / possessive forms, which never change the verb (তোকে→তোমাকে, তোর→তোমার; तुझे→तुम्हें, तेरा→तुम्हारा),
// and only when the person never used the intimate form themselves. Quoted lines are left alone.
const PRONOUN_FIX: Readonly<Record<string, readonly [RegExp, string][]>> = {
  bn: [
    [/(?<![\u0980-\u09FF])তোকে(?![\u0980-\u09FF])/gu, "তোমাকে"],
    [/(?<![\u0980-\u09FF])তোর(?![\u0980-\u09FF])/gu, "তোমার"],
    [/(?<![\u0980-\u09FF])তোদের(?![\u0980-\u09FF])/gu, "তোমাদের"],
  ],
  hi: [
    [/(?<![\u0900-\u097F])तुझे(?![\u0900-\u097F])/gu, "तुम्हें"],
    [/(?<![\u0900-\u097F])तुझको(?![\u0900-\u097F])/gu, "तुमको"],
    [/(?<![\u0900-\u097F])तुझसे(?![\u0900-\u097F])/gu, "तुमसे"],
    [/(?<![\u0900-\u097F])तेरा(?![\u0900-\u097F])/gu, "तुम्हारा"],
    [/(?<![\u0900-\u097F])तेरी(?![\u0900-\u097F])/gu, "तुम्हारी"],
    [/(?<![\u0900-\u097F])तेरे(?![\u0900-\u097F])/gu, "तुम्हारे"],
  ],
  ...S2_PRONOUN_FIX,
  ...S3_PRONOUN_FIX,
};
export function fixIntimatePronouns(text: string, lang: string | null | undefined, userTexts: readonly string[]): string {
  const l = code(lang);
  const fixes = PRONOUN_FIX[l];
  const x = INTIMATE[l];
  if (!fixes || !x || !text) return text;
  if (s3Off(lang)) return text; // stage 3: gated here too
  if (userTexts.some((u) => (x.user ?? x.re).test(withoutQuotes(u)))) return text; // they use it — mirroring is right
  // keep quoted speech as it is
  return text.split(/([‘“"«「『][^’”"»」』]{0,400}[’”"»」』])/u).map((part, i) => {
    if (i % 2 === 1) return part;
    let out = part;
    for (const [re, to] of fixes) out = out.replace(re, to);
    return out;
  }).join("");
}

// 25 Dec Telugu review (39 test replies): the same misspellings came back again and again — fixed in code, only
// where the right word is certain (ఎం→ఏం, దైర్యం→ధైర్యం, మాట్లడ→మాట్లాడ, జరుగితే→జరిగితే, అలోచ→ఆలోచ, a cut
// "ఇప్పు"→ఇప్పుడు), "నేను వినిపిస్తా" ("I'll make you hear") → "నేను వింటా" ("I'll listen"), and a reflexive
// pair that mixes మీరు and నువ్వు ("మిమ్మల్ని నువ్వు") made one level — the level the person uses. Quotes stay.
const TE_L = "\\u0C00-\\u0C7F";
const teW = (w: string) => new RegExp(`(?<![${TE_L}])${w}(?![${TE_L}])`, "gu");
const TE_SPELL: readonly [RegExp, string][] = [
  [teW("ఎం"), "ఏం"],
  [new RegExp(`(?<![${TE_L}])దైర్య`, "gu"), "ధైర్య"],
  [new RegExp(`(?<![${TE_L}])మాట్లడ`, "gu"), "మాట్లాడ"],
  [teW("జరుగితే"), "జరిగితే"],
  [new RegExp(`(?<![${TE_L}])అలోచ`, "gu"), "ఆలోచ"],
  [teW("ఇప్పు"), "ఇప్పుడు"],
  [/(?<![\u0C00-\u0C7F])నేను(\s+)వినిపిస్తా(ను)?(?![\u0C00-\u0C7F])/gu, "నేను$1వింటా$2"],
];
const TE_REFLEXIVE_MEERU: readonly [RegExp, string][] = [
  [/(?<![\u0C00-\u0C7F])మిమ్మల్ని(\s+)నువ్వు(?![\u0C00-\u0C7F])/gu, "మిమ్మల్ని$1మీరు"],
  [/(?<![\u0C00-\u0C7F])మీకు(\s+)నువ్వు(?![\u0C00-\u0C7F])/gu, "మీకు$1మీరు"],
  [/(?<![\u0C00-\u0C7F])నిన్ను(\s+)మీరు(?![\u0C00-\u0C7F])/gu, "మిమ్మల్ని$1మీరు"],
];
const TE_REFLEXIVE_NUVVU: readonly [RegExp, string][] = [
  [/(?<![\u0C00-\u0C7F])మిమ్మల్ని(\s+)నువ్వు(?![\u0C00-\u0C7F])/gu, "నిన్ను$1నువ్వు"],
  [/(?<![\u0C00-\u0C7F])మీకు(\s+)నువ్వు(?![\u0C00-\u0C7F])/gu, "నీకు$1నువ్వు"],
  [/(?<![\u0C00-\u0C7F])నిన్ను(\s+)మీరు(?![\u0C00-\u0C7F])/gu, "నిన్ను$1నువ్వు"],
];
export function fixTeluguSpelling(text: string, lang: string | null | undefined, userTexts: readonly string[]): string {
  if (code(lang) !== "te" || !text || !replyQualityLangOk(lang)) return text;
  const x = INTIMATE.te;
  const nuvvu = !!x && userTexts.some((u) => (x.user ?? x.re).test(withoutQuotes(u)));
  const fixes = [...TE_SPELL, ...(nuvvu ? TE_REFLEXIVE_NUVVU : TE_REFLEXIVE_MEERU)];
  return text.split(/([‘“"«「『'][^’”"»」』']{0,400}[’”"»」』'])/u).map((part, i) => {
    if (i % 2 === 1) return part;
    let out = part;
    for (const [re, to] of fixes) out = out.replace(re, to);
    return out;
  }).join("");
}

/** The route's last touch on the finished reply text (both the streamed and the plain path). Only for a language
 * in IMOTARA_REPLY_QUALITY_LANGS — 25 Dec: the "?" fix ran for EVERY language (it only had en/bn/hi rules, so it
 * changed nothing elsewhere); with stage-2 rules added it must not reach a language before it is tested. */
export function fixFinalReply(text: string, lang: string | null | undefined, userTexts: readonly string[], isCrisisAdjacent: boolean, env: Env = process.env): string {
  if (isCrisisAdjacent || !isNatural2On(env)) return text;
  if (!replyQualityLangOk(lang, env)) return safeFixOk(lang, env) ? safeFix(text, lang, userTexts) : text;
  return fixTeluguSpelling(fixIntimatePronouns(fixQuestionMarks(text, lang), lang, userTexts), lang, userTexts);
}

// 25 Dec night (owner chose "4 languages, safe parts"): gu / ta / kn / or lost the blind test with the whole prompt
// package, so they keep the old prompt — but the two code-only fixes above can still reach them, through their own
// list IMOTARA_REPLY_SAFE_FIX_LANGS (empty ⇒ nothing changes). Offline on 84 old replies: 9 changes, 7 right; the
// 2 wrong ones are blocked here — a "see whether … or not" clause is a statement (SAFE_NOT), and a reply that is
// itself in the intimate "you" (நீ / તું / ତୁ / ನೀನು as subject) is left alone, so it never ends up half one level, half another.
const SAFE_FIX_CODES = new Set(["gu", "ta", "kn", "or"]);
export function safeFixOk(lang: string | null | undefined, env: Env = process.env): boolean {
  const l = code(lang);
  if (!SAFE_FIX_CODES.has(l)) return false;
  return String(env.IMOTARA_REPLY_SAFE_FIX_LANGS ?? "").toLowerCase().split(",").map((x) => x.trim()).includes(l);
}
const SAFE_SUBJ: Readonly<Record<string, RegExp>> = {
  gu: /(?<![\u0A80-\u0AFF])તું(?![\u0A80-\u0AFF])/u,
  ta: /(?<![\u0B80-\u0BFF])நீ(?![\u0B80-\u0BFF])/u,
  kn: /(?<![\u0C80-\u0CFF])(?:ನೀನು|ನೀನ್)(?![\u0C80-\u0CFF])/u,
  or: /(?<![\u0B00-\u0B7F])ତୁ(?![\u0B00-\u0B7F])/u,
};
const SAFE_NOT: Readonly<Record<string, RegExp>> = {
  or: /(?<![\u0B00-\u0B7F])(?:ଦେଖିବ|ଦେଖ|ଦେଖନ୍ତୁ|ଦେଖିବା|ଦେଖିପାର|ଜାଣିବ|ଭାବି\s+ଦେଖ)(?![\u0B00-\u0B7F])/u,
};
function safeFix(text: string, lang: string | null | undefined, userTexts: readonly string[]): string {
  const l = code(lang);
  if (!text) return text;
  const not = SAFE_NOT[l];
  // question marks sentence by sentence, so one blocked sentence keeps its own "।/." and the rest still get fixed
  const q = not ? text.split(/(?<=[.!?।])(\s+)/u).map((part) => (/^\s+$/u.test(part) || not.test(part) ? part : fixQuestionMarks(part, lang))).join("") : fixQuestionMarks(text, lang);
  const subj = SAFE_SUBJ[l];
  if (subj && subj.test(withoutQuotes(q))) return q;
  return fixIntimatePronouns(q, lang, userTexts);
}

export function round2FinalLines(c: Round2Ctx, env: Env = process.env): string {
  if (c.isCrisisAdjacent || !replyQualityLangOk(c.lang, env)) return "";
  const lines: string[] = [];
  if (isHonestNowOn(env)) lines.push(HONEST_NOW_LINE);
  if (isStoryOnceOn(env) && c.noStoryOffered && !c.isClosureIntent) lines.push(storyOnceLine(c.lang));
  // Not on a greeting or the first turn (25 Dec test: "hey" ⇒ "Whoa. What's up." — the "direct reaction" hint misfired).
  if (isFreshShapeOn(env) && !c.isClosureIntent && !c.isLightCasual && c.userTurnCount >= 2) lines.push(freshShapeLine(c.lang, usedCrutches(c.assistantTexts ?? [], c.lang)));
  if (isLightLengthOn(env) && c.isLightChat && !c.isLightCasual && !c.isClosureIntent) lines.push(LIGHT_LENGTH_LINE);
  if (isInterestsOn(env) && !c.isClosureIntent && !c.lastHasEmotion && c.depth !== "deep" && c.userTurnCount >= 2) lines.push(INTERESTS_LINE);
  if (isNatural2On(env)) {
    const n = natural2Line(c.lang); if (n) lines.push(n);
    const slip = intimateSlipLine(c.lang, c.assistantTexts ?? [], c.userTexts ?? []);
    if (slip) lines.push(slip);
    const g = userGenderLine(c.lang, c.userTexts ?? []);
    if (g) lines.push(g);
    if (code(c.lang) === "ar" && isArDialectOn(env)) {
      const d = arabicDialect((c.userTexts ?? []).map((u) => withoutQuotes(u)));
      if (d) lines.push(AR_DIALECT_LINE[d]);
    }
  }
  return lines.join("\n");
}
