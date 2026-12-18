// #220 (owner, 29 Nov 2026: "mood line, 22 languages"): the chat header pill + tone card said
// "Captured N message(s)" (cloud analysis) or an English mood line (on-device). Now a mood KEY is
// shown in the person's language.
import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { ANALYSIS_LANGS } from "@/lib/imotara/analysisLines";
import { MOOD_HEADLINES, MOOD_KEYS, moodHeadlineText, moodKeyFor } from "@/lib/imotara/moodHeadlines";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const SCRIPT: Record<string, RegExp> = {
  hi: /[ऀ-ॿ]/, mr: /[ऀ-ॿ]/, bn: /[ঀ-৿]/, pa: /[਀-੿]/, gu: /[઀-૿]/,
  or: /[଀-୿]/, ta: /[஀-௿]/, te: /[ఀ-౿]/, kn: /[ಀ-೿]/, ml: /[ഀ-ൿ]/,
  ur: /[؀-ۿ]/, ar: /[؀-ۿ]/, he: /[֐-׿]/, ja: /[぀-ヿ一-鿿]/, zh: /[一-鿿]/,
  ru: /[Ѐ-ӿ]/,
};

describe("#220 every language has every mood line", () => {
  it.each([...ANALYSIS_LANGS])("%s: 11 lines, all filled, all different", (l) => {
    const lines = MOOD_KEYS.map((k) => MOOD_HEADLINES[l][k]);
    for (const t of lines) expect([l, t.trim().length > 3]).toEqual([l, true]);
    expect(new Set(lines).size).toBe(MOOD_KEYS.length);
  });
  it.each(Object.keys(SCRIPT))("%s lines are in their own script", (l) => {
    for (const k of MOOD_KEYS) expect([l, k, SCRIPT[l].test(MOOD_HEADLINES[l as keyof typeof MOOD_HEADLINES][k])]).toEqual([l, k, true]);
  });
  it("Latin-script languages carry no other script; no 'AI', no counts", () => {
    for (const l of ANALYSIS_LANGS) for (const k of MOOD_KEYS) {
      const t = MOOD_HEADLINES[l][k];
      expect([l, k, /\bAI\b|ChatGPT|Gemini|message\(s\)|Captured/.test(t)]).toEqual([l, k, false]);
      if (["en", "de", "es", "fr", "pt", "id"].includes(l)) expect([l, k, /[ऀ-෿֐-ۿ぀-鿿Ѐ-ӿ]/.test(t)]).toEqual([l, k, false]);
    }
  });
});

describe("#220 feeling → mood line", () => {
  it.each([
    ["sadness", "sadness"], ["lonely", "sadness"], ["joy", "joy"], ["fear", "fear"], ["stressed", "fear"], ["anger", "anger"],
    ["surprise", "surprise"], ["disgust", "disgust"], ["confused", "mixed"], ["", "none"], [null, "none"],
  ] as const)("%s ⇒ %s", (e, k) => expect(moodKeyFor(e)).toBe(k));
  it("neutral follows the average tone", () => {
    expect(moodKeyFor("neutral", 0.5)).toBe("calmPositive");
    expect(moodKeyFor("neutral", -0.5)).toBe("calmHeavy");
    expect(moodKeyFor("neutral", 0)).toBe("unclear");
    expect(moodKeyFor("neutral")).toBe("unclear"); // the cloud analysis has no tone signal — never "steady/calm" on "neutral" alone
  });
  it("shown in the person's language; an unknown key keeps the given headline", () => {
    expect(moodHeadlineText("sadness", "bn")).toBe(MOOD_HEADLINES.bn.sadness);
    expect(moodHeadlineText(undefined, "bn", "old")).toBe("old");
  });
});

describe("#220 wiring", () => {
  it("the cloud analysis no longer says 'Captured N message(s)'", () => {
    const r = read("src/app/api/analyze/route.ts");
    expect(r).not.toContain("Captured ${");
    expect(r).not.toContain(': "No input yet",');
    expect(r).toContain("headlineKey: lastUserText ? moodKeyFor(summaryPrimaryEmotion) : \"none\"");
  });
  it("the on-device analysis carries the key too", () => {
    expect(read("src/lib/imotara/analyzeLocal.ts")).toContain("summary: { headline, headlineKey, details }");
  });
  it("the pill, its placeholder and the tone card show the translated line", () => {
    const p = read("src/app/chat/page.tsx");
    expect(p).toContain("<span className=\"w-full truncate text-center\">{moodPill.headline}</span>");
    expect(p).toContain("{moodPill.none}");
    expect(p).toContain("line-clamp-3\">{moodPill.headline}</p>"); // tone card, small in the left panel (owner 18 Dec 2026)
    expect(p).not.toMatch(/>\s*No analysis yet\s*</);
  });
});
