/**
 * Natural speech in every reply language (owner, 18 Dec 2026): "কি গো কি করছো?" got
 * "এই তো, তোমার খবর বলো — কেমন যাচ্ছ জীবন?" — wrong verb (যাচ্ছ for যাচ্ছে) and an English
 * "how's life going?" translated word for word. See lib/imotara/naturalSpeech.ts.
 */
import { describe, it, expect, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import {
    isNaturalSpeechOn, naturalSpeechInstruction, naturalSpeechFinalCheck, NATURAL_SPEECH_GUIDES, NATURAL_GREETING_LINE,
    storiesOffFor, noStoryLine, NO_STORY_LANGS,
} from "@/lib/imotara/naturalSpeech";

const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");

// The script each language's everyday examples must be written in.
const SCRIPT: Record<string, RegExp> = {
    en: /[A-Za-z]/, bn: /[\u0980-\u09FF]/, hi: /[\u0900-\u097F]/, mr: /[\u0900-\u097F]/, ta: /[\u0B80-\u0BFF]/,
    te: /[\u0C00-\u0C7F]/, gu: /[\u0A80-\u0AFF]/, kn: /[\u0C80-\u0CFF]/, ml: /[\u0D00-\u0D7F]/, pa: /[\u0A00-\u0A7F]/,
    or: /[\u0B00-\u0B7F]/, ur: /[\u0600-\u06FF]/, ar: /[\u0600-\u06FF]/, zh: /[\u4E00-\u9FFF]/, ja: /[\u3040-\u30FF]/,
    he: /[\u0590-\u05FF]/, ru: /[\u0400-\u04FF]/, es: /[¿¡]|qué|todo/i, fr: /ça|quoi/i, de: /geht|machst/i,
    pt: /você|tudo/i, id: /ngapain|kabar/i,
};

afterEach(() => { delete process.env.IMOTARA_NATURAL_SPEECH; });

describe("switch", () => {
    it("is OFF unless IMOTARA_NATURAL_SPEECH=on", () => {
        expect(isNaturalSpeechOn()).toBe(false);
        expect(isNaturalSpeechOn({ IMOTARA_NATURAL_SPEECH: "on" })).toBe(true);
        expect(isNaturalSpeechOn({ IMOTARA_NATURAL_SPEECH: "yes" })).toBe(false);
    });
    it("every addition in the route is behind the switch (off ⇒ instructions unchanged)", () => {
        expect(ROUTE).toContain('const naturalSpeech = isNaturalSpeechOn() ? " " + naturalSpeechInstruction(resolvedLang || "en") : "";');
        expect(ROUTE).toContain("...(isNaturalSpeechOn() ? [NATURAL_GREETING_LINE] : []),");
        expect(ROUTE).toMatch(/isNaturalSpeechOn\(\)\s*\?\s*`NATURAL \$\{romanizedLangName\}/);
        expect(ROUTE).toMatch(/\+ naturalSpeech;/);
        expect(ROUTE).toContain('isNaturalSpeechOn() ? naturalSpeechFinalCheck(resolvedLang || "en") : "",');
    });
    it("the final check is the last thing before 'Now write' (recency — measured 18 Dec: mid-prompt alone left longer replies translated)", () => {
        const i = ROUTE.indexOf("naturalSpeechFinalCheck(resolvedLang");
        const j = ROUTE.indexOf('"Now write " + effectiveCompanionName');
        expect(i).toBeGreaterThan(0);
        expect(j - i).toBeGreaterThan(0);
        expect(j - i).toBeLessThan(470); // the address line ('you') and the no-story line sit between (+ 'firstTail,' 25 Dec)
    });
});

describe("every reply language has a guide", () => {
    const routeLangs = [...ROUTE.slice(ROUTE.indexOf("const langInstructionMap"), ROUTE.indexOf("const resolvedLang"))
        .matchAll(/^\s{6}([a-z]{2}): "/gm)].map((m) => m[1]);
    it("covers all 21 languages of the route's language map, plus English", () => {
        expect(routeLangs.length).toBeGreaterThanOrEqual(21);
        for (const l of [...routeLangs, "en"]) expect(NATURAL_SPEECH_GUIDES[l], l).toBeTruthy();
    });
    it("the everyday examples are written in that language's own script", () => {
        for (const [l, g] of Object.entries(NATURAL_SPEECH_GUIDES)) expect(g.say, l).toMatch(SCRIPT[l]);
    });
    it("no example carries the robotic phrases it warns against", () => {
        for (const [l, g] of Object.entries(NATURAL_SPEECH_GUIDES)) {
            expect(g.say, l).not.toMatch(/I hear you|hold space|যাচ্ছ জীবন/);
        }
    });
});

describe("the instruction", () => {
    it("Bengali: names the owner's exact case and what people really say", () => {
        const t = naturalSpeechInstruction("bn");
        expect(t).toMatch(/NATURAL BENGALI/);
        expect(t).toContain("কেমন যাচ্ছ জীবন?");
        expect(t).toContain("দিনকাল কেমন কাটছে?");
        expect(t).toMatch(/never form the sentence in English and translate it/);
        expect(t).toMatch(/verb agrees with ITS OWN subject/);
    });
    it("examples are for feel only — never copied (repeats were cut by #228)", () => {
        expect(naturalSpeechInstruction("hi")).toMatch(/never copy these word for word, and vary/);
    });
    it("romanised writers keep Latin letters", () => {
        expect(naturalSpeechInstruction("ta")).toMatch(/stay in Latin letters/);
    });
    it("unknown or empty ⇒ English; region tags are cut", () => {
        expect(naturalSpeechInstruction("")).toMatch(/NATURAL ENGLISH/);
        expect(naturalSpeechInstruction("xx")).toMatch(/NATURAL ENGLISH/);
        expect(naturalSpeechInstruction("pt-BR")).toMatch(/NATURAL PORTUGUESE/);
    });
    it("the greeting line forbids a translated hello", () => {
        expect(NATURAL_GREETING_LINE).toMatch(/never an English greeting or question translated word for word/);
    });
    it("never names the model, the provider or 'AI'", () => {
        for (const l of Object.keys(NATURAL_SPEECH_GUIDES)) {
            expect(naturalSpeechInstruction(l)).not.toMatch(/\bAI\b|OpenAI|GPT/);
        }
    });
});

describe("final check", () => {
    it("names the language, the translated phrases seen on 18 Dec, and the verb check", () => {
        const t = naturalSpeechFinalCheck("bn");
        expect(t).toMatch(/FINAL CHECK — BENGALI/);
        expect(t).toMatch(/too heavy for you/);
        expect(t).toMatch(/stretch your body/);
        expect(t).toMatch(/every verb against its own subject/);
        expect(t).toMatch(/SAME level of .you. the person uses/);
        expect(t).toMatch(/do not guess the person's gender/);
    });
    it("English gets a plain-words check; unknown ⇒ English", () => {
        expect(naturalSpeechFinalCheck("en")).toMatch(/plain everyday words/);
        expect(naturalSpeechFinalCheck("zz")).toMatch(/plain everyday words/);
    });
});

describe("no stories in the five weakest languages (owner decision A, 18 Dec)", () => {
    it("exactly Tamil, Kannada, Gujarati, Malayalam, Odia", () => {
        expect([...NO_STORY_LANGS].sort()).toEqual(["gu", "kn", "ml", "or", "ta"]);
        for (const l of ["ta", "kn", "gu", "ml", "or", "ta-IN"]) expect(storiesOffFor(l), l).toBe(true);
        for (const l of ["bn", "hi", "mr", "te", "pa", "en", "ur", "zh", "", null]) expect(storiesOffFor(l as string), String(l)).toBe(false);
    });
    it("the line names the language and forbids stories, myths, parables and quotes", () => {
        const t = noStoryLine("kn");
        expect(t).toMatch(/NO STORIES IN KANNADA/);
        expect(t).toMatch(/story, myth, epic episode, parable, fable, scripture verse or famous quote/);
    });
    it("route: behind the same switch; the checked-story list is emptied; the line sits at the end", () => {
        expect(ROUTE).toContain("const storiesOff = isNaturalSpeechOn() && storiesOffFor(resolvedLang);");
        expect(ROUTE).toContain("const verifiedStories = storiesOff || storyHardMoment ? [] : (spokenOpening || shortTurn) && verifiedStoriesPicked ? [] : verifiedStoriesPicked;");
        const i = ROUTE.indexOf('storiesOff ? noStoryLine(resolvedLang) : "",');
        const j = ROUTE.indexOf('"Now write " + effectiveCompanionName');
        expect(i).toBeGreaterThan(0);
        expect(j - i).toBeGreaterThan(0);
        expect(j - i).toBeLessThan(180); // room for the reply-finish final check (20 Dec) + 'firstTail,' (25 Dec), which also sits just before "Now write"
    });
});


describe("feeling verbs take their own case for the person (owner 18 Dec: 'তোকে … মনে হচ্ছে' ⇒ 'তোর … মনে হচ্ছে')", () => {
    it("every language's final check has the general rule", async () => {
        const { naturalSpeechFinalCheck } = await import("@/lib/imotara/naturalSpeech");
        for (const l of ["bn", "hi", "ta", "or", "ur", "es"]) {
            expect(naturalSpeechFinalCheck(l), l).toMatch(/verbs of feeling, seeming and wanting/);
            expect(naturalSpeechFinalCheck(l), l).toMatch(/never borrow another language's pattern/);
        }
    });
    it("Bengali gets the concrete example; other languages do not get Bengali text", async () => {
        const { naturalSpeechFinalCheck } = await import("@/lib/imotara/naturalSpeech");
        expect(naturalSpeechFinalCheck("bn")).toMatch(/তোর\/তোমার মনে হচ্ছে/);
        expect(naturalSpeechFinalCheck("bn")).toMatch(/never the Hindi-style 'তোকে\/তোমাকে মনে হচ্ছে'/);
        for (const l of ["hi", "ta", "or", "en"]) expect(naturalSpeechFinalCheck(l), l).not.toMatch(/[\u0980-\u09FF]/u);
    });
    it("the Bengali guide lists the mistake under avoid", async () => {
        const { NATURAL_SPEECH_GUIDES } = await import("@/lib/imotara/naturalSpeech");
        expect(NATURAL_SPEECH_GUIDES.bn.avoid).toMatch(/তোকে\/তোমাকে কী মনে হচ্ছে/);
    });
});
