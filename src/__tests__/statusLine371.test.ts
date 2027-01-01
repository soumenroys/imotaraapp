// #371 (owner 01 Jan 2027, look A "one live line"): wherever Imotara loads or works, a live status line says
// what is happening; Stars speaks in pieces so the voice starts quickly instead of after a long silence.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { speechPieces } from "@/lib/voice/speechPieces";

const ROOT = join(__dirname, "..", "..");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const LANGS = ["en", "hi", "bn", "mr", "ta", "te", "kn", "ml", "gu", "pa", "or", "ur", "ar", "he", "de", "es", "fr", "pt", "ru", "zh", "ja", "id"];

describe("#371 speechPieces", () => {
  it("keeps short text as one piece", () => {
    expect(speechPieces("Hello there.")).toEqual(["Hello there."]);
  });
  it("makes a short first piece, then bigger ones, losing no words", () => {
    const s = Array.from({ length: 30 }, (_, i) => `Sentence number ${i} is here.`).join(" ");
    const parts = speechPieces(s);
    expect(parts.length).toBeGreaterThan(2);
    expect(parts[0].length).toBeLessThanOrEqual(180);
    expect(parts.join(" ")).toBe(s);
  });
  it("splits at Indian, Arabic/Urdu and CJK full stops", () => {
    const long = (end: string, sep: string) => Array.from({ length: 20 }, () => "ক খ গ ঘ ঙ চ ছ জ ঝ ঞ ট ঠ ড ঢ ণ" + end).join(sep);
    expect(speechPieces(long("।", " ")).length).toBeGreaterThan(1);
    expect(speechPieces(long("؟", " ")).length).toBeGreaterThan(1);
    expect(speechPieces(long("。", "")).length).toBeGreaterThan(1);
  });
  it("never returns nothing", () => {
    expect(speechPieces("")).toEqual([""]);
  });
});

describe("#371 status words in 22 languages", () => {
  const dir = "src/lib/lang/pageText/status";
  const en = JSON.parse(read(`${dir}/en.json`));
  it("has every language file", () => {
    const files = readdirSync(join(ROOT, dir)).filter((f) => f.endsWith(".json")).map((f) => f.replace(".json", ""));
    for (const l of LANGS) expect(files).toContain(l);
  });
  for (const l of LANGS) {
    it(`${l}: same keys as English, none empty, no banned words`, () => {
      const t = JSON.parse(read(`${dir}/${l}.json`));
      expect(Object.keys(t).sort()).toEqual(Object.keys(en).sort());
      for (const v of Object.values(t)) {
        expect(String(v).trim().length).toBeGreaterThan(0);
        expect(String(v)).not.toMatch(/\bAI\b|chatbot|\bbot\b/i);
      }
    });
  }
  it("is a page-text id", () => {
    expect(read("src/lib/lang/pageText/loaders.ts")).toMatch(/"status"/);
  });
});

describe("#371 the line is shown where Imotara loads or works", () => {
  it("Stars: reading, question, voice getting ready, page opening — and speaks in pieces", () => {
    const s = read("src/app/stars/StarsClient.tsx");
    for (const id of ["stars-reading-status", "stars-ask-status", "stars-voice-status"]) expect(s).toContain(id);
    expect(s).toContain("speechPieces(");
    expect(s).toMatch(/chunkIndex:\s*i\b/); // only piece 0 counts toward the allowance
    expect(read("src/app/stars/StarsTv.tsx")).toContain("stars-tv-status");
  });
  it("chat: opening + understanding/writing next to the typing dots", () => {
    const s = read("src/app/chat/page.tsx");
    expect(s).toContain("chat-open-status");
    expect(s).toContain("chat-reply-status");
  });
  it("stories, yoga, tokens, history", () => {
    expect(read("src/app/stories/[id]/StoryReader.tsx")).toContain("story-voice-status");
    expect(read("src/app/yoga/YogaClient.tsx")).toContain("yoga-voice-status");
    expect(read("src/app/tokens/page.tsx")).toContain("tokens-status");
    expect(read("src/app/history/page.tsx")).toContain("history-status");
  });
  it("opening screens: whole site, Stars, Stars inside the app (neutral words before the access check)", () => {
    expect(read("src/app/loading.tsx")).toContain("st.openingImotara");
    expect(read("src/app/stars/page.tsx")).toContain('<StatusFallback k="openingStars" />');
    const embed = read("src/app/embed/stars/page.tsx") + read("src/app/embed/stars/EmbedStars.tsx");
    expect(embed).not.toContain("fallback={null}");
    expect(embed).toContain('<StatusFallback k="loading" />');
    expect(embed).not.toContain('k="openingStars"');
  });
  it("is announced politely to screen readers", () => {
    const s = read("src/components/imotara/StatusLine.tsx");
    expect(s).toContain('role="status"');
    expect(s).toContain('aria-live="polite"');
    expect(s).toContain("motion-reduce:hidden");
  });
});
