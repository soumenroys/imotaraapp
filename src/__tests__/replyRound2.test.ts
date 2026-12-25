// Owner 25 Dec 2026 — reply quality round 2 (replyRound2.ts). Every part behind its own switch, OFF by default.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  round2FinalLines, isLongReplyR2, withoutQuotes, storyOnceLine, freshShapeLine, natural2Line,
  HONEST_NOW_LINE, LIGHT_LENGTH_LINE, INTERESTS_LINE, toldCheckedStoryText, fixQuestionMarks, fixFinalReply, usedCrutches, type Round2Ctx,
} from "@/lib/imotara/replyRound2";
import { shortTurnDue, longRunLength } from "@/lib/imotara/replyRhythm";
import { addressLevelFor } from "@/lib/imotara/addressLevel";
import { storyTextRows, STORY_TEXT_LANGS } from "@/lib/imotara/storyTexts";
import { detectStoryKeys } from "@/lib/imotara/replyVariety";

const ALL_ON = {
  IMOTARA_REPLY_HONEST_NOW: "on", IMOTARA_REPLY_STORY_ONCE: "on", IMOTARA_REPLY_FRESH: "on",
  IMOTARA_REPLY_LIGHT_LENGTH: "on", IMOTARA_REPLY_INTERESTS: "on", IMOTARA_REPLY_NATURAL2: "on",
};
const base: Round2Ctx = {
  lang: "bn", isCrisisAdjacent: false, isClosureIntent: false, noStoryOffered: true, isLightChat: true,
  isLightCasual: false, lastHasEmotion: false, depth: "light", userTurnCount: 3,
};

describe("round 2 — switches", () => {
  it("all switches off ⇒ empty (the route filters it out ⇒ prompt byte-identical)", () => {
    expect(round2FinalLines(base, {})).toBe("");
    expect(round2FinalLines({ ...base, lang: "en", depth: "deep", lastHasEmotion: true }, {})).toBe("");
  });
  it("any value other than 'on' is off", () => {
    expect(round2FinalLines(base, { IMOTARA_REPLY_HONEST_NOW: "true", IMOTARA_REPLY_FRESH: "1" })).toBe("");
  });
  it("each switch adds only its own line", () => {
    expect(round2FinalLines(base, { IMOTARA_REPLY_HONEST_NOW: "on" })).toBe(HONEST_NOW_LINE);
    expect(round2FinalLines(base, { IMOTARA_REPLY_STORY_ONCE: "on" })).toBe(storyOnceLine("bn"));
    expect(round2FinalLines(base, { IMOTARA_REPLY_FRESH: "on" })).toBe(freshShapeLine("bn"));
    expect(round2FinalLines(base, { IMOTARA_REPLY_LIGHT_LENGTH: "on" })).toBe(LIGHT_LENGTH_LINE);
    expect(round2FinalLines(base, { IMOTARA_REPLY_INTERESTS: "on" })).toBe(INTERESTS_LINE);
    expect(round2FinalLines(base, { IMOTARA_REPLY_NATURAL2: "on" })).toBe(natural2Line("bn"));
  });
});

describe("round 2 — never on a crisis turn, and the right moments only", () => {
  it("crisis ⇒ nothing at all, even with every switch on", () => {
    expect(round2FinalLines({ ...base, isCrisisAdjacent: true }, ALL_ON)).toBe("");
  });
  it("goodbye ⇒ only honesty + phrasing (no story/formula/length/curiosity lines)", () => {
    const s = round2FinalLines({ ...base, isClosureIntent: true }, ALL_ON);
    expect(s).toContain("HONEST ABOUT NOW");
    expect(s).not.toContain("NO STORY");
    expect(s).not.toContain("FRESH, NOT");
    expect(s).not.toContain("LIGHT EVERYDAY");
    expect(s).not.toContain("THEIR WORLD");
  });
  it("curiosity: not in a sad moment, not in a deep conversation, not on the first message", () => {
    expect(round2FinalLines({ ...base, lastHasEmotion: true }, ALL_ON)).not.toContain("THEIR WORLD");
    expect(round2FinalLines({ ...base, depth: "deep" }, ALL_ON)).not.toContain("THEIR WORLD");
    expect(round2FinalLines({ ...base, userTurnCount: 1 }, ALL_ON)).not.toContain("THEIR WORLD");
    expect(round2FinalLines({ ...base, depth: "moderate" }, ALL_ON)).toContain("THEIR WORLD");
  });
  it("light length: light chat only, and never on top of the one-sentence greeting mode", () => {
    expect(round2FinalLines({ ...base, isLightChat: false }, ALL_ON)).not.toContain("LIGHT EVERYDAY");
    expect(round2FinalLines({ ...base, isLightCasual: true }, ALL_ON)).not.toContain("LIGHT EVERYDAY");
  });
  it("fresh-shape: not on a greeting and not on the first message (25 Dec: 'hey' ⇒ 'Whoa. What's up.')", () => {
    expect(round2FinalLines({ ...base, isLightCasual: true }, ALL_ON)).not.toContain("FRESH, NOT");
    expect(round2FinalLines({ ...base, userTurnCount: 1 }, ALL_ON)).not.toContain("FRESH, NOT");
    expect(round2FinalLines({ ...base, userTurnCount: 2 }, ALL_ON)).toContain("FRESH, NOT");
  });
  it("honest-now names 'I heard' / 'the news says' in bn and hi too (25 Dec: শুনেছি, खबरें आ रही हैं)", () => {
    for (const w of ["শুনেছি", "सुना है", "खबरें आ रही हैं", "yes, I heard"]) expect(HONEST_NOW_LINE).toContain(w);
  });
  it("question mark rule names Bengali and Hindi", () => {
    expect(freshShapeLine("bn")).toContain("never '।'");
    expect(freshShapeLine("bn")).toContain("yes/no question"); // 25 Dec: 'ইচ্ছে করছে।' read as a statement
    expect(freshShapeLine("hi")).not.toContain("yes/no question");
  });
  it("Hindi: keep the companion's own gender the same", () => {
    expect(natural2Line("hi")).toContain("YOUR OWN gender");
  });
  it("no-story line only when no checked story is offered", () => {
    expect(round2FinalLines({ ...base, noStoryOffered: false }, ALL_ON)).not.toContain("NO STORY");
  });
});

describe("round 2 — length bar", () => {
  it("3 sentences or 300+ characters counts as long; 2 short sentences do not", () => {
    expect(isLongReplyR2("One. Two. Three.")).toBe(true);
    expect(isLongReplyR2("x".repeat(301))).toBe(true);
    expect(isLongReplyR2("That sounds tiring. What helped?")).toBe(false);
  });
  it("replyRhythm unchanged by default; the new bar only when passed in", () => {
    const three = ["One a. Two b. Three c.", "One a. Two b. Three c."];
    expect(longRunLength(three)).toBe(0); // default bar: 4+ sentences
    expect(longRunLength(three, isLongReplyR2)).toBe(2);
    expect(shortTurnDue(three, "seed")).toBe(false);
  });
});

describe("round 2 — address (তুমি / তুই) ignores quoted speech", () => {
  const msgs = [
    { role: "user", content: "হয়তো আমার মাথাটাই ভালো না" },
    { role: "assistant", content: "তুমি খুব চেষ্টা করছ। মহাভারতে কর্ণ বারবার শুনেছে, ‘তুই ওদের মতো হতে পারবি না’" },
  ];
  it("before the fix the quote flips it to তুই (the bug)", () => {
    expect(addressLevelFor("bn", msgs)?.level).toBe("তুই");
  });
  it("with quotes removed it stays তুমি", () => {
    expect(addressLevelFor("bn", msgs.map((m) => ({ ...m, content: withoutQuotes(m.content) })))?.level).toBe("তুমি");
  });
});

describe("round 2 — wiring in the route", () => {
  const route = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
  it("lines sit just before 'Now write', after the finish check", () => {
    // computed before the prompt array (keeps the final checks close to "Now write" in the source), used here:
    expect(route.indexOf("const round2Tail = round2FinalLines({")).toBeLessThan(route.indexOf("const prompt = ["));
    const i = route.indexOf("      round2Tail,\n");
    expect(i).toBeGreaterThan(route.indexOf("replyFinish ? replyFinishFinalCheck("));
    expect(i).toBeLessThan(route.indexOf('"Now write " +'));
    expect(route.slice(i, route.indexOf('"Now write " +')).length).toBeLessThan(80);
  });
  it("address fix and new length bar are behind their own switches", () => {
    expect(route).toMatch(/const addressMsgs = rqNatural2\s*\n\s*\? allMessages\.map/);
    expect(route).toContain("...(replyQualityLangOk(resolvedLang) && isLightLengthOn() ? [isLongReplyR2] : [])");
  });
  it("no line ever names a back-end vendor or says 'AI'", () => {
    const all = [HONEST_NOW_LINE, storyOnceLine("hi"), freshShapeLine("en"), LIGHT_LENGTH_LINE, INTERESTS_LINE, natural2Line("bn"), natural2Line("hi")].join("\n");
    expect(all).not.toMatch(/OpenAI|GPT|\bAI\b/);
  });
});

describe("round 2 — a checked story already told (any language)", () => {
  it("25 Dec: the Japanese bamboo story retold in Hindi — the name markers miss it, the text match does not", () => {
    const told = "एक जापानी कहानी याद आ रही है — उसमें बाँस का पौधा भारी बर्फ़ के नीचे झुक जाता है, लेकिन जैसे ही बर्फ़ फिसलती है, वो फिर से सीधा खड़ा हो जाता है।";
    expect(detectStoryKeys(told)).toEqual([]);
    expect(toldCheckedStoryText([told], "hi")).toBe(true);
  });
  it("an English Jataka retelling is found too", () => {
    expect(toldCheckedStoryText(["There's an old Jataka tale about a hare who panicked after hearing a fruit fall — the world was ending, he said, until someone traced the fear back to where it started."], "en")).toBe(true);
  });
  it("ordinary replies are not stories (25 Dec cricket chat shared 3 word-triples by chance)", () => {
    expect(toldCheckedStoryText(["अच्छा, क्रिकेट हाइलाइट्स देखना दिन की थकान के बाद एकदम सही रहता है — दिमाग को पता है कि क्या होने वाला है।"], "hi")).toBe(false);
    expect(toldCheckedStoryText(["That sounds like a long day. What would feel good right now?"], "en")).toBe(false);
    expect(toldCheckedStoryText([], "bn")).toBe(false);
  });
  it("every checked row, in every language, is recognised as itself", () => {
    for (const l of STORY_TEXT_LANGS) for (const [, native] of storyTextRows(l)) {
      if (native.split(/\s+/).length < 8 && l !== "zh" && l !== "ja") continue;
      expect(toldCheckedStoryText([native], l), `${l}: ${native.slice(0, 40)}`).toBe(true);
    }
  });
  it("route: only with the story-once switch, OR'd into the one-story-per-chat check", () => {
    const ROUTE_SRC = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
    expect(ROUTE_SRC).toMatch(/storyAlreadyToldThisChat\(assistantTexts\) \|\| usedFigures\.length > 0[\s\S]{0,160}\|\| \(replyQualityLangOk\(resolvedLang\) && isStoryOnceOn\(\) && toldCheckedStoryText\(assistantTexts, resolvedLang \|\| "en"\)\)/);
  });
});

describe("round 2 — a plain question ends with '?' (in code)", () => {
  it("25 Dec replies: bn / hi / en questions that ended in '।' or '.'", () => {
    expect(fixQuestionMarks("ক্রিকেট দেখলে মাথা হালকা হয়। কোন ম্যাচ বা কোন প্লেয়ারের খেলা দেখতে সবচেয়ে ভালো লাগে তোমার।", "bn"))
      .toBe("ক্রিকেট দেখলে মাথা হালকা হয়। কোন ম্যাচ বা কোন প্লেয়ারের খেলা দেখতে সবচেয়ে ভালো লাগে তোমার?");
    expect(fixQuestionMarks("এখন একটু আরাম নিচ্ছ, নাকি কিছু খেতে ইচ্ছে করছে।", "bn")).toBe("এখন একটু আরাম নিচ্ছ, নাকি কিছু খেতে ইচ্ছে করছে?");
    expect(fixQuestionMarks("आज ऑफिस कैसा रहा।", "hi")).toBe("आज ऑफिस कैसा रहा?");
    expect(fixQuestionMarks("এখন একটু আরাম করবে, না কি কিছু খাবে আগে।", "bn")).toBe("এখন একটু আরাম করবে, না কি কিছু খাবে আগে?");
    expect(fixQuestionMarks("Was it one of those classic Kohli chases or something totally wild.", "en")).toBe("Was it one of those classic Kohli chases or something totally wild?");
  });
  it("statements stay as they are", () => {
    for (const [t, l] of [
      ["কোনো সমস্যা নেই।", "bn"], ["মাথা কেমন যেন ঝাপসা হয়ে যায়।", "bn"], ["একটু খেয়াল করো, মনটা ঠিক কোনদিকে চলে যাচ্ছে।", "bn"],
      ["অনেকক্ষণ পরে সে জিজ্ঞেস করল, চাবিটা ঠিক কোথায় পড়েছিল।", "bn"], ["যেকোনো সময় এসে বলো।", "bn"],
      ["दिमाग को पता है कि क्या होने वाला है।", "hi"], ["कैसे भी करके आज थोड़ा आराम करो।", "hi"],
      ["When things get this dark, it can feel like nothing will change.", "en"], ["What followed was a careful, honest conversation.", "en"],
      ["क्या बताऊँ, कभी-कभी एक छोटी शुरुआत ही आगे खींच लेती है।", "hi"],
      ["What a day.", "en"], ["Have a good dinner.", "en"], ["It was 2.5 hours.", "en"], ["Wait...", "en"],
    ] as const) expect(fixQuestionMarks(t, l)).toBe(t);
  });
  it("no checked story text (bn / hi / en) is changed", () => {
    for (const [en, native] of storyTextRows("bn")) { expect(fixQuestionMarks(native, "bn")).toBe(native); expect(fixQuestionMarks(en, "en")).toBe(en); }
    for (const [, native] of storyTextRows("hi")) expect(fixQuestionMarks(native, "hi")).toBe(native);
  });
  it("other languages untouched (stage 2 / 3 have their own rules, reached only when listed)", () => {
    expect(fixQuestionMarks("Come stai.", "it")).toBe("Come stai.");
    expect(fixFinalReply("Comment ça va.", "fr", [], false, { IMOTARA_REPLY_NATURAL2: "on" })).toBe("Comment ça va.");
  });
  it("route: both reply paths, only with the switch, never on a crisis reply — and (stage 2, 25 Dec) only for a tested language", () => {
    const ROUTE_SRC = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
    expect(ROUTE_SRC).toContain('finalText = fixFinalReply(finalText, resolvedLang || "en", userTextsAll, isCrisisAdjacent);');
    expect(ROUTE_SRC).toContain('finalStreamed = fixFinalReply(finalStreamed, resolvedLang || "en", userTextsAll, isCrisisAdjacent);');
    const on = { IMOTARA_REPLY_NATURAL2: "on" };
    expect(fixFinalReply("Kaise ho. कैसे हो.", "hi", [], false, on)).toBe("Kaise ho. कैसे हो?");
    expect(fixFinalReply("कैसे हो.", "hi", [], true, on)).toBe("कैसे हो.");
    expect(fixFinalReply("कैसे हो.", "hi", [], false, {})).toBe("कैसे हो.");
    expect(fixFinalReply("இப்போ எப்படி இருக்கு.", "ta", [], false, on)).toBe("இப்போ எப்படி இருக்கு.");
  });
});

describe("round 2 — the filler words already used in this chat are named", () => {
  it("25 Dec: Hindi 'कभी-कभी' 9× in 24 replies ⇒ once used, the next reply is told not to repeat it", () => {
    const earlier = ["कभी-कभी ऐसा दिन भी आ जाता है।", "ये बिल्कुल नॉर्मल है।"];
    expect(usedCrutches(earlier, "hi")).toEqual(["कभी-कभी", "नॉर्मल / नैचुरल / स्वाभाविक / लाज़मी है"]);
    const s = round2FinalLines({ ...base, lang: "hi", assistantTexts: earlier }, ALL_ON);
    expect(s).toContain("You ALREADY used 'कभी-कभी', 'नॉर्मल / नैचुरल / स्वाभाविक / लाज़मी है'");
    expect(usedCrutches(["Sometimes it helps."], "en")).toEqual(["Sometimes"]);
    expect(usedCrutches(["মাঝে মাঝে এমন হয়।"], "bn")).toEqual(["মাঝে মাঝে"]);
  });
  it("nothing used ⇒ no extra line (and no list ⇒ same line as before)", () => {
    expect(freshShapeLine("hi", [])).toBe(freshShapeLine("hi"));
    expect(round2FinalLines({ ...base, assistantTexts: ["ঠিক আছে।"] }, ALL_ON)).not.toContain("ALREADY used");
  });
  it("only the last 6 replies count", () => {
    expect(usedCrutches(["Sometimes.", "a", "b", "c", "d", "e", "f"], "en")).toEqual([]);
  });
  it("route passes this chat's replies", () => {
    const ROUTE_SRC = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
    const r2 = ROUTE_SRC.slice(ROUTE_SRC.indexOf("const round2Tail = round2FinalLines({"));
    expect(r2).toMatch(/^const round2Tail = round2FinalLines\(\{[^}]*userTurnCount,\s*assistantTexts,\s*\}\);/);
  });
});

describe("round 2 — a stray '.' in a Hindi / Bengali reply that uses '।'", () => {
  it("becomes '।' after a native word; Dr. and English stay", () => {
    expect(fixQuestionMarks("शुरुआत तो एकदम सही हुई तुम्हारी. अगली बार कम नमक।", "hi")).toBe("शुरुआत तो एकदम सही हुई तुम्हारी। अगली बार कम नमक।");
    expect(fixQuestionMarks("डॉ. शर्मा से बात करो।", "hi")).toBe("डॉ. शर्मा से बात करो।");
    expect(fixQuestionMarks("ঠিক আছে. ভালো থেকো", "bn")).toBe("ঠিক আছে. ভালো থেকো"); // no '।' in the reply ⇒ its own style, left
    expect(fixQuestionMarks("Kohli played well. ঠিক আছে।", "bn")).toBe("Kohli played well. ঠিক আছে।");
  });
});

describe("round 2 — our own slip to তুই / तू is named (25 Dec live test)", () => {
  it("bn: last reply in তুই, user never ⇒ line", async () => {
    const { intimateSlipLine } = await import("@/lib/imotara/replyRound2");
    expect(intimateSlipLine("bn", ["তুমি ঠিক আছো?", "তুই এমন অবহেলায় মনখারাপ করছিস"], ["আমার মন খারাপ"])).toMatch(/SLIPPED INTO তুই/);
    expect(intimateSlipLine("bn", ["তুই কেমন আছিস?"], ["তুই কি জানিস?"])).toBe("");
    expect(intimateSlipLine("bn", ["তুমি কেমন আছো?"], ["ভালো"])).toBe("");
    expect(intimateSlipLine("hi", ["अब तू आराम कर"], ["थक गया हूँ"])).toMatch(/SLIPPED INTO तू/);
    expect(intimateSlipLine("en", ["thou"], [])).toBe("");
    // a quoted line in a story is not our "you"
    expect(intimateSlipLine("bn", ["মা বলেছিল, ‘তুই পারবি।’ তুমি পারবে।"], ["হুম"])).toBe("");
  });
  it("only with NATURAL2 on, and the route passes the user's texts", async () => {
    const base2 = { lang: "bn", isCrisisAdjacent: false, isClosureIntent: false, noStoryOffered: false, isLightChat: false, isLightCasual: false, lastHasEmotion: true, depth: "deep" as const, userTurnCount: 5, assistantTexts: ["তোর কষ্ট বুঝি"], userTexts: ["কষ্ট হচ্ছে"] };
    expect(round2FinalLines(base2, {})).toBe("");
    expect(round2FinalLines(base2, { IMOTARA_REPLY_NATURAL2: "on" })).toMatch(/SLIPPED/);
    const ROUTE_SRC = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
    expect(ROUTE_SRC).toContain('const userTextsAll = allMessages.filter((m) => m?.role === "user")');
    expect(ROUTE_SRC).toContain('userTexts: userTextsAll,');
  });
  it("'স্বাভাবিক' in any form is a filler to rotate away from", () => {
    expect(usedCrutches(["রাগ হওয়াটাই তো স্বাভাবিক"], "bn").length).toBe(1);
    expect(usedCrutches(["घबराहट आना भी लाज़मी है"], "hi").length).toBe(1);
  });
});

describe("stage 2 — slip to the intimate 'you' in other Indian languages", () => {
  it("named when the user never used it; Urdu not checked", async () => {
    const { intimateSlipLine } = await import("@/lib/imotara/replyRound2");
    expect(intimateSlipLine("ta", ["நீ கவலைப்படாதே"], ["எனக்கு கஷ்டமா இருக்கு"])).toMatch(/நீங்க only/);
    expect(intimateSlipLine("ta", ["நீங்க கவலைப்படாதீங்க"], ["கஷ்டம்"])).toBe("");
    expect(intimateSlipLine("mr", ["तू काळजी करू नकोस"], ["मला त्रास होतोय"])).toMatch(/तुम्ही only/);
    expect(intimateSlipLine("ml", ["നീ വിഷമിക്കേണ്ട"], ["നീ എന്ത് പറയുന്നു?"])).toBe("");
    expect(intimateSlipLine("ur", ["تو پھر کیا ہوا"], ["ہاں"])).toBe("");
  });
});

describe("blind-review fixes (25 Dec)", () => {
  it("Hindi: the user's own gender is named when their words show it", async () => {
    const { userGenderLine } = await import("@/lib/imotara/replyRound2");
    expect(userGenderLine("hi", ["शायद मैं किसी के लिए उतनी ज़रूरी हूँ ही नहीं"])).toMatch(/FEMININE/);
    expect(userGenderLine("hi", ["ठीक है, कोशिश करूँगा।"])).toMatch(/MASCULINE/);
    expect(userGenderLine("hi", ["मैं थक गई हूँ"])).toMatch(/FEMININE/);
    expect(userGenderLine("hi", ["आज बहुत टेंशन है"])).toBe("");
    expect(userGenderLine("bn", ["আমি ক্লান্ত"])).toBe("");
  });
  it("echo openers become fillers to rotate away from", () => {
    expect(usedCrutches(["তুমি বললে—জানি না, কী করব।"], "bn")).toContain("তুমি বললে… / তুমি লিখলে… (repeating their words back)");
    expect(usedCrutches(["तुम्हारा ये पूछना कि क्या करूँ"], "hi").some((x) => x.includes("repeating"))).toBe(true);
    expect(usedCrutches(["Okay. You said you were tired."], "en").some((x) => x.includes("repeating"))).toBe(true);
  });
});

describe("Bengali phrasing fixes (owner 25 Dec: fix the leftovers first)", () => {
  it("a sentence-final 'বলবে একটু' / 'কী মনে হয়' gets '?'", () => {
    expect(fixQuestionMarks("আজ ঠিক কী ভেবে এমন লাগল, বলবে একটু।", "bn")).toBe("আজ ঠিক কী ভেবে এমন লাগল, বলবে একটু?");
    expect(fixQuestionMarks("কোহলির খেলা দেখে তোমার কী মনে হয়।", "bn")).toBe("কোহলির খেলা দেখে তোমার কী মনে হয়?");
    expect(fixQuestionMarks("সত্যি বলতে, আমার তো মনে হয় তুমি পারবে।", "bn")).toBe("সত্যি বলতে, আমার তো মনে হয় তুমি পারবে।");
    // statements stay
    expect(fixQuestionMarks("তুমি পারবে।", "bn")).toBe("তুমি পারবে।");
    expect(fixQuestionMarks("যা মনে হচ্ছে, সেটা বলবে।", "bn")).toBe("যা মনে হচ্ছে, সেটা বলবে।");
    expect(fixQuestionMarks("কী মনে হয় জানো, তুমি খুব চেষ্টা করছ।", "bn")).toBe("কী মনে হয় জানো, তুমি খুব চেষ্টা করছ।");
  });
  it("Bengali keeps the LIVE phrase list (25 Dec blind review 3: the longer list was not better) + the time-frame rule", () => {
    const s = natural2Line("bn");
    expect(s).not.toContain("'মাথা খারাপ' as an answer to 'মাথাটাই ভালো না'");
    expect(s).toContain("এই ক'দিন ধরে");
    expect(natural2Line("hi")).toContain("कल तक");
    expect(natural2Line("it")).toBe(""); // stage 2 / 3 (ta …, fr …) have their own lists now — reached only when listed
  });
});

describe("our own তোকে / तुझे is repaired in the same reply (25 Dec bn retest)", () => {
  it("object / possessive forms only; not when the user uses them; quotes untouched", async () => {
    const { fixIntimatePronouns } = await import("@/lib/imotara/replyRound2");
    expect(fixIntimatePronouns("তোকে একটা কথা বলি, তোর চেষ্টাটাই আসল।", "bn", ["মন বসছে না"])).toBe("তোমাকে একটা কথা বলি, তোমার চেষ্টাটাই আসল।");
    expect(fixIntimatePronouns("তোকে একটা কথা বলি।", "bn", ["তুই বল তো"])).toBe("তোকে একটা কথা বলি।");
    expect(fixIntimatePronouns("মা বলেছিল, ‘তোর হবে।’ তোকে বিশ্বাস করি।", "bn", ["হুম"])).toBe("মা বলেছিল, ‘তোর হবে।’ তোমাকে বিশ্বাস করি।");
    expect(fixIntimatePronouns("तुझे पता है, तेरी मेहनत दिखती है।", "hi", ["थक गया"])).toBe("तुम्हें पता है, तुम्हारी मेहनत दिखती है।");
    expect(fixIntimatePronouns("তোরণ", "bn", [])).toBe("তোরণ");
    expect(fixIntimatePronouns("you", "en", [])).toBe("you");
  });
  it("route applies it on both paths, behind the en/bn/hi NATURAL2 gate, not on crisis", () => {
    const on = { IMOTARA_REPLY_NATURAL2: "on" };
    expect(fixFinalReply("তোকে বলি", "bn", [], false, on)).toBe("তোমাকে বলি");
    expect(fixFinalReply("তোকে বলি", "bn", [], true, on)).toBe("তোকে বলি");
    expect(fixFinalReply("তোকে বলি", "bn", [], false, {})).toBe("তোকে বলি");
    expect(fixFinalReply("तुला काय वाटतं", "mr", [], false, on)).toBe("तुला काय वाटतं"); // not listed yet
  });
});

describe("leftovers for English and Hindi (owner 25 Dec: all three languages)", () => {
  it("English now gets its own wrong-phrase list and the 'this conversation' time rule", () => {
    const en = natural2Line("en");
    expect(en).toContain("'Oof'");
    expect(en).toContain("drop back in anytime");
    expect(en).toContain("never a recap");
    expect(en).toContain("THIS conversation");
  });
  it("Hindi names 'मौके दिया'", () => {
    expect(natural2Line("hi")).toContain("मौका दिया");
  });
  it("a language with no list still gets nothing", () => {
    expect(natural2Line("it")).toBe("");
  });
});
