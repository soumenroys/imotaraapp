// The checked stories written in each language (owner 18 Dec 2026: keep stories, improve them — in all languages).
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { STORY_TEXT_LANGS, storyTextRows, nativeStoryText, nativeStoryTexts, storiesInLanguageLine, nativeStoryFinalCheck } from "@/lib/imotara/storyTexts";
import { checkedStoriesForLang, checkedStoriesByCulture, storyCultureFor } from "@/lib/ai/orchestrator/mythologyEngine";
import { STORY_NAME_TABLE } from "@/lib/imotara/storyNames";

const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");

// The script each language is written in (Latin-script languages are checked for no stray other scripts).
const SCRIPT: Record<string, RegExp> = {
    bn: /\p{Script=Bengali}/u, hi: /\p{Script=Devanagari}/u, mr: /\p{Script=Devanagari}/u, ta: /\p{Script=Tamil}/u,
    te: /\p{Script=Telugu}/u, gu: /\p{Script=Gujarati}/u, pa: /\p{Script=Gurmukhi}/u, kn: /\p{Script=Kannada}/u,
    ml: /\p{Script=Malayalam}/u, or: /\p{Script=Oriya}/u, ur: /\p{Script=Arabic}/u, ar: /\p{Script=Arabic}/u,
    zh: /\p{Script=Han}/u, ja: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]/u, ru: /\p{Script=Cyrillic}/u,
    he: /\p{Script=Hebrew}/u, es: /\p{Script=Latin}/u, pt: /\p{Script=Latin}/u, fr: /\p{Script=Latin}/u,
    de: /\p{Script=Latin}/u, id: /\p{Script=Latin}/u,
};

// Native digits → 0–9 (the zero of each digit block these languages use).
const DIGIT_ZEROS = [0x30, 0x660, 0x6f0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66, 0xff10];
const asciiDigits = (s: string) => s.replace(/\p{Nd}/gu, (c) => {
    const cp = c.codePointAt(0)!;
    const z = DIGIT_ZEROS.find((z0) => cp >= z0 && cp <= z0 + 9);
    return z === undefined ? c : String(cp - z);
});
// 14 → 十四, 621 → 六百二十一 (Chinese/Japanese may write numbers in characters)
const hanNumber = (n: number): string => {
    const d = "〇一二三四五六七八九";
    if (n < 10) return d[n]!;
    if (n < 20) return "十" + (n % 10 ? d[n % 10] : "");
    if (n < 100) return d[Math.floor(n / 10)] + "十" + (n % 10 ? d[n % 10] : "");
    const r = n % 100;
    return d[Math.floor(n / 100)] + "百" + (r === 0 ? "" : r < 10 ? "零" + d[r] : r < 20 ? "一" + hanNumber(r) : hanNumber(r));
};

const STORIES_OFF = ["ta", "kn", "gu", "ml", "or"];

describe.each(STORY_TEXT_LANGS.map((l) => [l]))("checked stories written in %s", (lang) => {
    const rows = storyTextRows(lang);

    it("covers EXACTLY the stories this language can be offered — none missing, none stale", () => {
        // Owner 18 Dec: each language mostly its own tradition, a share of the others ⇒ every tradition written.
        // ta/kn/gu/ml/or: stories are off for now (owner 18 Dec) ⇒ their own tradition only, as before.
        const all = STORIES_OFF.includes(lang)
            ? checkedStoriesForLang(lang)
            : Object.values(checkedStoriesByCulture()).flat();
        const pool = [...new Set(all)].sort();
        expect(rows.map((r) => r[0]).sort()).toEqual(pool);
    });

    it("every text is in the language's own script, with no English left in it", () => {
        for (const [en, text] of rows) {
            expect(text.length, en.slice(0, 50)).toBeGreaterThan(en.length * 0.25);
            const letters = [...text].filter((c) => /\p{L}/u.test(c));
            const own = letters.filter((c) => SCRIPT[lang]!.test(c)).length;
            expect(own / letters.length, text.slice(0, 60)).toBeGreaterThan(0.97);
        }
    });

    it("no two stories share one text", () => {
        expect(new Set(rows.map((r) => r[1])).size).toBe(rows.length);
    });

    it("the stories keep their numbers (years, days, verses)", () => {
        for (const [en, text] of rows) {
            const plain = asciiDigits(text);
            for (const n of en.match(/\b\d+\b/g) ?? []) {
                const ok = plain.includes(n) || ((lang === "zh" || lang === "ja") && text.includes(hanNumber(Number(n))));
                expect(ok, `${n} in ${text.slice(0, 60)}`).toBe(true);
            }
        }
    });
});

describe("every language", () => {
    it("all 21 languages besides English have their checked stories written (owner 18 Dec: all languages, always)", () => {
        expect([...STORY_TEXT_LANGS].sort()).toEqual(Object.keys(SCRIPT).filter((l) => l !== "bn").concat("bn").sort());
        expect(STORY_TEXT_LANGS).toHaveLength(21);
    });
});

describe("Hindi: every name is spelled as in the names table", () => {
    it("each name in the English story appears in the Hindi text in its table spelling", () => {
        const misses: string[] = [];
        for (const [en, hi] of storyTextRows("hi")) {
            let rest = en;
            for (const [eng, , hiName] of STORY_NAME_TABLE) {
                const re = new RegExp(`(^|[^A-Za-z])${eng.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z])`, "i");
                if (!re.test(rest)) continue;
                rest = rest.replace(new RegExp(re.source, "gi"), "$1 ");
                const stem = hiName.replace(/^राजा /, "").replace(/ों$|ो$/, "");
                // equally standard Hindi forms (कवच alone = exactly what the English says)
                const alt: Record<string, string> = { "कवच-कुंडल": "कवच", "बोधिसत्व": "बोधिसत्त्व", "तपस्या": "तप" };
                if (!hi.includes(stem) && !(alt[stem] && hi.includes(alt[stem]!))) misses.push(`${eng} → ${hiName} :: ${hi.slice(0, 50)}`);
            }
        }
        expect(misses).toEqual([]);
    });
});

describe("Bengali: every name is spelled as in the names table", () => {
    it("each name in the English story appears in the Bengali text in its table spelling", () => {
        const misses: string[] = [];
        for (const [en, bn] of storyTextRows("bn")) {
            let rest = en;
            for (const [eng, bnName] of STORY_NAME_TABLE) {
                const re = new RegExp(`(^|[^A-Za-z])${eng.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z])`, "i");
                if (!re.test(rest)) continue;
                rest = rest.replace(new RegExp(re.source, "gi"), "$1 ");
                // the stem must be there (Bengali adds case endings: "রামায়ণে", "পুরাণে")
                const stem = bnName.replace(/^রাজা /, "").replace(/রা$/, "");
                if (!bn.includes(stem)) misses.push(`${eng} → ${bnName} :: ${bn.slice(0, 50)}`);
            }
        }
        expect(misses).toEqual([]);
    });
});

describe("handing the stories over", () => {
    const [en0, bn0] = storyTextRows("bn")[0]!;

    it("all offered stories in the person's language — or none (never a mix)", () => {
        expect(nativeStoryTexts("bn", [en0])).toEqual([bn0]);
        expect(nativeStoryTexts("bn-IN", [en0])).toEqual([bn0]);
        expect(nativeStoryTexts("bn", [en0, "a story with no Bengali version"])).toBeNull();
        expect(nativeStoryTexts("bn", [])).toBeNull();
        expect(nativeStoryText("en", en0)).toBe(en0); // English: told as written (Preview 19 test)
    });

    it("the lines name the language and forbid additions", () => {
        expect(storiesInLanguageLine("bn")).toMatch(/already written in Bengali.*add nothing/);
        expect(nativeStoryFinalCheck("bn")).toMatch(/^IF YOU TELL A STORY IN BENGALI:.*AS THEY ARE.*do not reword, merge or add.*names exactly as written.*matches what the person is going through/);
        expect(nativeStoryFinalCheck("xx")).toBe("");
    });

    it("the route hands over the native text instead of the English, behind the natural-speech switch", () => {
        expect(ROUTE).toMatch(/storiesInLang = isNaturalSpeechOn\(\) && verifiedStories \? nativeStoryTexts\(/);
        expect(ROUTE).toMatch(/\$\{storiesInLang \? storiesInLang\[i\] : v\.text\}/);
        expect(ROUTE).toMatch(/storiesInLang \? nativeStoryFinalCheck\(resolvedLang \|\| "en"\) : storyFinalCheck\(resolvedLang\)/);
    });
});

describe("the tradition mix (owner 18 Dec: own tradition first, a share of the others)", () => {
    const share = (lang: string) => {
        const n: Record<string, number> = {};
        for (let seed = 0; seed < 20000; seed++) { const c = storyCultureFor(lang, seed); n[c] = (n[c] ?? 0) + 1 / 20000; }
        return n;
    };
    it("Indian languages, English, Indonesian: ~70% Indian, ~30% the world traditions", () => {
        for (const l of ["bn", "hi", "mr", "te", "pa", "en", "id"]) {
            const n = share(l);
            expect(n.indian, l).toBeGreaterThan(0.66); expect(n.indian, l).toBeLessThan(0.74);
            expect(Object.keys(n).length, l).toBe(8);
        }
    });
    it("every other language: ~60% its own, ~30% Indian, ~10% the rest — Japanese gets Japanese, Chinese gets Chinese", () => {
        const own: Record<string, string> = { ja: "japanese_zen", zh: "chinese", ru: "russian", he: "jewish", ar: "islamic_sufi", ur: "islamic_sufi", es: "greek_roman", pt: "greek_roman", fr: "greek_roman", de: "greek_roman" };
        for (const [l, c] of Object.entries(own)) {
            const n = share(l);
            expect(n[c], l).toBeGreaterThan(0.56); expect(n[c], l).toBeLessThan(0.64);
            expect(n.indian, l).toBeGreaterThan(0.26); expect(n.indian, l).toBeLessThan(0.34);
        }
    });
    it("the mix only with the natural-speech switch on — off ⇒ the own tradition, as in production", () => {
        expect(ROUTE).toMatch(/mix: isNaturalSpeechOn\(\)/);
    });
});

describe("Preview 19 test: told whole, in order — and English as written too", () => {
    it("no event may be left out (Japanese dropped the mustard seed and the story stopped making sense)", () => {
        for (const l of ["bn", "te", "ja", "en"]) {
            const f = nativeStoryFinalCheck(l);
            expect(f, l).toMatch(/every event in order — leave out no event/);
            expect(f, l).not.toMatch(/two or three|you may leave sentences out/);
        }
        expect(storiesInLanguageLine("ja")).not.toMatch(/shorter if you like/);
    });
    it("English: the checked English text is handed over as the story to tell as written", () => {
        const t = ["In the Iliad, when Achilles learned that his companion Patroclus had been killed, x"];
        expect(nativeStoryTexts("en", t)).toEqual(t);
        expect(nativeStoryFinalCheck("en")).toMatch(/^IF YOU TELL A STORY IN ENGLISH:/);
    });
});
