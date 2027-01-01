// #361 step 24 (mock-up screens 5–6): the price is on the button; nothing is spent without a tap on it.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
const read = (f: string) => readFileSync(f, "utf8");

describe("price on the button", () => {
  it("Stars: own reading tagged Free; another person's reading asks before pay=1; question shows its price", () => {
    const s = read("src/app/stars/StarsClient.tsx");
    expect(s).toMatch(/fmtTok\(tokT\.seeReading, \{ n: readingNeed\.need \}\)/);
    expect(s).toMatch(/payReading > 0 && pq \? \{ pay: "1" \}/);
    expect(s).toMatch(/setPayReading\(0\); \}, \[pq, period, system, lang\]/); // a tap never carries over
    expect(s).toMatch(/fmtTok\(tokT\.nTokens, \{ n: askPrice \}\)/);
    expect(s).toMatch(/j\.code === "needs_tokens"/);
    expect(s).toMatch(/stars-free-tag/);
  });
  it("History: insight only after 'See insight', with one request id per card", () => {
    const s = read("src/app/history/page.tsx");
    expect(s).toMatch(/fmtTok\(tokT\.seeInsight, \{ n: insight\.need \}\)/);
    expect(s).toMatch(/pay \? \{ pay: true, requestId: insightRequestIds\.current\[key\] \}/);
  });
  it("Stories: Listen shows the price; short ⇒ device voice + note", () => {
    const s = read("src/app/stories/[id]/StoryReader.tsx");
    expect(s).toMatch(/\{u\.listen\}\{tokensOn && !voice\.short \? ` · \$\{fmtTok\(tokT\.nTokens, \{ n: storyVoicePrice \}\)\}` : ""\}/);
    expect(s).toMatch(/res\.status === 402\) setShort\(true\)/);
  });
  it("Yoga: with tokens on the guided voice starts OFF (never spent without a tap) and shows its price", () => {
    const s = read("src/app/yoga/YogaClient.tsx");
    expect(s).toMatch(/if \(tokensOn && !voiceTouched\.current\) setVoiceOn\(false\)/);
    expect(s).toMatch(/fmtTok\(tokT\.guidedVoice, \{ n: yogaVoicePrice \}\)/);
  });
});
