// #302 (owner 21 Dec 2026): the Bengali / Hindi answer pages keep every safety rule of the English ones.
import { describe, it, expect } from "vitest";
import { LANG_ANSWER_PAGES } from "@/data/answerPagesLang";
import { ANSWER_PAGES } from "@/data/answerPages";

// ⚠️ The danda । ॥ (U+0964/0965) sits in the Devanagari block but Bengali uses it too — not a leak.
const SCRIPT = { bn: /[\u0980-\u09FF]/, hi: /[\u0900-\u0963\u0966-\u097F]/ } as const;

describe("#302 Bengali / Hindi answer pages are safe", () => {
    it("each is a translation of a real English page, once per language", () => {
        const keys = LANG_ANSWER_PAGES.map((p) => `${p.lang}:${p.slug}`);
        expect(new Set(keys).size).toBe(keys.length);
        for (const p of LANG_ANSWER_PAGES) expect(ANSWER_PAGES[p.slug], p.slug).toBeTruthy();
    });
    it("🔴 the first help line is the worldwide crisis line — findahelpline.com, no country named", () => {
        for (const p of LANG_ANSWER_PAGES) {
            expect(p.whenToGetHelp.length).toBeGreaterThanOrEqual(2);
            expect(p.whenToGetHelp[0]).toContain("findahelpline.com");
            expect(p.whenToGetHelp[0]).not.toMatch(/India|भारत|ভারত|Bangladesh|বাংলাদেশ|Tele-MANAS|14416|112/);
        }
    });
    it("⛔ never the word AI, never a cure / diagnosis claim", () => {
        for (const p of LANG_ANSWER_PAGES) {
            const all = JSON.stringify(p);
            expect(all, p.lang).not.toMatch(/\bAI\b|এআই|एआई|কৃত্রিম বুদ্ধিমত্তা|कृत्रिम बुद्धिमत्ता/);
            expect(all, p.lang).not.toMatch(/\bcure\b|সারিয়ে দেবে|ঠিক করে দেবে|रोग का इलाज|ठीक कर देगा|निदान करेगा|রোগ নির্ণয় করবে/);
        }
    });
    it("is written in its own script (no copy-paste left in the other language)", () => {
        for (const p of LANG_ANSWER_PAGES) {
            const other = p.lang === "bn" ? SCRIPT.hi : SCRIPT.bn;
            for (const t of [p.question, p.shortAnswer, ...p.sections.flatMap((s) => [s.heading, ...s.body]), ...p.tryNow, ...p.whenToGetHelp]) {
                expect(SCRIPT[p.lang].test(t), t.slice(0, 30)).toBe(true);
                expect(other.test(t), t.slice(0, 30)).toBe(false);
            }
        }
    });
    it("same shape as the English page: question ends in ?, a short answer, sections and things to try", () => {
        for (const p of LANG_ANSWER_PAGES) {
            expect(p.question.trim().endsWith("?")).toBe(true);
            expect(p.sections.length).toBe(ANSWER_PAGES[p.slug].sections.length);
            expect(p.tryNow.length).toBe(ANSWER_PAGES[p.slug].tryNow.length);
        }
    });
});
