// #204 (owner board, 29 Nov 2026): iPhone / Mac "Smart Punctuation" types ’ for ' — "I’m lonely",
// "I can’t sleep". #201 made the CRISIS patterns accept both; ~90 other feeling / tone / local-reply
// patterns were still written with a plain ' and missed the feeling. Fix: straighten ’ ‘ ʼ ＇ ONCE where
// the person's message enters (website send + the three server routes), so every pattern downstream
// sees the plain form. This file proves both halves: the miss is real, and the entry points close it.
import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import {
  straightApostrophes,
  EN_FELT_A_LOT_RE,
  isConfusedText,
  isCrisisTier2,
  LONELY_WANTS_COMPANY_REGEX,
} from "@/lib/emotion/keywordMaps";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

describe("#204 the miss is real (before) and straightening closes it (after)", () => {
  const cases: Array<[string, (t: string) => boolean]> = [
    ["It’s all too much right now", (t) => EN_FELT_A_LOT_RE.test(t)],
    ["it’s too much", (t) => EN_FELT_A_LOT_RE.test(t)],
    ["I can’t focus on anything", (t) => isConfusedText(t)],
    ["I’m lonely", (t) => LONELY_WANTS_COMPANY_REGEX.test(t)],
  ];
  it.each(cases)("%s — missed with ’, found once straightened", (curly, detect) => {
    expect(detect(curly.replace(/’/g, "'"))).toBe(true); // the pattern itself works on the plain form
    expect(detect(straightApostrophes(curly))).toBe(true); // ✅ after
  });
  it("at least one of them really was missed before (otherwise this test proves nothing)", () => {
    const missedBefore = cases.filter(([curly, detect]) => !detect(curly)).length;
    expect(missedBefore).toBeGreaterThan(0);
  });
  it("the crisis card already accepted both (#201) — unchanged", () => {
    expect(isCrisisTier2("I don’t want to live anymore")).toBe(true);
    expect(isCrisisTier2(straightApostrophes("I don’t want to live anymore"))).toBe(true);
  });
});

describe("#204 straightening changes NOTHING else", () => {
  it("every apostrophe form becomes ' — and only those", () => {
    expect(straightApostrophes("I’m ‘fine’ ʼok＇")).toBe("I'm 'fine' 'ok'");
    for (const t of ["আমি খুব একা", "मैं अकेला हूँ", "אני בודד", "我很孤独", "Je n'ai personne", "“quoted” — dash", "", "plain text"])
      expect([t, straightApostrophes(t)]).toEqual([t, t.replace(/[’‘ʼ＇]/g, "'")]);
  });
});

describe("#204 wired at every place a message enters the website", () => {
  it("website send", () => {
    expect(read("src/app/chat/page.tsx")).toContain("const text = straightApostrophes((override ?? draft).trim());");
  });
  it("/api/chat-reply — the person's messages, before `recent` is built", () => {
    const r = read("src/app/api/chat-reply/route.ts");
    const fix = r.indexOf("content: straightApostrophes(m.content)");
    expect(fix).toBeGreaterThan(0);
    expect(fix).toBeLessThan(r.indexOf("const recent = rawMessages"));
  });
  it("/api/respond — before the adult-content gate and the crisis-reply flag read it", () => {
    const r = read("src/app/api/respond/route.ts");
    const fix = r.indexOf("const message = straightApostrophes(");
    expect(fix).toBeGreaterThan(0);
    expect(fix).toBeLessThan(r.indexOf("detectAdultContent(message)"));
    expect(fix).toBeLessThan(r.indexOf("const isCrisisReply ="));
  });
  it("/api/analyze — every input's text", () => {
    const r = read("src/app/api/analyze/route.ts");
    expect(r).toContain("text: straightApostrophes(x.text)");
    expect(r).toContain("content: straightApostrophes(x.content)"); // the website sends `content` (gap found 29 Nov)
  });
});
