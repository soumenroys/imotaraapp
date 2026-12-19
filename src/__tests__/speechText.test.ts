// 13 Dec 2026 (owner, preview 3): "a part was said in another language", "a small part was said twice".
// Measured: emoji were read aloud in English by the standard voices (Hindi "हैग" for 🤗, "आज आज … ऑन"
// around 💛) and made the HD voice babble after the sentence (2 of 3). ⇒ speechText.ts + /api/tts.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { textForSpeech, spokenWeight, hdOverran, HD_CHECK_MAX_WEIGHT, SILENT_MP3_BASE64 } from "@/lib/azure-tts/speechText";

describe("textForSpeech — emoji are never read aloud", () => {
    it("an emoji between two words becomes a pause (the exact sentences that went wrong)", () => {
        expect(textForSpeech("এটা শুনে আমার সত্যিই খুব ভালো লাগল 💛 আজ নিজের জন্য একটু সময় রেখো।"))
            .toBe("এটা শুনে আমার সত্যিই খুব ভালো লাগল, আজ নিজের জন্য একটু সময় রেখো।");
        expect(textForSpeech("तुम अकेले नहीं हो 🤗 मैं यहीं हूँ।")).toBe("तुम अकेले नहीं हो, मैं यहीं हूँ।");
    });

    it("an emoji after punctuation or at the end simply goes", () => {
        expect(textForSpeech("বাহ, দারুণ খবর! 🎉🙂")).toBe("বাহ, দারুণ খবর!");
        expect(textForSpeech("That's lovely to hear. 💛 Take a moment for yourself today.")).toBe("That's lovely to hear. Take a moment for yourself today.");
        expect(textForSpeech("🌱 Start small.")).toBe("Start small.");
    });

    it("dashes and ellipses stay — they read fine (same test)", () => {
        expect(textForSpeech("একটা ছোট্ট কাজ দিয়ে শুরু করো 🌱 — ধীরে ধীরে বাকিটা হবে…")).toBe("একটা ছোট্ট কাজ দিয়ে শুরু করো — ধীরে ধীরে বাকিটা হবে…");
    });

    it("joined emoji, skin tones, flags and keycaps go whole", () => {
        expect(textForSpeech("Family time 👨‍👩‍👧 is good.")).toBe("Family time, is good.");
        expect(textForSpeech("Well done 👍🏽 really.")).toBe("Well done, really.");
        expect(textForSpeech("Home 🇮🇳 feels warm.")).toBe("Home, feels warm.");
        expect(textForSpeech("Step 1️⃣ first.")).toBe("Step 1 first.");
        expect(textForSpeech("I love you ❤️")).toBe("I love you");
    });

    it("only emoji ⇒ nothing to say", () => {
        expect(textForSpeech("🙂")).toBe("");
        expect(textForSpeech(" 🎉 🙌 ")).toBe("");
    });

    it("⚠️ the joiners INSIDE Indic words are kept (Bengali র‍্য, Telugu ్‌)", () => {
        const bn = "র‍্যাব আর ফোন";
        const te = "ఫోన్‌ను దూరంగా పెట్టండి.";
        expect(textForSpeech(bn)).toBe(bn);
        expect(textForSpeech(te)).toBe(te);
    });

    it("text with no emoji is unchanged, in every script we speak", () => {
        for (const t of [
            "শুনে মনে হচ্ছে আজকের দিনটা তোমার ওপর দিয়ে অনেক ঝড় গেছে।",
            "क्या तुमने अभी थोड़ा पानी पिया?",
            "இன்று இரவு ஒரு முறை முயற்சி செய்வீர்களா?",
            "Tele-MANAS: 14416, 1 800 891 4416.",
            "今日はどうでしたか？",
            "کیا آپ ٹھیک ہیں؟",
        ]) expect(textForSpeech(t)).toBe(t);
    });
});

describe("hdOverran — a short HD clip that kept talking after its sentence", () => {
    const BPS = 6_000; // 48 kbit/s
    const bytes = (seconds: number) => Math.round(seconds * BPS);

    it("catches both murmurs measured on 13 Dec", () => {
        expect(hdOverran(bytes(6.36), "আজ রাতে একবার চেষ্টা করে দেখবে?")).toBe(true); // 31 chars, clean ≈ 2.7 s
        expect(hdOverran(bytes(5.06), "একটু জল খেয়ে নাও।")).toBe(true);                // 18 chars, clean 1.5–1.9 s
    });

    it("never fires on the slowest clean readings measured (with their margin)", () => {
        expect(hdOverran(bytes(1.87), "அருமை!")).toBe(false);                        // 6 chars, the tightest
        expect(hdOverran(bytes(2.7), "আজ রাতে একবার চেষ্টা করে দেখবে?")).toBe(false);
        // 180 chars at the slowest clean rate seen (10.9 chars/s)
        expect(hdOverran(bytes(180 / 10.9), "x".repeat(180))).toBe(false);
    });

    it("a number is read as words — each digit counts as four letters", () => {
        expect(spokenWeight("14416")).toBe(20);
        expect(spokenWeight("১৪৪১৬")).toBe(20);
        // Measured 13 Dec: the crisis-line sentence, Aarti, 8.71 s — the least headroom of any clean clip
        // without the digit weighting (0.89 s); with it, 2.4 s.
        const kn = "ನಿಮಗೆ ಸುರಕ್ಷಿತವಾಗಿಲ್ಲ ಎನಿಸಿದರೆ, ಈಗಲೇ ಟೆಲಿ-ಮಾನಸ್ ಸಹಾಯವಾಣಿ 14416ಕ್ಕೆ ಕರೆ ಮಾಡಿ.";
        expect(hdOverran(bytes(8.71), kn)).toBe(false);
        expect(hdOverran(bytes(8.71 + 2.2), kn)).toBe(false);
    });

    it("a slower chosen speed allows a longer clip", () => {
        const t = "আজ রাতে একবার চেষ্টা করে দেখবে?";
        expect(hdOverran(bytes(6.0), t, 1)).toBe(true);
        expect(hdOverran(bytes(6.0), t, 0.5)).toBe(false);
    });

    it("only short clips are held back (long ones stream as before)", () => {
        expect(HD_CHECK_MAX_WEIGHT).toBeGreaterThanOrEqual(60);
        expect(HD_CHECK_MAX_WEIGHT).toBeLessThanOrEqual(120);
    });
});

describe("the silent answer for an emoji-only chunk", () => {
    it("is a real, tiny MP3 (frame sync), not an empty body", () => {
        const b = Buffer.from(SILENT_MP3_BASE64, "base64");
        expect(b.length).toBeGreaterThan(500);
        expect(b.length).toBeLessThan(4_000);
        expect(b[0]).toBe(0xff);
        expect(b[1] & 0xe0).toBe(0xe0);
    });
});

describe("wired in — server for every client, and the website before chunking", () => {
    const route = fs.readFileSync(path.join(process.cwd(), "src/app/api/tts/route.ts"), "utf8");
    const page = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");

    it("/api/tts reads the cleaned text, never the raw one", () => {
        expect(route).toMatch(/const spoken = textForSpeech\(text\);/);
        expect(route).toMatch(/const escapedText = escapeXml\(spoken\);/);
        expect(route).not.toMatch(/escapeXml\(text/);
    });

    it("/api/tts answers an emoji-only chunk with silence, after sign-in and quota", () => {
        const silent = route.indexOf("SILENT_MP3_BASE64, \"base64\"");
        expect(silent).toBeGreaterThan(route.indexOf("status: 401"));
        expect(silent).toBeGreaterThan(route.indexOf("quota check done"));
    });

    it("/api/tts checks short HD clips: ask again once, then the standard voice", () => {
        const i = route.indexOf("spokenWeight(spoken) <= HD_CHECK_MAX_WEIGHT");
        expect(i).toBeGreaterThan(0);
        const block = route.slice(i, route.indexOf("streaming response at", i));
        expect(block).toMatch(/hdOverran\(audio\.byteLength/);
        expect(block).toMatch(/synthesize\(bodyXml\)/);
        expect(block).toMatch(/standardVoiceBeforeHd\(baseLang, gender\)/);
    });

    it("the website cleans before chunking (reading, early speech, browser fallback)", () => {
        expect(page).toMatch(/let {3}clean {2}= textForSpeech\(stripMarkdown\(text\)\);/);
        expect(page).toMatch(/const chunk = textForSpeech\(stripMarkdown\(text\.slice\(spokenEnd, upTo\)\)\);/);
        expect(page).toMatch(/const first = textForSpeech\(stripMarkdown\(text\.slice\(spokenEnd, cut\)\)\);/);
    });
});

// #252 🔴 safety (13 + 19 Dec 2026, measured: our real voices, read back by Azure speech-to-text, 22
// languages + English): Tamil, Telugu and Malayalam said "minus" for the hyphen in "14416-ஐ" /
// "ടെലി-മാനസ്", Punjabi said "ਘਟਾਓ" (minus) for each dash of "1800-891-4416". After this: none.
describe("textForSpeech — no hyphen is read as 'minus' (#252)", () => {
    it("a number joined to a suffix in a non-Latin script loses the hyphen", () => {
        expect(textForSpeech("டெலி-மானஸ் 14416-ஐ அழையுங்கள்.")).toBe("டெலி மானஸ் 14416ஐ அழையுங்கள்.");
        expect(textForSpeech("ടെലി-മാനസ് 14416-ൽ വിളിക്കൂ.")).toBe("ടെലി മാനസ് 14416ൽ വിളിക്കൂ.");
        expect(textForSpeech("టెలి-మానస్ 14416-కు కాల్ చేయండి.")).toBe("టెలి మానస్ 14416కు కాల్ చేయండి.");
        expect(textForSpeech("টেলি-মানস-এ ফোন করো")).toBe("টেলি মানস এ ফোন করো");
    });
    it("a phone number's dashes become spaces (7+ digits), ranges and years stay", () => {
        expect(textForSpeech("ਟੈਲੀ-ਮਾਨਸ 1800-891-4416 'ਤੇ ਫ਼ੋਨ ਕਰੋ।")).toBe("ਟੈਲੀ ਮਾਨਸ 1800 891 4416 'ਤੇ ਫ਼ੋਨ ਕਰੋ।");
        expect(textForSpeech("Call 1800-891-4416 or 14416.")).toBe("Call 1800 891 4416 or 14416.");
        expect(textForSpeech("Sleep 7-8 hours, since 2020-2021.")).toBe("Sleep 7-8 hours, since 2020-2021.");
    });
    it("Latin-script hyphens are untouched (they read correctly)", () => {
        expect(textForSpeech("Please call Tele-MANAS, a 24-hour line.")).toBe("Please call Tele-MANAS, a 24-hour line.");
        expect(textForSpeech("Ruf Tele-MANAS an, rund-um-die-Uhr.")).toBe("Ruf Tele-MANAS an, rund-um-die-Uhr.");
    });
    it("Bengali, Hindi and other in-word joiners are never touched", () => {
        expect(textForSpeech("ক্‌ষ আর ক্ষ")).toBe("ক্‌ষ আর ক্ষ");
    });
});

describe("textForSpeech — international numbers (#252)", () => {
    it("+91-9152987821 is read as digits, not 'minus'", () => {
        expect(textForSpeech("ਕਾਲ ਕਰੋ +91-9152987821")).toBe("ਕਾਲ ਕਰੋ +91 9152987821");
    });
});
