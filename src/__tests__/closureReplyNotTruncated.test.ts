/**
 * A goodbye must not be cut off mid-word.
 *
 * 🔴 Seen in production 2026-10-10, the one runtime log in the window:
 *   [imotara][aiClient] reply TRUNCATED at maxTokens
 *   (maxTokens=80, completion_tokens=80, model=gpt-4.1-2025-04-14)
 *
 * 80 is the closure-intent budget — a deliberately short send-off. But closure
 * replies were EXCLUDED from the non-English script scaling that every other
 * reply gets, so a goodbye in Bengali had 80 tokens where a normal Bengali
 * reply had 1.4x its budget. Indic scripts tokenise far more heavily per unit
 * of meaning, which is why that scaling exists at all — and 80 does not cover
 * the "1–2 short sentences" the closure prompt itself asks for.
 *
 * ⚠️ The prompt promises the opposite: "CRITICAL: Always finish your last
 * sentence completely — never end mid-sentence or mid-word."
 */

import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { replyTokenBudget } from "../app/api/chat-reply/route";

const SRC = fs.readFileSync(
    path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");

/**
 * ⚠️ THE REAL ARITHMETIC, imported.
 *
 * The first version of this file re-implemented the depth table (200 / 220 /
 * 320) and the 1.4 multiplier locally. That is the mirror trap: a change to
 * any of those numbers in the route would have left this test green, because
 * it was agreeing with its own copy. Only the closure 80 was read from source.
 */
const budget = (depth: string, closure: boolean, lang: string) =>
    replyTokenBudget(closure, depth, lang);

describe("🔴 a non-English send-off gets the same headroom as any other reply", () => {
    it("Bengali closure is scaled, not left at the English budget", () => {
        expect(budget("light", true, "bn")).toBe(168);
        expect(budget("light", true, "bn")).toBeGreaterThan(budget("light", true, "en"));
    });

    it("every Indian language gets it", () => {
        for (const l of ["hi", "bn", "ta", "te", "mr", "gu", "pa", "kn", "ml", "ur"]) {
            expect(budget("light", true, l), l).toBe(168);
        }
        // #198: Odia needs ~3x the tokens per letter — its send-off gets the Odia scale too.
        expect(budget("light", true, "or")).toBe(312);
    });

    it("the foreign languages too", () => {
        for (const l of ["ar", "he", "ru", "zh", "ja", "es", "fr", "de", "pt", "id"]) {
            expect(budget("light", true, l), l).toBe(168);
        }
    });
});

describe("⚖️ what must NOT have changed", () => {
    it("an English closure reply is 120 (#17 B, 26 Nov 2026: 80 still cut goodbyes) — still capped short", () => {
        expect(budget("light", true, "en")).toBe(120);
        expect(budget("light", true, "en")).toBeLessThan(budget("light", false, "en"));
    });

    it("a closure reply is still much shorter than a normal one", () => {
        // Removing the cap would 'fix' truncation by deleting the feature.
        expect(budget("light", true, "bn")).toBeLessThan(budget("light", false, "bn"));
        expect(budget("deep", false, "bn")).toBe(588);
    });

    it("normal replies: #198 (28 Nov 2026) room measured from 178 unlimited replies — never lower than before", () => {
        expect(budget("light", false, "en")).toBe(320); // #254 18 Dec: 260 → 320 (a light reply was cut)
        expect(budget("moderate", false, "en")).toBe(320);
        expect(budget("deep", false, "en")).toBe(420);
        expect(budget("light", false, "bn")).toBe(448);
        expect(budget("moderate", false, "bn")).toBe(448);
        expect(budget("light", false, "or")).toBe(832);
        // ⛔ never below the pre-#198 budgets (a lower limit would cut replies that finish today)
        for (const [d, old] of [["light", 200], ["moderate", 220], ["deep", 320]] as const) {
            for (const l of ["en", "bn", "hi", "ta", "or", "ja", "ar"]) expect(budget(d, false, l), `${d} ${l}`).toBeGreaterThanOrEqual(l === "en" ? old : Math.round(old * 1.4));
        }
    });

    it("the closure prompt still asks for a short, question-free send-off", () => {
        // The budget is only safe because the prompt asks for brevity.
        expect(SRC).toMatch(/Keep it to 1–2 short sentences\./);
        expect(SRC).toMatch(/Do NOT ask ANY question/);
    });

    it("…and still insists on finishing the sentence", () => {
        expect(SRC).toMatch(/Always finish your last sentence completely/);
    });
});

describe("⛔ the exclusion must not come back", () => {
    it("the SCALING step no longer tests isClosureIntent", () => {
        // ⚠️ RE-POINTED after the extraction, not relaxed. The exclusion is
        // the defect, so what matters is that the multiplier is applied
        // without consulting it.
        const i = SRC.indexOf("export function replyTokenBudget(");
        expect(i).toBeGreaterThan(-1);
        const fn = SRC.slice(i, SRC.indexOf("\n}", i));
        const ret = fn.slice(fn.indexOf("return ("));
        expect(ret).toMatch(/resolvedLang && resolvedLang !== "en"/);
        expect(ret).not.toMatch(/isClosureIntent/);
    });

    it("the closure budget itself is still deliberate, not accidental", () => {
        const i = SRC.indexOf("export function replyTokenBudget(");
        const fn = SRC.slice(i, SRC.indexOf("\n}", i));
        expect(fn).toMatch(/isClosureIntent\s*\n?\s*\?\s*120/);
    });

    it("POST uses this function rather than its own copy of the maths", () => {
        expect(SRC).toMatch(
            /const maxTokens = replyTokenBudget\(isClosureIntent, arc\.depth, resolvedLang\);/);
        // ⛔ The inline version must be gone, or the two could drift.
        expect(SRC).not.toMatch(/const baseMaxTokens =/);
    });
});
