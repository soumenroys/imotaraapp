// Correct names when a checked story is told in Bengali or Hindi (owner 18 Dec 2026: keep stories, improve them).
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { STORY_NAME_TABLE, storyNamesFor, storyNamesLine, storyFinalCheck } from "@/lib/imotara/storyNames";
import { verifiedStoriesFor } from "@/lib/ai/orchestrator/mythologyEngine";

const ENGINE = fs.readFileSync(path.join(process.cwd(), "src/lib/ai/orchestrator/mythologyEngine.ts"), "utf8");
const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");

// English words that start a sentence or are not names.
const NOT_NAMES = new Set(["He", "In", "The", "She", "It", "Her", "Not", "Death", "Sometimes", "When", "Some", "What",
    "There", "His", "But", "After", "Even", "Exhaustion", "When Death", "Grief", "On", "They", "Before", "Hundreds",
    "Just", "Every", "When Yama", "Dheere", "Slowly", "Tamil", "To", "Feeling", "Anger", "In Sikh", "Stop", "So",
    "Because", "India", "From", "Buddhist", "The Thirukkural", "The Bodhisattva", "The Guru", "The Buddha"]);

describe("every name in the Indian checked pool has a Bengali and Hindi spelling", () => {
    it("coverage — a new story cannot arrive without its names", () => {
        const start = ENGINE.indexOf("const INDIAN");
        const block = ENGINE.slice(start, ENGINE.indexOf("};", start));
        const strings = [...block.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]);
        const known = STORY_NAME_TABLE.map((r) => r[0].toLowerCase());
        const missing = new Set<string>();
        for (const s of strings) for (const m of s.matchAll(/\b([A-Z][a-z]+(?:[ -][A-Z][a-z]+)*)\b/g)) {
            const n = m[1];
            if (NOT_NAMES.has(n)) continue;
            if (!known.some((k) => n.toLowerCase() === k || n.toLowerCase().includes(k))) missing.add(n);
        }
        expect([...missing]).toEqual([]);
    });
    it("Bengali in Bengali script, Hindi in Devanagari — every row", () => {
        for (const [en, bn, hi] of STORY_NAME_TABLE) {
            expect(bn, en).toMatch(/^[\u0980-\u09FF\s-]+$/u);
            expect(hi, en).toMatch(/^[\u0900-\u097F\s-]+$/u);
        }
    });
    it("the three mistakes seen on 18 Dec are spelled right", () => {
        const row = (en: string) => STORY_NAME_TABLE.find((r) => r[0] === en)!;
        expect(row("Vishwamitra")[1]).toBe("বিশ্বামিত্র");   // model wrote বিষ্ণুমিত্র
        expect(row("divine armor")[1]).toBe("কবচ-কুণ্ডল");   // model wrote বর্ম-ঝাল
        expect(row("Jambavan")[2]).toBe("जाम्बवान");          // model wrote जाम्बवन
    });
});

describe("only the names in the offered stories, only for Bengali and Hindi", () => {
    const karna = "In the Mahabharata, Karna was born with divine armor fused to his skin — a gift of the sun god — yet abandoned by his mother at birth and raised by a charioteer.";
    it("picks the names in the text", () => {
        expect(storyNamesFor("bn", [karna])).toEqual([["divine armor", "কবচ-কুণ্ডল"], ["Mahabharata", "মহাভারত"], ["Karna", "কর্ণ"], ["charioteer", "সারথি"]]);
    });
    it("'Rama' does not match inside 'Ramayana'; a longer name is not listed twice", () => {
        expect(storyNamesFor("bn", ["The Ramayana tells of exile."]).map((r) => r[0])).toEqual(["Ramayana", "exile"]);
        expect(storyNamesFor("hi", ["Guru Nanak sat with them."]).map((r) => r[0])).toEqual(["Guru Nanak"]);
    });
    it("nothing for other languages or no stories", () => {
        for (const l of ["en", "ta", "or", "es", "", null]) expect(storyNamesLine(l, [karna]), String(l)).toBe("");
        expect(storyNamesLine("bn", [])).toBe("");
        expect(storyFinalCheck("ta")).toBe("");
    });
    it("works on what the engine really offers", () => {
        const offered = verifiedStoriesFor("bn", 7) ?? [];
        expect(offered.length).toBeGreaterThan(0);
        expect(storyNamesLine("bn", offered.map((v) => v.text))).toMatch(/^NAMES IN BENGALI — .* = [\u0980-\u09FF]/u);
    });
});

describe("route wiring", () => {
    it("the names list sits right after the checked stories, behind the natural-speech switch", () => {
        expect(ROUTE).toMatch(/CHECKED STORY \$\{i \+ 1\}[\s\S]{0,500}\.\.\.\(storyNames \? \[storyNames\] : \[\]\)/);
        // not needed when the stories are already handed over in the person's language (storyTexts/)
        expect(ROUTE).toMatch(/const storyNames = isNaturalSpeechOn\(\) && verifiedStories && !storiesInLang \? storyNamesLine\(resolvedLang, verifiedStories\.map\(\(v\) => v\.text\)\) : "";/);
    });
    it("the short story rule is among the last lines (just before the language check), only when stories are offered", () => {
        const i = ROUTE.indexOf("storyFinalCheck(resolvedLang)");
        const j = ROUTE.indexOf('"Now write "', i);
        expect(i).toBeGreaterThan(0);
        expect(j - i).toBeLessThan(650); // + the address line ('you', owner 18 Dec) + storyFit's line (25 Dec, ~90 chars)
        expect(ROUTE.indexOf("naturalSpeechFinalCheck(resolvedLang", i)).toBeGreaterThan(i);
        expect(ROUTE).toMatch(/isNaturalSpeechOn\(\) && verifiedStories && verifiedStories\.length > 0\s*\? \(storiesInLang \? nativeStoryFinalCheck\(resolvedLang \|\| "en"\) : storyFinalCheck\(resolvedLang\)\)/);
    });
    it("the final story rule: short, only the checked facts, and only if it fits", () => {
        const t = storyFinalCheck("bn");
        expect(t).toMatch(/two or three short sentences/);
        expect(t).toMatch(/only what the checked text says/);
        expect(t).toMatch(/only if it truly fits/);
    });
});
