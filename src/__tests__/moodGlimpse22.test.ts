// #205 (owner, 29 Nov 2026: "start 1 and 2"): the "Mood glimpse" line + heading were English for every
// language — a Japanese message got "You seem a bit low…". Now 6 lines + heading × 22 languages, shown in
// the language the crisis card uses.
import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { MOOD_GLIMPSE, MOOD_GLIMPSE_KEYS, moodGlimpseLabel, moodGlimpseText } from "@/lib/imotara/moodGlimpse";
import { CRISIS_BANNER_BY_LANG } from "@/lib/safety/crisisCopy";
import { crisisBannerLangFor } from "@/app/chat/page";

const SCRIPT: Record<string, RegExp> = {
  hi: /[ऀ-ॿ]/, mr: /[ऀ-ॿ]/, bn: /[ঀ-৿]/, pa: /[਀-੿]/, gu: /[઀-૿]/, or: /[଀-୿]/,
  ta: /[஀-௿]/, te: /[ఀ-౿]/, kn: /[ಀ-೿]/, ml: /[ഀ-ൿ]/, ur: /[؀-ۿ]/, ar: /[؀-ۿ]/,
  he: /[֐-׿]/, ja: /[぀-ヿ一-鿿]/, zh: /[一-鿿]/, ru: /[Ѐ-ӿ]/,
};

describe("#205 every language has every mood-glimpse line", () => {
  it("the same 22 languages as the crisis card", () => {
    expect(Object.keys(MOOD_GLIMPSE).sort()).toEqual(Object.keys(CRISIS_BANNER_BY_LANG).sort());
  });
  it.each(Object.keys(MOOD_GLIMPSE))("%s: 6 lines + heading, filled, all different, not English", (l) => {
    const e = MOOD_GLIMPSE[l];
    const lines = [...MOOD_GLIMPSE_KEYS.map((k) => e[k]), e.label];
    for (const t of lines) expect([l, t.trim().length > 3]).toEqual([l, true]);
    expect(new Set(lines).size).toBe(lines.length);
    if (l !== "en") for (const k of MOOD_GLIMPSE_KEYS) expect([l, k, e[k] === MOOD_GLIMPSE.en[k]]).toEqual([l, k, false]);
    if (SCRIPT[l]) for (const t of lines) expect([l, t, SCRIPT[l].test(t)]).toEqual([l, t, true]);
    expect([l, e.low.includes("{name}")]).toEqual([l, true]);
    for (const t of lines) expect([l, /\bAI\b|ChatGPT|Gemini/.test(t)]).toEqual([l, false]);
  });
  it("Latin-script languages carry no other script", () => {
    for (const l of ["en", "de", "es", "fr", "pt", "id"]) for (const k of MOOD_GLIMPSE_KEYS)
      expect([l, k, /[ऀ-෿֐-ۿ぀-鿿Ѐ-ӿ]/.test(MOOD_GLIMPSE[l][k])]).toEqual([l, k, false]);
  });
  it("the companion's name goes in; an unknown language falls back to English", () => {
    expect(moodGlimpseText("low", "bn", "Mitra")).toContain("Mitra");
    expect(moodGlimpseText("low", "bn", "")).toContain("Imotara");
    expect(moodGlimpseText("joy", "xx", "Imotara")).toBe(MOOD_GLIMPSE.en.joy);
    expect(moodGlimpseLabel("ja")).toBe(MOOD_GLIMPSE.ja.label);
  });
});

describe("#205 the line follows what they wrote when no language is chosen", () => {
  const has = (l: string) => Boolean(MOOD_GLIMPSE[l]);
  it.each([
    ["とても疲れて悲しい", "ja"], ["আজ মনটা খুব খারাপ", "bn"], ["أنا حزين اليوم", "ar"], ["Estoy muy triste hoy", "es"],
    ["Мне сегодня очень грустно", "ru"], ["I feel so sad today", "en"],
  ])("%s ⇒ %s", (t, l) => expect(crisisBannerLangFor(null, [t], has, "en-US")).toBe(l));
  it("a chosen language wins", () => expect(crisisBannerLangFor("hi", ["I feel sad"], has, null)).toBe("hi"));
});

describe("#205 wiring", () => {
  const SRC = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");
  it("no English mood sentence is left in the chat page", () => {
    for (const k of MOOD_GLIMPSE_KEYS) expect(SRC).not.toContain(MOOD_GLIMPSE.en[k].split(" —")[0].split("{name}")[0]);
  });
  it("the card shows the translated heading and line, with the line's own direction", () => {
    expect(SRC).toContain("{latestMoodHint.label}</p>");
    expect(SRC).toContain("lang={latestMoodHint.lang} dir={crisisBannerDir(latestMoodHint.lang)}>{latestMoodHint.text}</p>");
    expect(SRC).not.toMatch(/>Mood glimpse<\/p>/);
  });
  it("the language comes from the stated choice, never the 'en'-defaulted state (#222 lesson)", () => {
    const i = SRC.indexOf("const latestMoodHint = useMemo(");
    expect(SRC.slice(i, i + 700)).toMatch(/crisisBannerLangFor\(\s*statedLang,/);
  });
});

describe("#205 never 'joy' or 'hope' for a message in distress", () => {
  // Found in the local check: "Estoy sola y sin esperanza" (alone and WITHOUT hope) got "I notice a little light or hope".
  it.each([
    "Estoy sola y sin esperanza", "Je suis désespérée", "Estou sem esperança", "I feel hopeless 🙂",
    "Мне очень одиноко, я больше не могу", "أشعر بالوحدة الشديدة، لم أعد أحتمل", "とても孤独で、もう耐えられない",
  ])("%s", async (t) => {
    const { getLocalMoodHint } = await import("@/app/chat/page");
    expect(["joy", "light"]).not.toContain(getLocalMoodHint(t));
  });
  it("a distressed message the feeling lists miss still gets the gentle line (Arabic, found in the local check)", async () => {
    const { getLocalMoodHint } = await import("@/app/chat/page");
    expect(getLocalMoodHint("أشعر بالوحدة الشديدة، لم أعد أحتمل")).toBe("low");
    expect(getLocalMoodHint("Hello, how are you?")).toBeNull();
  });
  it("happy messages still get the happy line", async () => {
    const { getLocalMoodHint } = await import("@/app/chat/page");
    expect(["joy", "light"]).toContain(getLocalMoodHint("I'm so happy today 😊"));
  });
});
