// Sarvam speech-to-text for the Indian languages (owner 18 Dec 2026, #175). No network: fetch is faked.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import {
    isSarvamSttOn, sarvamLanguageFor, needsCrossCheck, sarvamTranscribe,
    SARVAM_LANGS, SARVAM_STT_MODEL, SARVAM_STT_MODE, SARVAM_AUTO, sarvamAutoAccept, sarvamMimeFor, SARVAM_AUTO_WAIT_MS,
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
        expect(ROUTE).toMatch(/async function finishTranscript\(rawText: string\) \{[\s\S]{0,1200}repairOdiaScript\(rawText\)[\s\S]{0,900}tidyTranscript\(/);
        expect((ROUTE.match(/return finishTranscript\(/g) ?? []).length).toBe(3);
    });
    it("logs counts only — never the words", () => {
        const line = ROUTE.match(/console\.log\(`\[voice\/sarvam\][^;]*;/)?.[0] ?? "";
        expect(line).toMatch(/chars=/);
        expect(line).not.toMatch(/\$\{sv\.text\}|\$\{sarvamText\}/);
    });
});

describe("Auto with no language to go by: Sarvam detects, alongside ours (owner 18 Dec 2026)", () => {
    const ok = (text: string, detected: string, probability: number | null = 0.95) =>
        ({ text, ms: 200, why: "ok" as const, detected, probability });
    const bnSarvam = "আমি office-এ একটু problem নিয়ে আছি";
    const bnOurs = "আমি অফিসে একটু প্রবলেম নিয়ে আছি";

    it("reads the detected language and how sure it was", async () => {
        const seen: { form?: FormData } = {};
        const r = await sarvamTranscribe({ file: new Blob(["x"]), fileName: "v.webm", sarvamLang: SARVAM_AUTO, apiKey: "k",
            fetchImpl: fakeFetch(200, { transcript: bnSarvam, language_code: "bn-IN", language_probability: 0.93 }, seen) });
        expect(seen.form?.get("language_code")).toBe("unknown");
        expect(r).toMatchObject({ text: bnSarvam, detected: "bn-IN", probability: 0.93 });
    });
    it("used: an Indian language, sure, a real sentence, and OUR transcriber wrote the same script", () => {
        expect(sarvamAutoAccept(ok(bnSarvam, "bn-IN"), bnOurs)).toBe("bn");
        expect(sarvamAutoAccept(ok("मैं office में थोड़ा परेशान हूँ", "hi-IN"), "मैं ऑफिस में थोड़ा परेशान हूँ")).toBe("hi");
        expect(sarvamAutoAccept(ok("ଆଜି ମୋର ମନ ଭଲ ନାହିଁ", "od-IN"), "ଆଜି ମୋର ମନ ଭଲ ନାହିଁ")).toBe("or");
    });
    it("⛔ never English, never unsure, never a short 'yes' (silence), never a different script from ours", () => {
        expect(sarvamAutoAccept(ok("I am a bit tired today", "en-IN"), "I am a bit tired today")).toBeNull();
        expect(sarvamAutoAccept(ok(bnSarvam, "bn-IN", 0.5), bnOurs)).toBeNull();
        expect(sarvamAutoAccept(ok("হ্যাঁ", "bn-IN"), "হ্যাঁ")).toBeNull();
        expect(sarvamAutoAccept(ok(bnSarvam, "bn-IN"), "I am in the office with a small problem")).toBeNull(); // a Latin-script speaker stays ours
        expect(sarvamAutoAccept(ok(bnSarvam, "bn-IN"), "我在办公室有点问题")).toBeNull();
        expect(sarvamAutoAccept(null, bnOurs)).toBeNull();
        expect(sarvamAutoAccept({ text: null, ms: 1, why: "timeout" }, bnOurs)).toBeNull();
    });
    it("route: started alongside ours only on Auto/no language, waited for at most a moment, logs counts only", () => {
        expect(ROUTE).toMatch(/const sarvamAuto = !sarvamLang && autoLang && isSarvamSttOn\(\)/);
        expect(ROUTE).toMatch(/sarvamLang: SARVAM_AUTO/);
        expect(ROUTE).toMatch(/Promise\.race\(\[sarvamAuto, new Promise<null>\(\(r\) => setTimeout\(\(\) => r\(null\), SARVAM_AUTO_WAIT_MS\)\)\]\)/);
        expect(ROUTE).toMatch(/const take = sarvamAutoAccept\(sv, rawText\);/);
        const line = ROUTE.match(/console\.log\(`\[voice\/sarvam-auto\][^;]*;/)?.[0] ?? "";
        expect(line).not.toMatch(/\$\{sv\??\.text\}|\$\{rawText\}/);
        // the auto answer is only ever considered inside finishTranscript — after OUR transcriber heard speech
        const fin = ROUTE.indexOf("async function finishTranscript");
        expect(ROUTE.indexOf("sarvamAutoAccept(sv, rawText)")).toBeGreaterThan(fin);
    });
});

describe("the audio type Sarvam accepts (Preview 20: every website voice message was refused)", () => {
    it("browser and phone labels become ones Sarvam takes — measured 18 Dec", () => {
        expect(sarvamMimeFor("audio/webm;codecs=opus")).toBe("audio/webm");
        expect(sarvamMimeFor("audio/ogg;codecs=opus")).toBe("audio/ogg");
        expect(sarvamMimeFor("audio/mp4;codecs=mp4a.40.2")).toBe("audio/mp4");
        expect(sarvamMimeFor("audio/m4a")).toBe("audio/x-m4a");
        expect(sarvamMimeFor("audio/mpeg")).toBe("audio/mpeg");
        expect(sarvamMimeFor("")).toBe("");
        expect(sarvamMimeFor(undefined)).toBe("");
    });
    it("the file Sarvam receives carries the clean type, same bytes", async () => {
        let sent: Blob | null = null;
        const f = (async (_u: unknown, init?: { body?: FormData }) => {
            sent = init?.body?.get("file") as Blob;
            return new Response(JSON.stringify({ transcript: "ঠিক আছে তো", language_code: "bn-IN", language_probability: 1 }), { status: 200 });
        }) as unknown as typeof fetch;
        const r = await sarvamTranscribe({ file: new Blob(["abc"], { type: "audio/webm;codecs=opus" }), fileName: "voice.webm", sarvamLang: "bn-IN", apiKey: "k", fetchImpl: f });
        expect(r.why).toBe("ok");
        expect(sent!.type).toBe("audio/webm");
        expect(await sent!.text()).toBe("abc");
    });
    it("on Auto it waits at most 0.7 s for Sarvam after ours is done", () => {
        expect(SARVAM_AUTO_WAIT_MS).toBe(700);
    });
});

describe("#253 (owner 19 Dec 2026): short Punjabi on Auto — Gurmukhi from Sarvam beats our Hindi letters", () => {
    const pa = (text: string, p: number | null = 0.997) =>
        ({ text, ms: 200, why: "ok" as const, detected: "pa-IN", probability: p });
    // measured pairs (own clips): ours wrote Devanagari, Sarvam Gurmukhi
    it("used: Sarvam ≥ 95% sure of Punjabi, Gurmukhi, ours the same sentence in Devanagari", () => {
        expect(sarvamAutoAccept(pa("ਮੈਂ ਠੀਕ ਨਹੀਂ ਹਾਂ।"), "मैं ठीक नहीं हाँ।")).toBe("pa");
        expect(sarvamAutoAccept(pa("ਬਹੁਤ ਇਕੱਲਾ ਲੱਗ ਰਿਹਾ।", 0.999), "बहुत एकल्ला लग रहा।")).toBe("pa");
        expect(sarvamAutoAccept(pa("ਕੀ ਤੁਸੀਂ ਸੁਣ ਰਹੇ ਹੋ?", 1), "की तुसीं सुन रहे हो।")).toBe("pa");
    });
    it("⛔ not when Sarvam is less sure, not for Hindi, not for a different hearing, not for English", () => {
        expect(sarvamAutoAccept(pa("ਮੈਂ ਠੀਕ ਨਹੀਂ ਹਾਂ।", 0.9), "मैं ठीक नहीं हाँ।")).toBeNull();
        expect(sarvamAutoAccept(pa("ਮੈਂ ਠੀਕ ਨਹੀਂ ਹਾਂ।", null), "मैं ठीक नहीं हाँ।")).toBeNull();
        expect(sarvamAutoAccept({ ...pa("ਮੈਂ ਠੀਕ ਨਹੀਂ ਹਾਂ।"), detected: "hi-IN" }, "मैं ठीक नहीं हाँ।")).toBeNull();
        expect(sarvamAutoAccept(pa("ਮੈਂ ਠੀਕ ਨਹੀਂ ਹਾਂ।"), "मैं आज ऑफिस में बहुत परेशान था और घर देर से आया")).toBeNull();
        expect(sarvamAutoAccept(pa("ਮੈਂ ਠੀਕ ਨਹੀਂ ਹਾਂ।"), "I am not okay")).toBeNull();
        expect(sarvamAutoAccept(pa("ਠੀਕ ਹੈ"), "ठीक है")).toBeNull(); // under 3 words — the silence rule still holds
    });
    it("the danda । is not a Hindi letter (Bengali/Punjabi text ends with it too)", () => {
        const bnAsHi = { text: "আজ আমার মন ভালো নেই।", ms: 200, why: "ok" as const, detected: "hi-IN", probability: 1 };
        expect(sarvamAutoAccept(bnAsHi, "आज मेरा मन ठीक नहीं है।")).toBeNull();
    });
    it("Hindi stays Hindi (measured: 5/5 short Hindi phrases detected hi-IN at p = 1)", () => {
        const hi = { text: "मैं ठीक नहीं हूँ।", ms: 200, why: "ok" as const, detected: "hi-IN", probability: 1 };
        expect(sarvamAutoAccept(hi, "मैं ठीक नहीं हूँ।")).toBe("hi");
    });
});
