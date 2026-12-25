// replyKnow — reply quality round 3 (owner 25 Dec 2026): the counselling tools applied to THIS moment, and
// questions that help Imotara understand the person over time — en / bn / hi first, other languages later.
//
// Owner's words (25 Dec): check that the psychological tools are properly applied in every language, and that
// Imotara asks questions that help understand the person (built on their interests) — not blunt replies.
//
// Measured on our own silent test chats (25 Dec, 96 replies in 12 exam-stress chats, en/bn/hi):
//   • tools WERE used, but always the same three moves: validate → reframe → small step;
//   • "what helped you before?" 0 · "who can you talk to?" 0 · "what matters to you?" 0 · "what would you tell
//     a friend?" 0 (the classic answer to "maybe I'm just not smart enough") · sleep 1;
//   • the mood signal (route EMOTIONAL_SIGNAL_RE) missed every one of the 25 stress lines — it knows single
//     words (sad, দুঃখী, उदास) but not how people say it: "I can't focus", "মন বসছে না", "टेंशन", "not smart enough".
//
// The big toolkit in the prompt sits mid-prompt (~60k tokens) where a rule is drowned (trap 18 Dec #266); a short
// line in the FINAL CHECK works. So code names the moment and the one move that fits it; the model writes it.
// Every part has its own switch, OFF by default; never on a crisis turn (the safety rules own those).

import { replyQualityLangOk } from "@/lib/imotara/replyRound2";
import { S2_MOOD } from "@/lib/imotara/replyStage2Data";
import { S3_LANGS, S3_MOOD } from "@/lib/imotara/replyStage3Data";

type Env = Record<string, string | undefined>;
const on = (env: Env, k: string) => String(env[k] ?? "").trim().toLowerCase() === "on";
export const isMoodOn = (env: Env = process.env) => on(env, "IMOTARA_REPLY_MOOD");
export const isMoveOn = (env: Env = process.env) => on(env, "IMOTARA_REPLY_MOVE");
export const isKnowOn = (env: Env = process.env) => on(env, "IMOTARA_REPLY_KNOW");
export const isExpressOn = (env: Env = process.env) => on(env, "IMOTARA_REPLY_EXPRESS");

const code = (lang: string | null | undefined) => String(lang ?? "").trim().toLowerCase().split("-")[0];
/** a phrase list as one regex; Indic phrases may not start inside another word. */
const list = (xs: readonly string[]) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${xs.join("|")})`, "iu");

// ── 1. Mood: the everyday ways people say it ─────────────────────────────────────────────────────────
const MOOD_PHRASES = list([
  // en
  "can'?t focus", "cannot focus", "can'?t concentrate", "not (?:smart|good|clever) enough", "can'?t sleep", "couldn'?t sleep",
  "(?:so much|too much|a lot of) pressure", "pressure", "tension", "tense", "nervous", "scared", "afraid", "failing", "failed",
  "give up", "no point", "nothing (?:works|helps)", "remember nothing", "everyone[^.?!]{0,25}(?:ahead|better)", "behind everyone", "haven'?t (?:finished|done|started|covered)",
  "fed up", "sick of", "messed up", "didn'?t even", "don'?t (?:even )?feel like", "forgot (?:my|me|about me)", "left out", "ignor(?:ed|ing) me", "can'?t do (?:this|it|anything)",
  // bn
  "মন বস(?:ছে|াতে পারছি) না", "মন খারাপ", "ভালো লাগছে না", "ভাল লাগছে না", "টেনশন", "চাপ", "ভয় (?:লাগছে|করছে)", "ঘুম (?:হচ্ছে|আসছে|হয়নি) না",
  "মাথা(?:টাই)? (?:ভালো|ভাল) না", "পারব না", "পারছি না", "কিছু মনে (?:নেই|থাকছে না)", "সবাই[^।?!]{0,20}এগিয়ে", "পিছিয়ে পড়", "একা লাগছে", "শেষ হয়নি", "শেষ হচ্ছে না",
  "বিরক্ত", "অস্থির", "ঘাবড়ে", "ইচ্ছে করছে না", "পাত্তা দিল না", "ভুলে গেল", "উইশও করল না",
  // hi
  "मन नहीं लग", "मन उदास", "अच्छा नहीं लग", "टेंशन", "तनाव", "दबाव", "प्रेशर", "डर लग", "नींद नहीं", "होशियार (?:ही )?नहीं",
  "कुछ (?:भी )?याद नहीं", "मुझसे (?:बहुत )?आगे", "सिलेबस[^।?!]{0,20}नहीं", "पूरा नहीं (?:हुआ|हो)", "पीछे रह", "अकेलापन", "अकेली", "थकी", "घबरा", "रो (?:रहा|रही)", "परेशान", "बेचैन", "चिढ़", "तक नहीं किया", "मन नहीं कर रहा", "भूल (?:गई|गया)", "नज़रअंदाज़",
]);
/** True when the text carries an emotional signal the old single-word list misses. Stage-2 languages (mr … ml)
 * have their own list, used ONLY for that language — Marathi shares the Devanagari script with Hindi, so a shared
 * list would have changed Hindi too. */
export function moodPhrase(text: string, lang?: string | null): boolean {
  const t = String(text ?? "");
  if (MOOD_PHRASES.test(t)) return true;
  const s2 = lang && replyQualityLangOk(lang) ? S2_MOOD[code(lang)] ?? S3_MOOD[code(lang)] : undefined; // gated here too (defence in depth)
  if (s2 && s2.test(t)) return true;
  // a hard moment ("my parents keep asking about my marks") is an emotional message too
  const m = momentOf(t);
  return m !== null && m !== "relief" && m !== "asks_what_to_do";
}

// ── 2. The moment ⇒ the one counsellor's move that fits ─────────────────────────────────────────────
export type Moment = "flooded" | "self_label" | "anger" | "comparison" | "others_pressure" | "exhausted_effort" | "stuck_focus" | "asks_what_to_do" | "relief";
const MOMENTS: readonly [Moment, RegExp][] = [
  ["flooded", list(["panic", "can'?t breathe", "heart (?:is )?racing", "shaking", "falling apart", "can'?t (?:stop|handle) (?:it|this)",
    "দম বন্ধ", "বুক ধড়ফড়", "হাত-পা কাঁপ", "আর পারছি না", "সামলাতে পারছি না", "सांस नहीं", "साँस नहीं", "दिल (?:बहुत )?तेज़", "हाथ कांप", "और नहीं (?:सह|झेल)", "संभाल नहीं"])],
  ["self_label", list(["not (?:smart|good|clever) enough", "i'?m (?:so )?(?:stupid|useless|dumb|a failure|worthless|hopeless)",
    "মাথা(?:টাই)? (?:ভালো|ভাল) না", "আমি (?:একটা )?(?:বোকা|অপদার্থ|অকর্মা|ব্যর্থ)", "আমার দ্বারা (?:কিছু )?হবে না",
    "होशियार (?:ही )?नहीं", "मैं (?:बहुत )?(?:बेवकूफ|नालायक|बेकार|नाकाम)", "मुझसे (?:कुछ )?नहीं होगा",
    "not (?:that |very )?important to (?:anyone|anybody)", "(?:nobody|no one) (?:really )?cares about me",
    "কারও কাছে(?:ই)?[^।?!]{0,15}(?:জরুরি|দামি|গুরুত্বপূর্ণ) নই", "আমাকে কেউ (?:পাত্তা|গুরুত্ব) দেয় না",
    "किसी के लिए[^।?!]{0,15}(?:ज़रूरी|जरूरी|अहम)[^।?!]{0,10}नहीं", "मेरी (?:किसी को )?(?:परवाह|कद्र) नहीं"])],
  ["anger", list(["(?:so|really|very|honestly) (?:so )?(?:angry|mad|pissed)", "furious", "i'?m angry", "makes me (?:so )?angry",
    "রাগ (?:হচ্ছে|লাগছে|উঠছে)", "মেজাজ (?:খারাপ|গরম)", "গা জ্বলে", "गुस्सा (?:आ रहा|आता|है)", "दिमाग खराब", "ख़ून खौल|खून खौल"])],
  ["comparison", list(["everyone[^.?!]{0,25}(?:ahead|better)", "behind everyone", "others are (?:so )?(?:better|ahead)",
    "সবাই[^।?!]{0,20}এগিয়ে", "সবার থেকে পিছিয়ে", "सब[^।?!]{0,20}आगे", "सबसे पीछे"])],
  ["others_pressure", list(["parents (?:keep|always) (?:asking|saying|comparing)", "my (?:parents|family|boss) (?:expect|pressur)",
    "বাবা-?মা[^।?!]{0,25}(?:জিজ্ঞেস|বলে|চাপ)", "বাড়ি(?:র লোক)?[^।?!]{0,20}চাপ", "मम्मी-?पापा[^।?!]{0,25}(?:पूछ|कहते|दबाव)", "घर(?: वाले)?[^।?!]{0,20}दबाव"])],
  ["exhausted_effort", list(["(?:studied|worked) (?:till|until) \\d", "remember nothing", "still (?:remember|got) nothing",
    "রাত[^।?!]{0,15}পর্যন্ত পড়", "কিছু মনে (?:নেই|থাকছে না)", "रात[^।?!]{0,15}तक पढ़", "कुछ (?:भी )?याद नहीं"])],
  ["stuck_focus", list(["can'?t focus", "cannot focus", "can'?t concentrate", "মন বস(?:ছে|াতে পারছি) না", "মন লাগছে না", "मन नहीं लग"])],
  ["asks_what_to_do", list(["what should i do", "what do i do", "কী করব", "কি করব", "क्या करूँ", "क्या करूं"])],
  ["relief", list(["(?:that|this|it|you|talking to you) (?:actually |really )?help(?:s|ed)", "helped (?:a )?(?:bit|little|lot)", "feel(?:ing)? (?:a bit |a little )?(?:better|lighter)", "হালকা লাগছে", "ভালো লাগছে এখন", "हल्का (?:लग|महसूस)", "अच्छा लग रहा", "সাহায্য হল", "मदद मिली"])],
];
const NEGATION = /\b(?:not|don'?t|doesn'?t|didn'?t|never|no longer|nothing)\b|(?<![\p{L}\p{M}])(?:না|নয়|नहीं)(?![\p{L}\p{M}])/iu;
/** The moment the latest message shows (first match in the order above — flooding first), or null. */
export function momentOf(text: string): Moment | null {
  const t = String(text ?? "");
  for (const [m, re] of MOMENTS) {
    if (!re.test(t)) continue;
    // "I don't feel better" / "ভালো লাগছে না" / "अच्छा नहीं लग रहा" is not relief
    if (m === "relief" && NEGATION.test(t)) continue;
    return m;
  }
  return null;
}

/** One move per moment — how a good counsellor/friend would answer it. Words for the model, never for the user. */
const MOVE: Readonly<Record<Moment, string>> = {
  flooded: "they sound flooded right now — REGULATE FIRST: short, calm sentences, one simple grounding step (slow breath, feet on the floor, name what they can see). No insight, no questions about the past, no advice list.",
  anger: "they are angry — let the anger be okay first (it shows that something mattered to them); reflect the hurt underneath it in their own words; do not calm them down, do not defend the other person, no advice yet.",
  self_label: "they are labelling themselves ('not smart enough', 'useless') — after one warm line, gently loosen the label with ONE of: ask what they would say to a close friend who said this about themselves; or point to evidence from what they told you (they kept trying); or separate the person from the moment ('tired', not 'stupid'). Do not argue or lecture.",
  comparison: "they compare themselves with others — acknowledge it, then bring the focus back to their own path: others show only the outside, and their own small next step is what counts. One question at most.",
  others_pressure: "pressure from people close to them — validate the weight first; then gently explore what they NEED from those people or what they wish they would ask instead. Never blame the family.",
  exhausted_effort: "they tried hard and it still didn't work — name the effort honestly first; explain kindly that a tired brain stores little (sleep and short breaks help memory); then ONE small, concrete way to try differently.",
  stuck_focus: "they cannot focus — be curious before fixing: is the mind racing with worries, or is it tired and empty? A tiny first step comes only after that.",
  asks_what_to_do: "they ask what to do — give ONE clear, concrete, doable plan for now (what, how long, then rest), in plain words. Not a list of options.",
  relief: "they feel a bit lighter — enjoy it with them and name what THEY did that helped; keep it short and warm. No new problem, no homework, and no new probing question about the hard part — at most one light question about the good bit, or none.",
};
export function moveLine(m: Moment | null): string {
  return m ? `COUNSELLOR'S MOVE FOR THIS MOMENT: ${MOVE[m]}` : "";
}

// ── 3. Getting to know them — one gentle question, at the right moment ──────────────────────────────
export type KnowTopic = "helped_before" | "support_people" | "sleep_body" | "what_matters";
/** What each question is about (for the model to put in its own words) — and how to see it was already asked. */
const KNOW: Readonly<Record<KnowTopic, { ask: string; asked: RegExp }>> = {
  helped_before: {
    ask: "what has helped them before in a time like this (their own strengths and ways that worked)",
    asked: list(["helped[^.?!]{0,50}(?:before|last time)", "worked for you", "what (?:usually )?helps", "(?:anything|something) (?:that )?(?:has )?helped",
      "আগে[^।?!]{0,100}(?:কাজে|সাহায্য|কী কর|সামলে)", "কাজে লেগেছিল", "पहले[^।?!]{0,100}(?:मदद|काम आया|क्या कर|संभाल)", "काम आया हो", "कैसे संभाला"]),
  },
  support_people: {
    ask: "whether there is someone they can talk to or lean on (a friend, a sibling, someone at home)",
    asked: list(["(?:anyone|someone|who)[^.?!]{0,20}(?:talk|lean|share)", "কার (?:সঙ্গে|সাথে)[^।?!]{0,15}কথা", "কাউকে[^।?!]{0,15}বল", "किस(?:ी)? (?:से|के साथ)[^।?!]{0,15}(?:बात|शेयर)", "कोई (?:दोस्त|है)"]),
  },
  sleep_body: {
    ask: "how they are sleeping and eating these days, or how their body feels",
    asked: list(["sleep", "slept", "eating", "ঘুম", "খাওয়াদাওয়া", "नींद", "सो पा", "खाना ठीक"]),
  },
  what_matters: {
    ask: "what matters most to them in this (what they really want for themselves, apart from what others expect)",
    asked: list(["matters (?:most )?to you", "important to you", "really want for yourself", "তোমার কাছে[^।?!]{0,20}(?:জরুরি|গুরুত্বপূর্ণ)", "নিজে[^।?!]{0,15}কী চাও", "तुम्हारे लिए[^।?!]{0,20}(?:ज़रूरी|जरूरी|अहम)", "खुद क्या चाहते"]),
  },
};
const KNOW_ORDER: readonly KnowTopic[] = ["helped_before", "support_people", "what_matters", "sleep_body"];

/** The next get-to-know topic not yet asked in this chat, or null. Paced: not on the first two messages, and
 * never two replies in a row (the previous reply must not already have asked one). */
export function knowTopicFor(assistantTexts: readonly string[], userTurnCount: number): KnowTopic | null {
  if (userTurnCount < 3) return null;
  const said = assistantTexts.join("\n");
  const last = assistantTexts[assistantTexts.length - 1] ?? "";
  if (KNOW_ORDER.some((k) => KNOW[k].asked.test(last))) return null;
  return KNOW_ORDER.find((k) => !KNOW[k].asked.test(said)) ?? null;
}
export function knowLine(topic: KnowTopic | null): string {
  return topic
    ? `GET TO KNOW THEM: if it fits naturally AFTER you have answered what they said, your one question in this reply may gently ask ${KNOW[topic].ask} — in your own everyday words, linked to what they just told you, like a friend who cares (never like a form or a therapist). If they are flooded or the moment is wrong, skip it. Whatever they have told you before about themselves (what they enjoy, who they have, what helped), use it when it fits.`
    : "";
}

// ── 4. Feeling in the words — the voice reads them ──────────────────────────────────────────────────
// Owner 25 Dec: anger, sadness, laughter, a giggle in the voice. The hi/bn voices take NO style tag — they read the
// tone from the words — so the feeling must be in the text: a short real reaction first, the way a friend reacts.
// Pools from the research notes (research/chat_style_*_2026_12_25.md), only items a voice reads cleanly: no emoji,
// no "lol"/"hmm"/"oof", no stretched letters, "হা হা" with a space. Two rotating examples per turn, never one fixed
// phrase (naming a "right" phrase makes the model use it every time — trap 18 Dec).
export type Tone = "light" | "heavy" | "relief";
const POOL: Readonly<Record<"en" | "bn" | "hi", Readonly<Record<Tone, readonly string[]>>>> = {
  en: {
    light: ["Ha!", "Love that!", "No way!", "Ha, classic.", "Okay, that's brilliant."],
    heavy: ["Oh no.", "Ugh, that's rough.", "Aw, man.", "That's a lot to carry.", "No wonder you're tired."],
    relief: ["Phew!", "Oh, I'm so glad.", "What a relief.", "Okay, good, good."],
  },
  bn: {
    light: ["বাহ!", "হা হা,", "আরে বাহ!", "তাই নাকি?", "দারুণ তো!"],
    heavy: ["ইশ,", "আহা রে,", "উফ, এ তো অনেক চাপ।", "সে কী!", "শুনে খারাপ লাগল।"],
    relief: ["যাক!", "যাক, বাঁচা গেল।", "এই তো!", "শুনে ভালো লাগল।"],
  },
  hi: {
    light: ["अरे वाह!", "वाह!", "मज़ा आ गया सुनकर।", "सच में?", "क्या बात है!"],
    heavy: ["ओह,", "अरे यार,", "ये तो भारी है।", "बहुत बुरा लगा सुनकर।"],
    relief: ["चलो, अच्छा हुआ!", "चैन आया सुनकर।", "शुक्र है!"],
  },
};
/** They joked or shared good news — the only time laughter fits. */
const LIGHT_SIGNAL = list([
  "haha", "hehe", "lol", "lmao", "😂", "🤣", "😄", "😆", "funny", "hilarious", "great news", "good news", "i passed", "got the job", "we won", "finally did it",
  "হা হা", "হাহা", "হিহি", "মজার", "দারুণ খবর", "পাস করেছি", "জিতেছি", "পেয়ে গেছি",
  "हाहा", "हा हा", "हीही", "मज़ेदार", "मजेदार", "अच्छी खबर", "पास हो गया", "पास हो गई", "जीत गए", "मिल गई", "मिल गया",
]);
export function toneOf(c: { lastUserMsg: string; lastHasEmotion: boolean }): Tone | null {
  const m = momentOf(c.lastUserMsg);
  if (m === "relief") return "relief";
  if (m === "flooded") return null; // regulate first — calm, not a reaction
  if (m === "asks_what_to_do") return null; // 25 Dec test: "what should I do tonight?" got a stale "Ugh, that stings"
  if (c.lastHasEmotion || m) return "heavy";
  if (LIGHT_SIGNAL.test(String(c.lastUserMsg ?? ""))) return "light";
  return null; // plain or factual — no forced reaction
}
const startsWithAny = (text: string, xs: readonly string[]) => {
  const t = String(text ?? "").trim();
  return xs.some((x) => t.startsWith(x.replace(/[,!.।?]+$/u, "")));
};
/** The line, or "" (other languages, no tone, or the last reply already opened with a reaction — so not every reply does). */
export function expressLine(lang: string, tone: Tone | null, assistantTexts: readonly string[], userTurnCount: number): string {
  const l = code(lang);
  if (!tone || (l !== "en" && l !== "bn" && l !== "hi")) return "";
  const all = [...POOL[l].light, ...POOL[l].heavy, ...POOL[l].relief];
  const last = assistantTexts[assistantTexts.length - 1] ?? "";
  if (startsWithAny(last, all)) return "";
  const said = assistantTexts.join("\n");
  const fresh = POOL[l][tone].filter((x) => !said.includes(x.replace(/[,!.।?]+$/u, "")));
  const pool = fresh.length >= 2 ? fresh : POOL[l][tone];
  const a = pool[userTurnCount % pool.length];
  const b = pool[(userTurnCount + 1) % pool.length];
  const how =
    tone === "light"
      ? "warm and playful — a little laugh is fine, because they are light right now"
      : tone === "relief"
        ? "glad with them"
        : "soft and sorry with them — never cheerful, never laughing";
  return `SHOW THE FEELING IN YOUR WORDS (your voice reads them aloud): open with a short, real reaction to what they just said, ${how} — for example "${a}" or "${b}", or your own like it; never a reaction you already used in this chat. No emoji, no stretched letters, no "lol" or "hmm".`;
}

// ── 4b. No story in a hard moment ─────────────────────────────────────────────────────────────────
// 25 Dec blind review: 6 myths/stories landed in distress moments and only 1 fitted — e.g. Nachiketa ("he chose
// not to be bitter") told to an angry, hurt user. In these moments the move is the point, not a story.
const STORY_FREE: ReadonlySet<Moment> = new Set<Moment>(["flooded", "self_label", "anger", "others_pressure", "exhausted_effort", "asks_what_to_do"]);
/** True when no story should be offered for this reply (a hard moment, or the latest message carries stress or hurt). */
export function noStoryMoment(lastUserMsg: string, _depth?: "light" | "moderate" | "deep", lang?: string | null): boolean {
  const m = momentOf(lastUserMsg);
  if (m && STORY_FREE.has(m)) return true;
  // 2nd blind review: a Jataka / Prahlad story still came on "exams next week, half the syllabus left" — any
  // message that carries stress or hurt gets the move, not a story. Stories stay for light and curious chat.
  return moodPhrase(lastUserMsg, lang);
}

// ── 5. Stage 2 (owner 25 Dec): the other Indian languages — no phrase lists ──────────────────────────
// Hand-made phrase lists in nine more scripts would be slow to check and easy to get wrong. So for these languages
// the model itself names the moment (it reads the language well) and the line lists every move; the get-to-know
// question is paced by turn (every other message, from the 3rd); the reaction is the model's own, in that language.
export const STAGE2_LANGS: ReadonlySet<string> = new Set(["mr", "pa", "gu", "or", "ta", "te", "kn", "ml", "ur"]);
// Stage 3 (fr es de pt ru ar he zh ja id): the same — the moment lists above are en / bn / hi only.
export const STAGE3_LANGS: ReadonlySet<string> = S3_LANGS;
const MOMENT_NAMES: Readonly<Record<Moment, string>> = {
  flooded: "panicking or overwhelmed right now",
  self_label: "calling themselves stupid, useless, not good enough, or not important to anyone",
  anger: "angry at someone",
  comparison: "comparing themselves with others",
  others_pressure: "under pressure from family or people close to them",
  exhausted_effort: "tried hard and it still didn't work",
  stuck_focus: "cannot focus",
  asks_what_to_do: "asking what to do",
  relief: "feeling a bit better",
};
export const MOVE_GUIDE_LINE =
  "COUNSELLOR'S MOVE: first see which ONE of these fits their last message, then use only that move (if none fits, just answer warmly): " +
  (Object.keys(MOMENT_NAMES) as Moment[]).map((m) => `${MOMENT_NAMES[m]} → ${MOVE[m].replace(/^[^—]*— /, "")}`).join(" · ");
export const KNOW_GUIDE_LINE =
  "GET TO KNOW THEM: if it fits naturally AFTER you have answered, your one question may gently ask ONE thing you have NOT asked yet in this chat — what has helped them before in a time like this, whether there is someone they can talk to, what matters most to them in this, or how they are sleeping — in your own everyday words, like a friend who cares. Skip it if they are panicking, asked what to do, or feel better.";
export const EXPRESS_GUIDE_LINE =
  "SHOW THE FEELING IN YOUR WORDS (your voice reads them aloud): open with a short, natural spoken reaction in this language that fits their mood — soft and sorry when they are low, glad when they feel better, a little laugh only if they joked — the kind a friend says aloud, different from any reaction you already used in this chat. No emoji, no stretched letters.";

// ── Assembly ──────────────────────────────────────────────────────────────────────────────────────
export type KnowCtx = {
  lang: string;
  lastUserMsg: string;
  isCrisisAdjacent: boolean;
  isClosureIntent: boolean;
  isLightCasual: boolean;
  userTurnCount: number;
  assistantTexts: readonly string[];
  /** latest message carries an emotional signal (old list OR moodPhrase) */
  lastHasEmotion: boolean;
  /** conversation depth (detectEmotionalArc) — stage-2 languages have no phrase lists, so depth counts too */
  depth?: "light" | "moderate" | "deep";
};
function stage2Lines(c: KnowCtx, env: Env): string {
  const emotional = c.lastHasEmotion || (c.depth !== undefined && c.depth !== "light");
  const lines: string[] = [];
  // a reaction on alternate turns only (no pool here to rotate), and only when there is a feeling to react to
  if (isExpressOn(env) && (emotional || LIGHT_SIGNAL.test(c.lastUserMsg)) && c.userTurnCount % 2 === 1) lines.push(EXPRESS_GUIDE_LINE);
  if (c.isLightCasual) return lines.join("\n");
  if (isMoveOn(env) && emotional) lines.push(MOVE_GUIDE_LINE);
  if (isKnowOn(env) && emotional && c.userTurnCount >= 3 && c.userTurnCount % 2 === 1) lines.push(KNOW_GUIDE_LINE);
  return lines.join("\n");
}
export function knowFinalLines(c: KnowCtx, env: Env = process.env): string {
  if (c.isCrisisAdjacent || c.isClosureIntent || !replyQualityLangOk(c.lang, env)) return "";
  if (STAGE2_LANGS.has(code(c.lang)) || STAGE3_LANGS.has(code(c.lang))) return stage2Lines(c, env);
  const lines: string[] = [];
  if (isExpressOn(env)) lines.push(expressLine(c.lang, toneOf(c), c.assistantTexts, c.userTurnCount));
  if (c.isLightCasual) return lines.filter(Boolean).join("\n");
  const m = momentOf(c.lastUserMsg);
  if (isMoveOn(env) && m) lines.push(moveLine(m));
  // a getting-to-know question: an emotional conversation, not while flooded, not when they just asked for a plan or feel relief
  if (isKnowOn(env) && c.lastHasEmotion && m !== "flooded" && m !== "asks_what_to_do" && m !== "relief")
    lines.push(knowLine(knowTopicFor(c.assistantTexts, c.userTurnCount)));
  return lines.filter(Boolean).join("\n");
}
