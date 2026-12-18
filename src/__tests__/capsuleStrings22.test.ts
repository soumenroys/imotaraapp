import { describe, it, expect } from "vitest";
import {
    CAPSULE_STRINGS,
    getCapsuleStrings,
    capsuleThemeName,
    fillCapsule,
    type CapsuleStrings,
} from "@/lib/imotara/capsuleStrings";

const LANGS = ["en", "hi", "bn", "mr", "ta", "te", "gu", "kn", "ml", "pa", "or", "ur", "ar", "zh", "ja", "es", "pt", "fr", "de", "ru", "he", "id"] as const;
const KEYS: (keyof Omit<CapsuleStrings, "themes" | "moods">)[] = [
    "tipTrends", "linkTrends", "tipCompanion", "linkSettings", "tipOffline", "tipUnsentLetter", "linkTryIt",
    "tipConnect", "linkConnect", "dismissTip", "loopHeader", "loopLine", "loopOpen", "loopLater", "loopSeed",
    "bellLabel", "bellEmpty", "close",
    "checkinAsk", "checkinSay", "growLine", "growLink", "handoffLine",
];
const MOODS = ["heavy", "unsettled", "somewhere", "okay", "good", "bright"] as const;
const THEMES = ["work_stress", "loneliness", "anxiety", "grief_loss", "relationship", "sleep", "self_worth", "family"] as const;
const SCRIPT: Record<string, RegExp> = {
    bn: /[\u0980-\u09FF]/, hi: /[\u0900-\u097F]/, mr: /[\u0900-\u097F]/, ta: /[\u0B80-\u0BFF]/, te: /[\u0C00-\u0C7F]/,
    gu: /[\u0A80-\u0AFF]/, kn: /[\u0C80-\u0CFF]/, ml: /[\u0D00-\u0D7F]/, pa: /[\u0A00-\u0A7F]/, or: /[\u0B00-\u0B7F]/,
    ur: /[\u0600-\u06FF]/, ar: /[\u0600-\u06FF]/, he: /[\u0590-\u05FF]/, ru: /[\u0400-\u04FF]/,
    zh: /[\u4E00-\u9FFF]/, ja: /[\u3040-\u30FF\u4E00-\u9FFF]/,
};

describe("capsule strings in 22 languages + English", () => {
    it("has exactly the expected languages", () => {
        expect(Object.keys(CAPSULE_STRINGS).sort()).toEqual([...LANGS].sort());
    });

    for (const lang of LANGS) {
        describe(lang, () => {
            const s = CAPSULE_STRINGS[lang]!;
            it("every key is a non-empty string, every theme present", () => {
                for (const k of KEYS) {
                    expect(typeof s[k], `${lang}.${k}`).toBe("string");
                    expect(s[k].trim().length, `${lang}.${k}`).toBeGreaterThan(0);
                }
                for (const t of THEMES) {
                    expect(typeof s.themes[t], `${lang}.themes.${t}`).toBe("string");
                    expect(s.themes[t].trim().length, `${lang}.themes.${t}`).toBeGreaterThan(0);
                }
            });
            it("has all six mood chips", () => {
                expect(Object.keys(s.moods).sort()).toEqual([...MOODS].sort());
                for (const m of MOODS) {
                    expect(typeof s.moods[m], `${lang}.moods.${m}`).toBe("string");
                    expect(s.moods[m].trim().length, `${lang}.moods.${m}`).toBeGreaterThan(0);
                }
            });
            it("checkinSay carries {mood} and the Grow link keeps its arrow", () => {
                expect(s.checkinSay).toContain("{mood}");
                expect(s.growLink.endsWith(" →")).toBe(true);
            });
            it("keeps the placeholders", () => {
                expect(s.loopLine).toContain("{theme}");
                expect(s.loopLine).toContain("{n}");
                expect(s.loopSeed).toContain("{theme}");
                expect(s.tipOffline).toContain("{name}");
            });
            it("never says AI or names a provider", () => {
                const all = [...KEYS.map((k) => s[k]), ...Object.values(s.themes), ...Object.values(s.moods)].join(" \n ");
                expect(all).not.toMatch(/\bAI\b/);
                expect(all).not.toMatch(/OpenAI|GPT/);
            });
            it("keeps the brand in Latin script", () => {
                expect(s.tipCompanion).toContain("Imotara");
            });
            if (lang !== "en") {
                it("is actually translated", () => {
                    const en = CAPSULE_STRINGS.en!;
                    expect(s.tipTrends).not.toBe(en.tipTrends);
                    expect(s.loopLine).not.toBe(en.loopLine);
                    expect(s.bellEmpty).not.toBe(en.bellEmpty);
                    expect(s.checkinAsk).not.toBe(en.checkinAsk);
                    expect(s.growLine).not.toBe(en.growLine);
                    expect(s.handoffLine).not.toBe(en.handoffLine);
                });
            }
            if (SCRIPT[lang]) {
                it("is written in its own script", () => {
                    expect(s.tipUnsentLetter).toMatch(SCRIPT[lang]!);
                });
            }
        });
    }
});

describe("lookup helpers", () => {
    it("normalises region tags and falls back to English", () => {
        expect(getCapsuleStrings("bn-IN")).toBe(CAPSULE_STRINGS.bn);
        expect(getCapsuleStrings(" PT-br ")).toBe(CAPSULE_STRINGS.pt);
        expect(getCapsuleStrings("xx")).toBe(CAPSULE_STRINGS.en);
        expect(getCapsuleStrings(null)).toBe(CAPSULE_STRINGS.en);
        expect(getCapsuleStrings(undefined)).toBe(CAPSULE_STRINGS.en);
    });

    it("fillCapsule replaces known tokens and leaves unknown ones", () => {
        expect(fillCapsule(CAPSULE_STRINGS.en!.loopLine, { theme: "anxiety", n: 3 })).toBe(
            "I've noticed anxiety has come up across 3 conversations. Want to sit with it together?",
        );
        expect(fillCapsule("{name} and {other}", { name: "Mira" })).toBe("Mira and {other}");
        expect(fillCapsule(CAPSULE_STRINGS.bn!.checkinSay, { mood: CAPSULE_STRINGS.bn!.moods.heavy })).toBe("আজ মনের অবস্থা: ভারী।");
    });

    it("capsuleThemeName gives the translated theme or the fallback", () => {
        expect(capsuleThemeName("bn", "loneliness", "x")).toBe("একাকীত্ব");
        expect(capsuleThemeName("hi-IN", "sleep", "x")).toBe(CAPSULE_STRINGS.hi!.themes.sleep);
        expect(capsuleThemeName("fr", "unknown_theme", "fallback")).toBe("fallback");
        expect(capsuleThemeName("fr", "toString", "fallback")).toBe("fallback");
    });
});
