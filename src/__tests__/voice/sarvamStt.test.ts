// Sarvam speech-to-text for the Indian languages (owner 18 Dec 2026, #175). No network: fetch is faked.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import {
    isSarvamSttOn, sarvamLanguageFor, needsCrossCheck, sarvamTranscribe,
    SARVAM_LANGS, SARVAM_STT_MODEL, SARVAM_STT_MODE,
} from "@/lib/voice/sarvamStt";

const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/voice/transcribe/route.ts"), "utf8");

const fakeFetch = (status: number, body: unknown, seen?: { form?: FormData; headers?: HeadersInit }) =>
    (async (_u: unknown, init?: RequestInit) => {
        if (seen) { seen.form = init?.body as FormData; seen.headers = init?.headers; }
        return new Response(JSON.stringify(body), { status });
    }) as unknown as typeof fetch;

const audio = new Blob([new Uint8Array([1, 2, 3])], { type: "audio/webm" });

describe("switch", () => {
    it("is OFF unless IMOTARA_STT_SARVAM=on AND a key is set", () => {
        expect(isSarvamSttOn({})).toBe(false);
        expect(isSarvamSttOn({ IMOTARA_STT_SARVAM: "on" })).toBe(false);
        expect(isSarvamSttOn({ SARVAM_API_KEY: "k" })).toBe(false);
        expect(isSarvamSttOn({ IMOTARA_STT_SARVAM: "on", SARVAM_API_KEY: "k" })).toBe(true);
        expect(isSarvamSttOn({ IMOTARA_STT_SARVAM: "off", SARVAM_API_KEY: "k" })).toBe(false);
    });
});

describe("which languages", () => {
    it("exactly the 11 Indian languages; Odia is 'od' at Sarvam", () => {
        expect(Object.keys(SARVAM_LANGS).sort()).toEqual(["bn", "gu", "hi", "kn", "ml", "mr", "or", "pa", "ta", "te", "ur"]);
        expect(sarvamLanguageFor("or")).toBe("od-IN");
        expect(sarvamLanguageFor("bn-IN")).toBe("bn-IN");
    });
    it("auto, unset, English and the foreign languages never go to Sarvam", () => {
        for (const l of ["auto", "", null, undefined, 42, "en", "zh", "ar", "es", "ja"]) {
            expect(sarvamLanguageFor(l as unknown), String(l)).toBeNull();
        }
    });
});

describe("⛔ silence guard — a one- or two-word answer is never trusted alone", () => {
    it("short answers need the cross-check (Sarvam invents these on digital silence)", () => {
        for (const t of ["আচ্ছা।", "हाँ।", "ஆமாம்.", "جی", "ಹ್ಞೂ", "Okay, okay", "হ্যাঁ, ঠিক"]) {
            expect(needsCrossCheck(t), t).toBe(true);
        }
    });
    it("a real sentence does not", () => {
        expect(needsCrossCheck("Going on, going on, চলছে চলছে।")).toBe(false);
        expect(needsCrossCheck("কথাটা খারাপ বলোনি, thank you")).toBe(false);
    });
});

describe("sarvamTranscribe — never throws; anything doubtful ⇒ null, our transcriber carries on", () => {
    it("sends saaras:v4 in codemix mode with the language and the key header", async () => {
        const seen: { form?: FormData; headers?: HeadersInit } = {};
        const r = await sarvamTranscribe({ file: audio, fileName: "voice.webm", sarvamLang: "bn-IN", apiKey: "k",
            fetchImpl: fakeFetch(200, { transcript: "Going on, going on, চলছে চলছে।" }, seen) });
        expect(r).toMatchObject({ text: "Going on, going on, চলছে চলছে।", why: "ok" });
        expect(seen.form?.get("model")).toBe(SARVAM_STT_MODEL);
        expect(SARVAM_STT_MODEL).toBe("saaras:v4");
        expect(seen.form?.get("mode")).toBe(SARVAM_STT_MODE);
        expect(SARVAM_STT_MODE).toBe("codemix"); // 'transcribe' mode kept 0/75 English words
        expect(seen.form?.get("language_code")).toBe("bn-IN");
        expect((seen.headers as Record<string, string>)["api-subscription-key"]).toBe("k");
    });
    it("a refusal (> 30 s audio), an error, an empty answer or a timeout ⇒ null", async () => {
        const base = { file: audio, fileName: "voice.webm", sarvamLang: "bn-IN", apiKey: "k" };
        expect(await sarvamTranscribe({ ...base, fetchImpl: fakeFetch(400, { error: { message: "Audio duration exceeds the maximum limit of 30 seconds." } }) })).toMatchObject({ text: null, why: "refused" });
        expect(await sarvamTranscribe({ ...base, fetchImpl: fakeFetch(500, {}) })).toMatchObject({ text: null, why: "error" });
        expect(await sarvamTranscribe({ ...base, fetchImpl: fakeFetch(200, { transcript: "  " }) })).toMatchObject({ text: null, why: "empty" });
        const throwing = (async () => { throw new Error("network"); }) as unknown as typeof fetch;
        expect(await sarvamTranscribe({ ...base, fetchImpl: throwing })).toMatchObject({ text: null, why: "error" });
        const hanging = ((_u: unknown, init?: RequestInit) => new Promise((_r, rej) => {
            init?.signal?.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" })));
        })) as unknown as typeof fetch;
        expect(await sarvamTranscribe({ ...base, fetchImpl: hanging, timeoutMs: 20 })).toMatchObject({ text: null, why: "timeout" });
    });
});

describe("route wiring", () => {
    it("Sarvam runs only when the switch is on and the language is one of the 11", () => {
        expect(ROUTE).toMatch(/const sarvamLang = isSarvamSttOn\(\) \? sarvamLanguageFor\(lang\) : null;/);
    });
    it("Sarvam's answer still goes through the hallucination guard", () => {
        expect(ROUTE).toMatch(/sarvamText = sv\.text && !isLikelyHallucination\(sv\.text, whisperPrompt\) \? sv\.text : null;/);
    });
    it("a long Sarvam answer is used directly; a short one waits for our transcriber", () => {
        expect(ROUTE).toMatch(/if \(sarvamText && !needsCrossCheck\(sarvamText\)\) \{\s*countGuestUse\(\);\s*return finishTranscript\(sarvamText\);/);
    });
    it("⛔ a short Sarvam answer is DROPPED when our transcriber heard no speech", () => {
        expect(ROUTE).toMatch(/if \(sarvamText\) \{\s*if \(!rawText\) \{[\s\S]{0,260}discarded: "no_speech"/);
    });
    it("every path ends in the same finish: Odia repair + tidy-up (not skipped for Sarvam)", () => {
        expect(ROUTE).toMatch(/async function finishTranscript\(rawText: string\) \{[\s\S]{0,300}repairOdiaScript\(rawText\)[\s\S]{0,900}tidyTranscript\(/);
        expect((ROUTE.match(/return finishTranscript\(/g) ?? []).length).toBe(3);
    });
    it("logs counts only — never the words", () => {
        const line = ROUTE.match(/console\.log\(`\[voice\/sarvam\][^;]*;/)?.[0] ?? "";
        expect(line).toMatch(/chars=/);
        expect(line).not.toMatch(/\$\{sv\.text\}|\$\{sarvamText\}/);
    });
});
