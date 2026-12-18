// Owner 18 Dec 2026: "টেক্সট বক্সের প্লেসহোল্ডারটা ২২টা ভাষায় করো" — the chat box speaks the person's language.
import { describe, it, expect } from "vitest";
import * as fs from "fs";
import * as path from "path";
import { readMobileFile, hasMobileRepo } from "./helpers/siblingRepo";
import { COMPOSER_STRINGS, getComposerStrings, fillComposer, composerLangOf } from "@/lib/imotara/composerStrings";

const LANGS = ["en", "hi", "bn", "mr", "ta", "te", "gu", "kn", "ml", "pa", "or", "ur", "ar", "zh", "ja", "es", "pt", "fr", "de", "ru", "he", "id"];
const KEYS = ["placeholder", "tryExample", "recording", "transcribing", "a11yLabel", "tagline", "placeholderVoice", "tryExampleVoice"] as const;
// Each language's own script (Latin-script languages are checked for not being the English text).
const SCRIPT: Record<string, RegExp> = {
  hi: /[\u0900-\u097F]/, mr: /[\u0900-\u097F]/, bn: /[\u0980-\u09FF]/, pa: /[\u0A00-\u0A7F]/, gu: /[\u0A80-\u0AFF]/,
  or: /[\u0B00-\u0B7F]/, ta: /[\u0B80-\u0BFF]/, te: /[\u0C00-\u0C7F]/, kn: /[\u0C80-\u0CFF]/, ml: /[\u0D00-\u0D7F]/,
  ur: /[\u0600-\u06FF]/, ar: /[\u0600-\u06FF]/, he: /[\u0590-\u05FF]/, zh: /[\u4E00-\u9FFF]/, ja: /[\u3040-\u30FF\u4E00-\u9FFF]/,
  ru: /[\u0400-\u04FF]/,
};

describe("chat box words in 22 languages", () => {
  it("has exactly the 22 languages", () => {
    expect(Object.keys(COMPOSER_STRINGS).sort()).toEqual([...LANGS].sort());
  });

  it.each(LANGS)("%s: every text is there, in its own script, never the English words", (lang) => {
    const s = COMPOSER_STRINGS[lang];
    for (const k of KEYS) {
      expect(s[k].trim().length).toBeGreaterThan(2);
      if (lang !== "en") expect(s[k]).not.toBe(COMPOSER_STRINGS.en[k]);
      if (SCRIPT[lang]) expect(s[k]).toMatch(SCRIPT[lang]);
    }
    expect(s.recording).toContain("{s}");
    // owner 19 Dec 2026: the mic version tells you that you can speak — and keeps the same example
    expect(s.placeholderVoice).not.toBe(s.placeholder);
    expect(s.tryExampleVoice.length).toBeGreaterThan(s.tryExample.length - 12);
    expect(fillComposer(s.recording, { s: 6 })).toMatch(/6/);
  });

  it("English is unchanged", () => {
    expect(COMPOSER_STRINGS.en.tagline).toBe("A calm space to talk about your feelings.");
    expect(COMPOSER_STRINGS.en.placeholder).toBe("Type something you feel…");
    expect(COMPOSER_STRINGS.en.placeholderVoice).toBe("Type or speak what you feel…");
    expect(COMPOSER_STRINGS.en.tryExampleVoice).toBe("Type or say: 'I've been feeling anxious about work lately'");
    expect(COMPOSER_STRINGS.bn.placeholderVoice).toBe("লেখো বা বলো, মনে যা আসছে…"); // owner: Bengali starts with তুমি
    expect(fillComposer(COMPOSER_STRINGS.en.recording, { s: 6 })).toBe("Recording… 6s");
  });

  it("unknown or regional codes fall back sensibly", () => {
    expect(composerLangOf("bn-IN")).toBe("bn");
    expect(composerLangOf("auto")).toBe("en");
    expect(getComposerStrings(null)).toBe(COMPOSER_STRINGS.en);
  });

  it("the web chat box uses these words for every language but English", () => {
    const page = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");
    expect(page).toMatch(/placeholder=\{composerHint\}/);
    expect(page).toMatch(/composerLangOf\(voiceStatusLang\) === "en"\s*\? composerPlaceholder\s*: \(showFirstTimeTip \? composerUi\.tryExample : composerUi\.placeholder\)/);
    // owner 19 Dec 2026: mic in the box ⇒ "type or speak"
    expect(page).toMatch(/composerMicShown\s*\? \(showFirstTimeTip \? composerUi\.tryExampleVoice : composerUi\.placeholderVoice\)/);
  });

  it("is the same file as the app's copy (when the app repo sits next door)", () => {
    const app = hasMobileRepo() ? readMobileFile("src/lib/welcome/composerStrings.ts") : null;
    if (app === null) return;
    const body = (t: string) => t.split("\n").slice(4).join("\n");
    expect(body(fs.readFileSync(path.join(process.cwd(), "src/lib/imotara/composerStrings.ts"), "utf8"))).toBe(body(app));
  });
});
