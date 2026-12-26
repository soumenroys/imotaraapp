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
    expect(client).toMatch(/followAppVoice\(\{ listening: \(b\) => setTvListening\(b\), text: \(q\) => askForTvRef\.current\(q\) \}\)/);
    expect(client).toMatch(/askForTvRef\.current = \(q: string\) => void ask\(q, true\)/);
  });
  it("no birth details ⇒ QR to Your stars; disclaimer + astrologer line shown; Today's sky full screen", () => {
    expect(tv).toMatch(/QRCode\.toDataURL\("https:\/\/www\.imotara\.com\/stars"/);
    expect(tv).toMatch(/t\.disclaimer/);
    expect(tv).toMatch(/t4\.proContact/);
    expect(tv).toMatch(/setSkyBig\(true\)/);
  });
});
