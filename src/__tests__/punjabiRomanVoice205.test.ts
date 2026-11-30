// #205 (30 Nov 2026): Punjabi replies in English letters were read in a Hindi voice (1 of 3 on the website,
// 0 of 3 on the app). Read-aloud only — the reply-language detector is deliberately unchanged.
import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { looksRomanPunjabi, ttsLangWithPunjabi } from "@/lib/azure-tts/punjabiRomanVoice";
import { detectLangFromRomanHints } from "@/lib/imotara/respondRemote";

const PA = [
  "Main samajh sakda haan, tusi aaj bahut thakke hoye ho. Ki hoya, mainu dasso.",
  "Tusi kalle nahi ho, main ithe haan. Hun kiddan lag reha hai?",
  "Tuhada din kiddan gaya? Kuch gal karni hai taan dasso, main sun reha haan.",
];
const HI = [
  "Main samajh sakta hoon, aaj aapka mann bahut bhaari hai. Kya hua, mujhe batao.",
  "Aap akele nahi ho, main yahin hoon. Abhi kaisa lag raha hai?",
  "Aaj ka din kaisa gaya? Kuch baat karni ho to batao, main sun raha hoon.",
  "Koi baat nahi, dheere dheere sab theek hoga. Haan, main samajhta hoon.",
  "Tum jo mehsoos kar rahe ho woh bilkul samajh mein aata hai. Ghar pe sab kaise hain?",
];

describe("#205 read-aloud voice for Punjabi in English letters", () => {
  it.each(PA)("pa: %s", (t) => expect(ttsLangWithPunjabi(detectLangFromRomanHints(t), t)).toBe("pa"));
  it.each(HI)("hi stays hi: %s", (t) => {
    expect(looksRomanPunjabi(t)).toBe(false);
    expect(ttsLangWithPunjabi("hi", t)).toBe("hi");
  });
  it("only a 'hi' guess can become 'pa'", () => {
    expect(ttsLangWithPunjabi("or", PA[0])).toBe("or");
    expect(ttsLangWithPunjabi("en", PA[0])).toBe("en");
  });
});

describe("#205 wiring — the reply-language detector is untouched", () => {
  const SRC = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");
  it("resolveTTSLang asks ttsLangWithPunjabi after the roman hints", () => {
    const i = SRC.indexOf("function resolveTTSLang(");
    const fn = SRC.slice(i, SRC.indexOf("\n}\n", i));
    expect(fn).toContain("const voiceLang = ttsLangWithPunjabi(fromRomanHints, text);");
  });
  it("the shared detector still says Hindi for these (only the voice changed)", () => {
    for (const t of PA.slice(2)) expect(detectLangFromRomanHints(t)).toBe("hi");
  });
});
