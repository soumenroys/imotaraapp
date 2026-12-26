// #334 TV (owner 26 Dec 2026, mock-up option A): Your stars on the TV app = /embed/stars?tv=1 with a
// remote-friendly layout; the TV app's microphone hears the question.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { starsTvStrings, STARS_TV_LANGS } from "@/lib/astro/starsTvStrings";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

describe("TV words", () => {
  it("22 languages, nothing empty, no AI / bot words", () => {
    expect(STARS_TV_LANGS).toHaveLength(22);
    for (const l of STARS_TV_LANGS) {
      const s = starsTvStrings(l);
      for (const [k, v] of Object.entries(s)) {
        expect(v.trim(), `${l}.${k}`).not.toBe("");
        expect(v, `${l}.${k}`).not.toMatch(/\bAI\b|chatbot|\bbot\b/i);
      }
    }
    expect(starsTvStrings("xx").scanTitle).toBe(starsTvStrings("en").scanTitle);
  });
});

describe("TV page", () => {
  const tv = read("src/app/stars/StarsTv.tsx");
  const client = read("src/app/stars/StarsClient.tsx");
  const inApp = read("src/lib/astro/inApp.ts");
  it("only inside the app with ?tv=1 (never on the public site)", () => {
    expect(inApp).toMatch(/if \(typeof window === "undefined" \|\| !inApp\(\)\) return false;/);
    expect(inApp).toMatch(/get\("tv"\) === "1"/);
  });
  it("the remote starts on 🎙️; every button shows a focus ring; fits one TV screen", () => {
    expect(tv).toMatch(/micRef\.current\?\.focus\(\)/);
    expect(tv).toMatch(/focus:ring-4 focus:ring-amber-300/);
    expect(tv).toMatch(/h-screen[^"]*overflow-hidden/);
  });
  it("🎙️ asks the app's microphone (with the page language); the heard words are asked like a typed question", () => {
    expect(client).toMatch(/askApp\(\{ type: "voice", lang \}\)/);
    expect(client).toMatch(/listening: \(b\) => setTvListening\(b\),/);
    expect(client).toMatch(/if \(q\.trim\(\)\) askForTvRef\.current\(q\); else tvConvRef\.current = false;/);
    expect(client).toMatch(/askForTvRef\.current = \(q: string\) => void ask\(q, true\)/);
  });
  // Owner 27 Dec 2026: "exactly as on the web" — one conversation, not one question per press.
  it("TV conversation: each answer is read, then the TV mic listens again; Stop / stop phrase / silence end it", () => {
    expect(client).toMatch(/if \(voiceModeRef\.current \|\| tvConvRef\.current\) listenRef\.current\(\)/);
    expect(client).toMatch(/if \(tvConvRef\.current\) \{ setTvListening\(true\); askApp\(\{ type: "voice", lang \}\); return; \}/);
    // OK on the remote while the conversation runs = stop it (endVoice also tells the app's mic to stop)
    expect(client).toMatch(/if \(tvConvRef\.current \|\| speakingId \|\| tvListening\) \{ endVoiceRef\.current\(\); return; \}/);
    expect(client).toMatch(/if \(tvConvRef\.current\) \{ tvConvRef\.current = false; setTvListening\(false\); askApp\(\{ type: "voiceStop" \}\); \}/);
    // the TV shows "speaking" for an answer read by itself, not only for the Listen button
    expect(client).toMatch(/speaking=\{Boolean\(speakingId\)\}/);
    expect(inApp).toMatch(/on\.listening\(false\); on\.text\(m\.text\); \}/);
  });
  it("no birth details ⇒ QR to Your stars; disclaimer + astrologer line shown; Today's sky full screen", () => {
    expect(tv).toMatch(/QRCode\.toDataURL\("https:\/\/www\.imotara\.com\/stars"/);
    expect(tv).toMatch(/t\.disclaimer/);
    expect(tv).toMatch(/t4\.proContact/);
    expect(tv).toMatch(/setSkyBig\(true\)/);
  });
});
