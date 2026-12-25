// Owner 25 Dec 2026 — reply quality round 3 (replyKnow.ts): mood phrases, the counsellor's move for the moment,
// getting-to-know questions, and the feeling in the words. Every part behind its own switch, OFF by default.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  moodPhrase, momentOf, moveLine, knowTopicFor, knowLine, knowFinalLines, toneOf, expressLine, MOVE_GUIDE_LINE, type KnowCtx,
} from "@/lib/imotara/replyKnow";

const ALL_ON = { IMOTARA_REPLY_MOOD: "on", IMOTARA_REPLY_MOVE: "on", IMOTARA_REPLY_KNOW: "on", IMOTARA_REPLY_EXPRESS: "on" };
const base: KnowCtx = {
  lang: "en", lastUserMsg: "maybe I'm just not smart enough", isCrisisAdjacent: false, isClosureIntent: false,
  isLightCasual: false, userTurnCount: 4, assistantTexts: ["That sounds tiring.", "Exams do that.", "Mm, okay."], lastHasEmotion: true,
};

describe("round 3 — switches and gates", () => {
  it("all off ⇒ empty (prompt unchanged)", () => {
    expect(knowFinalLines(base, {})).toBe("");
    expect(knowFinalLines({ ...base, lang: "bn", lastUserMsg: "পড়তে মন বসছে না" }, {})).toBe("");
  });
  it("only 'on' is on", () => {
    expect(knowFinalLines(base, { IMOTARA_REPLY_MOVE: "true", IMOTARA_REPLY_KNOW: "1" })).toBe("");
  });
  it("never on a crisis turn or a goodbye", () => {
    expect(knowFinalLines({ ...base, isCrisisAdjacent: true }, ALL_ON)).toBe("");
    expect(knowFinalLines({ ...base, isClosureIntent: true }, ALL_ON)).toBe("");
  });
  it("light casual chat: no move, no get-to-know — only a reaction when they joked", () => {
    const light = { ...base, isLightCasual: true, lastHasEmotion: false, lastUserMsg: "haha my cat just knocked my tea over" };
    const out = knowFinalLines(light, ALL_ON);
    expect(out).toContain("SHOW THE FEELING");
    expect(out).not.toContain("COUNSELLOR'S MOVE");
    expect(out).not.toContain("GET TO KNOW");
    expect(knowFinalLines({ ...light, lastUserMsg: "what's the capital of Peru" }, ALL_ON)).toBe("");
  });
});

describe("round 3 — mood phrases (the old single-word list missed all 25 stress lines)", () => {
  const yes = [
    "I can't focus at all", "maybe I'm just not smart enough", "so much pressure from home", "I couldn't sleep",
    "পড়তে মন বসছে না", "খুব টেনশন হচ্ছে", "কিছু মনে থাকছে না", "সবাই আমার থেকে অনেক এগিয়ে",
    "my best friend didn't even wish me on my birthday", "I don't even feel like talking to her now",
    "আমার বেস্ট ফ্রেন্ড আমার জন্মদিনে একবার উইশও করল না", "मेरी बेस्ट फ्रेंड ने मेरे बर्थडे पर विश तक नहीं किया",
    "पढ़ाई में मन नहीं लग रहा", "बहुत टेंशन है", "कुछ भी याद नहीं रहता", "मैं होशियार ही नहीं हूँ",
  ];
  for (const t of yes) it(`mood: ${t}`, () => expect(moodPhrase(t)).toBe(true));
  const no = ["what's a good book to read", "আজ বাজারে গিয়েছিলাম", "कल मैच देखा"];
  for (const t of no) it(`no mood: ${t}`, () => expect(moodPhrase(t)).toBe(false));
  it("route: MOOD off ⇒ exactly the old test", () => {
    const route = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
    expect(route).toContain("const lastHasEmotion = EMOTIONAL_SIGNAL_RE.test(lastUserMsg) || (replyQualityLangOk(resolvedLang) && isMoodOn() && moodPhrase(lastUserMsg, resolvedLang));");
  });
});

describe("round 3 — the moment", () => {
  const cases: [string, string][] = [
    ["I'm panicking, my heart is racing", "flooded"],
    ["আর পারছি না, দম বন্ধ লাগছে", "flooded"],
    ["maybe I'm just not smart enough", "self_label"],
    ["আমার মাথাটাই ভালো না", "self_label"],
    ["मैं होशियार ही नहीं हूँ", "self_label"],
    ["everyone else seems so far ahead", "comparison"],
    ["সবাই আমার থেকে অনেক এগিয়ে", "comparison"],
    ["मम्मी-पापा बार-बार पूछते हैं", "others_pressure"],
    ["I studied till 2 and still remember nothing", "exhausted_effort"],
    ["কিছু মনে থাকছে না", "exhausted_effort"],
    ["I can't focus", "stuck_focus"],
    ["पढ़ाई में मन नहीं लग रहा", "stuck_focus"],
    ["what should I do", "asks_what_to_do"],
    ["এখন কী করব", "asks_what_to_do"],
    ["we've been friends for 8 years. I'm honestly so angry", "anger"],
    ["সত্যি খুব রাগ হচ্ছে", "anger"],
    ["सच में बहुत गुस्सा आ रहा है", "anger"],
    ["maybe I'm just not that important to anyone", "self_label"],
    ["হয়তো আমি কারও কাছেই অতটা জরুরি নই", "self_label"],
    ["शायद मैं किसी के लिए उतनी ज़रूरी हूँ ही नहीं", "self_label"],
    ["ok. talking to you helped a bit, thanks", "relief"],
    ["that actually helps, feeling a bit lighter", "relief"],
    ["এখন একটু হালকা লাগছে", "relief"],
    ["अब थोड़ा हल्का लग रहा है", "relief"],
  ];
  for (const [t, m] of cases) it(`${m}: ${t}`, () => expect(momentOf(t)).toBe(m));
  it("a negated relief is not relief", () => {
    expect(momentOf("I don't feel better at all")).not.toBe("relief");
    expect(momentOf("না, হালকা লাগছে না")).not.toBe("relief");
    expect(momentOf("nothing helped a bit")).not.toBe("relief");
  });
  it("nothing ⇒ null ⇒ no line", () => {
    expect(momentOf("tell me about cricket")).toBeNull();
    expect(moveLine(null)).toBe("");
  });
  it("a move is added only with MOVE on", () => {
    expect(knowFinalLines(base, { IMOTARA_REPLY_MOVE: "on" })).toContain("friend");
  });
});

describe("round 3 — getting to know them", () => {
  it("not before the 3rd message", () => {
    expect(knowTopicFor([], 2)).toBeNull();
  });
  it("first topic is what helped before; then the next not yet asked", () => {
    expect(knowTopicFor(["a", "b"], 3)).toBe("helped_before");
    expect(knowTopicFor(["What helped you before when exams got like this?", "ok", "fine"], 5)).toBe("support_people");
  });
  it("never two replies in a row", () => {
    expect(knowTopicFor(["fine", "Is there someone you can talk to about this?"], 5)).toBeNull();
  });
  it("bn / hi asked forms are seen", () => {
    expect(knowTopicFor(["আগে এমন হলে কী করে সামলেছিলে?", "ঠিক"], 4)).toBe("support_people");
    expect(knowTopicFor(["पहले ऐसा लगा था तब क्या करते थे?", "ठीक"], 4)).toBe("support_people");
  });
  it("not while flooded, not when they asked for a plan, not on relief", () => {
    const env = { IMOTARA_REPLY_KNOW: "on" };
    expect(knowFinalLines({ ...base, lastUserMsg: "I'm panicking" }, env)).toBe("");
    expect(knowFinalLines({ ...base, lastUserMsg: "what should I do" }, env)).toBe("");
    expect(knowFinalLines({ ...base, lastUserMsg: "that helps, feeling lighter" }, env)).toBe("");
    expect(knowFinalLines(base, env)).toContain("GET TO KNOW THEM");
  });
  it("no emotion ⇒ no get-to-know question", () => {
    expect(knowFinalLines({ ...base, lastHasEmotion: false, lastUserMsg: "ok" }, { IMOTARA_REPLY_KNOW: "on" })).toBe("");
  });
  it("knowLine(null) is empty", () => expect(knowLine(null)).toBe(""));
});

describe("round 3 — feeling in the words", () => {
  it("tone: relief / heavy / light / none; flooded gets none (calm, not a reaction)", () => {
    expect(toneOf({ lastUserMsg: "that helps, feeling lighter", lastHasEmotion: false })).toBe("relief");
    expect(toneOf({ lastUserMsg: "I'm so tired of this", lastHasEmotion: true })).toBe("heavy");
    expect(toneOf({ lastUserMsg: "হা হা, দারুণ খবর! পাস করেছি", lastHasEmotion: false })).toBe("light");
    expect(toneOf({ lastUserMsg: "I'm panicking", lastHasEmotion: true })).toBeNull();
    expect(toneOf({ lastUserMsg: "what time is it in Paris", lastHasEmotion: false })).toBeNull();
  });
  it("only en/bn/hi for now", () => {
    expect(expressLine("ta", "heavy", [], 3)).toBe("");
    expect(expressLine("bn", "heavy", [], 3)).toContain("SHOW THE FEELING");
  });
  it("heavy never laughs", () => {
    for (let n = 0; n < 6; n++) for (const l of ["en", "bn", "hi"]) {
      const s = expressLine(l, "heavy", [], n);
      expect(s).toMatch(/never laughing/);
      expect(s).not.toMatch(/Ha!|হা হা|हाहा|वाह/);
    }
  });
  it("examples rotate and skip ones already used", () => {
    expect(expressLine("en", "heavy", [], 0)).not.toBe(expressLine("en", "heavy", [], 1));
    const s = expressLine("en", "heavy", ["Oh no. That's hard.", "ok"], 0);
    expect(s).not.toContain('"Oh no."');
  });
  it("not every reply: skipped right after a reply that opened with a reaction", () => {
    expect(expressLine("bn", "heavy", ["ইশ, শুনে খারাপ লাগল।"], 3)).toBe("");
  });
  it("no TTS-unsafe items in the examples", () => {
    for (let n = 0; n < 6; n++) for (const l of ["en", "bn", "hi"]) for (const t of ["light", "heavy", "relief"] as const) {
      const ex = expressLine(l, t, [], n).match(/for example "([^"]+)" or "([^"]+)"/);
      expect(ex).not.toBeNull();
      for (const x of [ex![1], ex![2]]) {
        expect(x).not.toMatch(/\p{Extended_Pictographic}|lol|hmm|oof|(.)\1\1|…/iu);
      }
    }
  });
});

describe("round 3 — route wiring", () => {
  const route = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
  it("computed before the prompt, placed right after round2Tail, just before 'Now write'", () => {
    expect(route.indexOf("const knowTail = knowFinalLines({")).toBeGreaterThan(0);
    expect(route.indexOf("const knowTail = knowFinalLines({")).toBeLessThan(route.indexOf("const prompt = ["));
    const i = route.indexOf("      knowTail,\n");
    expect(i).toBeGreaterThan(route.indexOf("      round2Tail,\n"));
    expect(route.slice(i, route.indexOf('"Now write " +')).length).toBeLessThan(40);
  });
});

describe("round 3 — fixes after the 25 Dec live test", () => {
  it("'what helped before' in other words is seen as asked (it was asked twice)", () => {
    expect(knowTopicFor(["Has anything helped you get started on tough days before, even a little?", "ok", "fine"], 5)).toBe("support_people");
    expect(knowTopicFor(["वैसे, जब पहले मन नहीं लगा था या ऐसे ही पीछे फील किया था, तब किसी एक चीज़ ने थोड़ा भी मदद की थी क्या?", "ठीक", "हाँ"], 5)).toBe("support_people");
  });
  it("no reaction opener when they ask what to do", () => {
    expect(toneOf({ lastUserMsg: "ok I'll try that. what should I do tonight?", lastHasEmotion: false })).toBeNull();
  });
});

describe("stage 2 — other Indian languages (no phrase lists)", () => {
  const S2 = { ...ALL_ON, IMOTARA_REPLY_QUALITY_LANGS: "en,bn,hi,ta" };
  const ta: KnowCtx = { ...base, lang: "ta", lastUserMsg: "எனக்கு ரொம்ப கஷ்டமா இருக்கு", lastHasEmotion: false, depth: "moderate", userTurnCount: 3 };
  it("all off ⇒ empty", () => expect(knowFinalLines(ta, {})).toBe(""));
  it("emotional (by depth) ⇒ move guide + know guide on odd turns + feeling line", () => {
    const out = knowFinalLines(ta, S2);
    expect(out).toContain("COUNSELLOR'S MOVE: first see which ONE");
    expect(out).toContain("GET TO KNOW THEM");
    expect(out).toContain("SHOW THE FEELING");
  });
  it("even turn ⇒ no get-to-know and no reaction (not every reply)", () => {
    const out = knowFinalLines({ ...ta, userTurnCount: 4 }, S2);
    expect(out).toContain("COUNSELLOR'S MOVE");
    expect(out).not.toContain("GET TO KNOW");
    expect(out).not.toContain("SHOW THE FEELING");
  });
  it("light, no feeling ⇒ nothing; crisis / goodbye ⇒ nothing", () => {
    expect(knowFinalLines({ ...ta, depth: "light" }, S2)).toBe("");
    expect(knowFinalLines({ ...ta, isCrisisAdjacent: true }, S2)).toBe("");
    expect(knowFinalLines({ ...ta, isClosureIntent: true }, S2)).toBe("");
  });
  it("move guide covers every moment and keeps the en/bn/hi moves", () => {
    expect(MOVE_GUIDE_LINE).toMatch(/angry at someone → let the anger be okay/);
    expect(MOVE_GUIDE_LINE).toMatch(/panicking or overwhelmed right now → REGULATE FIRST/);
  });
  it("default language list (en,bn,hi) ⇒ Tamil untouched", () => {
    expect(knowFinalLines(ta, ALL_ON)).toBe("");
  });
  it("foreign languages untouched (stage 3 later)", () => {
    expect(knowFinalLines({ ...ta, lang: "fr" }, S2)).toBe("");
  });
});

describe("no story in a hard moment (blind review 25 Dec)", () => {
  it("anger / self-blame / exhausted / what-to-do ⇒ no story; light chat keeps stories", async () => {
    const { noStoryMoment } = await import("@/lib/imotara/replyKnow");
    expect(noStoryMoment("সত্যি খুব রাগ হচ্ছে", "moderate")).toBe(true);
    expect(noStoryMoment("tell me about the hills", "light")).toBe(false);
    expect(noStoryMoment("my exams start next week and I haven't finished half the syllabus", "moderate")).toBe(true);
    expect(noStoryMoment("হয়তো আমি কারও কাছেই অতটা জরুরি নই", "deep")).toBe(true);
    expect(noStoryMoment("अब उससे बात करने का भी मन नहीं कर रहा", "deep")).toBe(true);
    expect(noStoryMoment("I like the hills more than the beach", "light")).toBe(false);
    const route = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
    expect(route).toContain("const storyHardMoment = replyQualityLangOk(resolvedLang) && isMoveOn() && (noStoryMoment(String(lastUserText), arc.depth, resolvedLang) || (!!prevUserText && noStoryMoment(String(prevUserText), undefined, resolvedLang)));");
  });
});

describe("relief move asks nothing new about the hard part", () => {
  it("says so", () => {
    expect(moveLine("relief")).toContain("no new probing question");
  });
});
