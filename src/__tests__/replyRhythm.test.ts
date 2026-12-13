// #254 (owner, 13 Dec 2026): "mix short and long replies". After two long replies, a short one.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { isReplyRhythmOn, sentenceCount, isLongReply, shortTurnDue, SHORT_TURN_NOTE } from "@/lib/imotara/replyRhythm";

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

  it("short is due only after TWO long replies in a row", () => {
    expect(shortTurnDue([])).toBe(false);
    expect(shortTurnDue([LONG_BN])).toBe(false);
    expect(shortTurnDue([LONG_BN, SHORT_BN])).toBe(false);
    expect(shortTurnDue([SHORT_BN, LONG_BN])).toBe(false);
    expect(shortTurnDue([SHORT_BN, LONG_BN, LONG_BN])).toBe(true);
    // after the short one, normal length returns
    expect(shortTurnDue([LONG_BN, LONG_BN, SHORT_BN])).toBe(false);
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
    expect(route).toMatch(/const shortTurn = isReplyRhythmOn\(\) && !spokenOpening && !isCrisisAdjacent && !isClosureIntent && !isLightCasual\s*&& shortTurnDue\(assistantTexts\);/);
  });

  it("a short turn offers no checked story (empty list = tell none)", () => {
    expect(route).toContain("const verifiedStories = (spokenOpening || shortTurn) && verifiedStoriesPicked ? [] : verifiedStoriesPicked;");
  });

  it("the note sits after the safety reminder, the length line replaces the normal one", () => {
    const safety = route.indexOf('safetyEndReminders({ isCrisisAdjacent, isLonelyOrWantsCompany, connectOffered }, "full")');
    const note = route.indexOf('shortTurn ? SHORT_TURN_NOTE : ""');
    expect(safety).toBeGreaterThan(-1);
    expect(note).toBeGreaterThan(safety);
    expect(route).toMatch(/: shortTurn\s*\? SHORT_TURN_LENGTH/);
  });

  it("counted in the timing line (labels only)", () => {
    expect(route).toContain("checks: checkMs, shortTurn }");
  });
});
