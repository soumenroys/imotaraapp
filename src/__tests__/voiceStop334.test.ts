// Owner 26 Dec 2026: every voice loop stops by a button AND by a spoken stop phrase (22 languages).
// Only a WHOLE short utterance counts; a longer sentence still goes to the normal reply + crisis checks.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { isStopPhrase, normalizeUtterance, voiceStopStrings, VOICE_STOP_LANGS, STOP_PHRASE_LANGS } from "@/lib/imotara/voiceStop";

const LANGS = ["en", "bn", "hi", "mr", "gu", "pa", "or", "ta", "te", "kn", "ml", "ur", "ar", "he", "es", "fr", "pt", "de", "ru", "id", "zh", "ja"];
const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

describe("voice stop phrases", () => {
  it("covers all 22 languages (phrases + screen text)", () => {
    expect([...VOICE_STOP_LANGS].sort()).toEqual([...LANGS].sort());
    expect([...STOP_PHRASE_LANGS].sort()).toEqual([...LANGS].sort());
  });

  it("the owner's own examples stop, in chat and Your stars", () => {
    for (const s of ["আজকের মতো থাক", "আর দরকার নেই", "এবারে থামো", "থামো।", "Stop!", "That’s all for today.", "आज के लिए बस", "रुको"]) {
      expect(isStopPhrase(s, "stars"), s).toBe(true);
      expect(isStopPhrase(s, "chat"), s).toBe(true);
    }
  });

  it("the phrases the screen suggests ('Or just say …') really stop, in every language", () => {
    for (const l of LANGS) {
      const said = voiceStopStrings(l).sayStop.match(/[“«„「]([^”»“」]+)[”»“」]/g) ?? [];
      expect(said.length, l).toBeGreaterThanOrEqual(1);
      for (const q of said) {
        const p = q.slice(1, -1);
        expect(isStopPhrase(p, "chat"), `${l}: ${p}`).toBe(true);
      }
    }
  });

  it("only the whole utterance counts — longer sentences go to the normal reply", () => {
    for (const s of [
      "I want everything to stop",
      "I want it all to stop",
      "please make the pain stop",
      "stop asking me about my job, tell me about my home",
      "আমি সব থামিয়ে দিতে চাই",
      "আর বাঁচার দরকার নেই",
      "मैं सब कुछ बंद करना चाहता हूँ",
      "when will my job change",
      "",
      "   ",
    ]) {
      expect(isStopPhrase(s, "stars"), s).toBe(false);
      expect(isStopPhrase(s, "chat"), s).toBe(false);
    }
  });

  it("despair-like words stop Your stars but NEVER Imotara chat", () => {
    for (const s of ["I'm done", "I’m done.", "enough", "that's enough", "বস", "যথেষ্ট", "अनेक", "बहुत हुआ", "хватит", "basta"]) {
      expect(isStopPhrase(s, "chat"), s).toBe(false);
    }
    for (const s of ["I'm done", "enough", "যথেষ্ট", "बहुत हुआ", "хватит"]) expect(isStopPhrase(s, "stars"), s).toBe(true);
  });

  it("normalises curly apostrophes, punctuation and spacing", () => {
    expect(normalizeUtterance("  That’s   ALL!! ")).toBe("that's all");
    expect(normalizeUtterance("থামো।")).toBe("থামো");
  });

  it("unknown language falls back to English screen text", () => {
    expect(voiceStopStrings("xx")).toEqual(voiceStopStrings("en"));
  });
});

describe("voice stop wiring", () => {
  it("Your stars: spoken stop ends voice without a paid call, button is a real stop", () => {
    const s = read("src/app/stars/StarsClient.tsx");
    const ask = s.slice(s.indexOf("isStopPhrase(q"), s.indexOf("isStopPhrase(q") + 600);
    expect(ask).toMatch(/kind: "bye"/);
    expect(ask).toMatch(/endVoiceRef\.current\(\)/);
    expect(ask).toMatch(/return;/);
    expect(s.indexOf("isStopPhrase(q")).toBeLessThan(s.indexOf("/api/astro/ask"));
    expect(s).toMatch(/data-testid="stars-voice-stop"/);
    expect(s).toMatch(/data-testid="stars-voice-stop-big"/);
    expect(s).toMatch(/gen === voiceGenRef\.current/);
  });

  it("Your stars uses chat's mic: one continuous conversation that never hears itself, capsule, sound bar, cut-in", () => {
    const s = read("src/app/stars/StarsClient.tsx");
    expect(s).toMatch(/shouldListen: \(\) => voiceModeRef\.current && !speakingRef\.current && !askingRef\.current && !transcribingRef\.current/);
    expect(s).toMatch(/onTurn: \(blob\) => \{ void transcribe\(blob\); \}/); // the mic is NOT closed after each turn
    expect(s).toMatch(/<VoiceStatusStrip phase=\{phase\} strings=\{getVoiceStatusStrings\(lang\)\}/);
    expect(s).toMatch(/ref=\{levelRef\}/);
    expect(s).toMatch(/if \(speakingRef\.current\) \{ stopSpeaking\(\);/); // tap while speaking = cut in
    expect(s).toMatch(/imotara\.voice\.maxDuration\.v1/); // chat's quiet-time setting
  });

  it("'tap to cut in' exists in all 22 languages", () => {
    for (const l of LANGS) expect(voiceStopStrings(l).cutIn.length, l).toBeGreaterThan(3);
  });

  it("Imotara chat: hands-free and voice conversation check the STRICT list before sending", () => {
    const s = read("src/app/chat/page.tsx");
    expect(s).toMatch(/isStopPhrase\([^)]*"chat"\)/);
    expect(s).not.toMatch(/isStopPhrase\([^)]*"stars"\)/);
    expect((s.match(/spokenStopRef\.current\(/g) ?? []).length).toBeGreaterThanOrEqual(3);
  });
});
