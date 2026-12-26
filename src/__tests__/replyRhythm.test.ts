// #254 (owner, 13 Dec 2026): "mix short and long replies". 18 Dec: mixed at RANDOM, not a fixed pattern.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { isReplyRhythmOn, sentenceCount, isLongReply, shortTurnDue, shortTurnChance, longRunLength, seededUnit, SHORT_TURN_NOTE } from "@/lib/imotara/replyRhythm";

const LONG_BN = "শুনে মনে হচ্ছে আজকের দিনটা তোমার ওপর দিয়ে অনেক ঝড় গেছে। অফিসের চাপ আর বাড়ির চিন্তা একসাথে এলে মাথা ভার হয়ে যায়। এটা খুব স্বাভাবিক। এখন একটু বসে জল খেয়েছ কি?";
const SHORT_BN = "শুনে খারাপ লাগল। এখন একটু বসে জল খেয়েছ কি?";
const LONG_HI = "लगता है आज का दिन भारी था। ऑफ़िस का दबाव और घर की चिंता साथ हों तो थकान स्वाभाविक है। तुम अकेले नहीं हो। क्या अभी थोड़ा पानी पिया?";
const LONG_EN = "That sounds like a heavy day. Work pressure and worry at home together would wear anyone down. It makes sense you feel this way. Have you had some water?";
const LONG_JA = "今日は本当に大変な一日だったようですね。仕事のプレッシャーと家のことが重なると、誰でも疲れてしまいます。そう感じるのは自然なことです。少し水を飲みましたか？";
const LONG_UR = "لگتا ہے آج کا دن بہت بھاری تھا۔ دفتر کا دباؤ اور گھر کی فکر ساتھ ہوں تو تھکن فطری ہے۔ آپ اکیلے نہیں ہیں۔ کیا آپ نے تھوڑا پانی پیا؟";

describe("long or short — every script", () => {
  it("counts sentences in Bengali, Hindi, English, Japanese, Urdu", () => {
    expect(sentenceCount(LONG_BN)).toBe(4);
    expect(sentenceCount(LONG_HI)).toBe(4);
    expect(sentenceCount(LONG_EN)).toBe(4);
    expect(sentenceCount(LONG_JA)).toBe(4);
    expect(sentenceCount(LONG_UR)).toBe(4);
    expect(sentenceCount("🙂 ...")).toBe(0);
  });

  it("4+ sentences or a lot of text is long; 2 short sentences are not", () => {
    for (const t of [LONG_BN, LONG_HI, LONG_EN, LONG_JA, LONG_UR]) expect(isLongReply(t)).toBe(true);
    expect(isLongReply(SHORT_BN)).toBe(false);
    expect(isLongReply("x ".repeat(240))).toBe(true); // 480 chars, no full stop
  });

  it("never at the start, never two short in a row, always after 4 long", () => {
    expect(shortTurnDue([])).toBe(false);
    expect(shortTurnDue([LONG_BN])).toBe(false);
    expect(shortTurnDue([LONG_BN, SHORT_BN], "x")).toBe(false);
    expect(shortTurnDue([LONG_BN, LONG_BN, SHORT_BN], "x")).toBe(false);
    expect(shortTurnDue([SHORT_BN, LONG_BN, LONG_BN, LONG_BN, LONG_BN], "any")).toBe(true);
  });

  it("the longer the run of long replies, the likelier a short one", () => {
    expect(longRunLength([SHORT_BN, LONG_BN, LONG_BN])).toBe(2);
    expect(longRunLength([LONG_BN, SHORT_BN])).toBe(0);
    expect(shortTurnChance(0)).toBe(0);
    expect(shortTurnChance(1)).toBeLessThan(shortTurnChance(2));
    expect(shortTurnChance(2)).toBeLessThan(shortTurnChance(3));
    expect(shortTurnChance(4)).toBe(1);
  });

  it("random across chats, but the same chat + turn always gives the same answer", () => {
    const hist = [SHORT_BN, LONG_BN, LONG_BN];
    const seeds = Array.from({ length: 400 }, (_, i) => `user message ${i}`);
    const shorts = seeds.filter((sd) => shortTurnDue(hist, sd)).length;
    expect(shorts).toBeGreaterThan(400 * 0.3); // ≈ 45 %
    expect(shorts).toBeLessThan(400 * 0.6);
    for (const sd of seeds.slice(0, 20)) expect(shortTurnDue(hist, sd)).toBe(shortTurnDue(hist, sd));
    const u = seededUnit("abc");
    expect(u).toBeGreaterThanOrEqual(0);
    expect(u).toBeLessThan(1);
  });

  it("over a long chat, short replies come irregularly — not every third", () => {
    // Simulate 40 conversations of 12 replies: a short reply is 'S', long 'L'.
    const patterns = new Set<string>();
    for (let c = 0; c < 40; c++) {
      const texts: string[] = [SHORT_BN];
      for (let t = 1; t < 12; t++) texts.push(shortTurnDue(texts, `chat ${c} turn ${t}`) ? SHORT_BN : LONG_BN);
      const p = texts.map((x) => (x === SHORT_BN ? "S" : "L")).join("");
      expect(p).not.toMatch(/SS/);
      expect(p).not.toMatch(/LLLLL/);
      patterns.add(p);
    }
    expect(patterns.size).toBeGreaterThan(10);
  });

  it("is OFF unless the switch says on", () => {
    expect(isReplyRhythmOn({})).toBe(false);
    expect(isReplyRhythmOn({ IMOTARA_REPLY_RHYTHM: "off" })).toBe(false);
    expect(isReplyRhythmOn({ IMOTARA_REPLY_RHYTHM: " ON " })).toBe(true);
  });

  it("the note keeps safety first and the tool choice unchanged", () => {
    expect(SHORT_TURN_NOTE).toMatch(/every safety rule above still wins/);
    expect(SHORT_TURN_NOTE).toMatch(/same steps and the same tool choice/);
    expect(SHORT_TURN_NOTE).toMatch(/Do NOT tell any story/);
  });
});

describe("wired into /api/chat-reply", () => {
  const route = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");

  it("never on crisis, goodbye, light chat or the spoken opening", () => {
    expect(route).toMatch(/const shortTurn = isReplyRhythmOn\(\) && !spokenOpening && !isCrisisAdjacent && !isClosureIntent && !isLightCasual\s*[\s\S]{0,120}?&& shortTurnDue\(assistantTexts, String\(lastUserText\)\.slice\(0, 200\), \.\.\.\(replyQualityLangOk\(resolvedLang\) && isLightLengthOn\(\) \? \[isLongReplyR2\] : \[\]\)\);/);
  });

  it("a short turn offers no checked story (empty list = tell none)", () => {
    // 18 Dec 2026: the five no-story languages (naturalSpeech.ts) come first; a short turn still offers none.
    expect(route).toContain("const verifiedStories = storiesOff || storyHardMoment ? [] : (spokenOpening || shortTurn) && verifiedStoriesPicked ? [] : verifiedStoriesPicked;");
  });

  it("the note sits after the safety reminder, the length line replaces the normal one", () => {
    const safety = route.indexOf('safetyEndReminders({ isCrisisAdjacent, isLonelyOrWantsCompany, connectOffered }, "full")');
    const note = route.indexOf('shortTurn ? SHORT_TURN_NOTE : ""');
    expect(safety).toBeGreaterThan(-1);
    expect(note).toBeGreaterThan(safety);
    expect(route).toMatch(/: shortTurn\s*\? SHORT_TURN_LENGTH/);
  });

  it("counted in the timing line (labels only)", () => {
    // #295 (26 Dec): the switch tags (sw) follow it on the same line — still labels only.
    expect(route).toMatch(/checks: checkMs, shortTurn(, sw: swTags)? \}/);
  });
});
