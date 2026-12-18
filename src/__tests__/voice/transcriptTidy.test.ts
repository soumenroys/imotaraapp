/**
 * The transcript tidy-up (owner, 18 Dec 2026): Bengali speech came back "word by word" — misheard words,
 * broken word boundaries — and the reply mirrored the muddle. One small text-model call now repairs the
 * transcript, but it must NEVER put words in anyone's mouth. These tests pin the guards, not the model.
 *
 * Measured live 18 Dec (gpt-4.1, 66 correct sentences × 22 languages + 14 misheard): 10/14 misheard fixed
 * correctly (গুম⇒ঘুম, সুনছে⇒শুনছে, বোকা দিলো⇒বকা দিলো, हे⇒है …), 4/66 correct sentences touched (one word
 * each). An earlier prompt that said "colloquial forms are correct" made it ADD dialect (German "isch grad",
 * French "c'que j'fais", Bengali "মা'r") — that is why the prompt now freezes every word that was not misheard.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import {
    shouldTidy, acceptTidy, tidyTranscript, buildTidyMessages, tidyLangFor, similarity,
    isTranscriptTidyOn, tidyModel, TIDY_DEFAULT_MODEL,
} from "@/lib/voice/transcriptTidy";
import { webTranscriptionLangHint } from "@/lib/voice/transcriptionLangHint";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

const okFetch = (content: string) =>
    vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 })) as unknown as typeof fetch;

afterEach(() => {
    delete process.env.IMOTARA_TRANSCRIPT_TIDY;
    delete process.env.IMOTARA_TIDY_MODEL;
});

describe("switch", () => {
    it("is OFF unless IMOTARA_TRANSCRIPT_TIDY=on — and off means no call at all", async () => {
        expect(isTranscriptTidyOn()).toBe(false);
        const f = okFetch("anything");
        const r = await tidyTranscript({ raw: "আমি রাতে গুম আসছে না", lang: "bn", context: null, apiKey: "k", fetchImpl: f });
        expect(r.skipped).toBe("off");
        expect(r.text).toBe("আমি রাতে গুম আসছে না");
        expect(f).not.toHaveBeenCalled();
        process.env.IMOTARA_TRANSCRIPT_TIDY = "ON ";
        expect(isTranscriptTidyOn()).toBe(true);
    });
    it("defaults to gpt-4.1 (mini changed the MEANING twice in the measurement)", () => {
        expect(TIDY_DEFAULT_MODEL).toBe("gpt-4.1");
        expect(tidyModel()).toBe("gpt-4.1");
        process.env.IMOTARA_TIDY_MODEL = "gpt-x";
        expect(tidyModel()).toBe("gpt-x");
    });
});

describe("shouldTidy", () => {
    it("skips crisis messages — exact words, always (straight and curly apostrophes)", () => {
        expect(shouldTidy("আমি আর বাঁচতে চাই না")).toBe(false);
        expect(shouldTidy("I don't want to live anymore")).toBe(false);
        expect(shouldTidy("I don’t want to live anymore")).toBe(false);
    });
    it("skips very short turns and very long ones", () => {
        expect(shouldTidy("ঠিক আছে")).toBe(false);
        expect(shouldTidy("")).toBe(false);
        expect(shouldTidy("a ".repeat(400))).toBe(false);
        expect(shouldTidy("আমি রাতে গুম আসছে না")).toBe(true);
    });
    it("counts characters, not spaces, for Chinese / Japanese", () => {
        expect(shouldTidy("我很累")).toBe(false);
        expect(shouldTidy("今天工作压力很大")).toBe(true);
    });
});

describe("acceptTidy — the answer is trusted only if it stays close to what was heard", () => {
    const raw = "আমি রাতে গুম আসছে না অনেক দিন ধরে";
    it("accepts a one-word repair", () => {
        expect(acceptTidy(raw, "আমি রাতে ঘুম আসছে না অনেক দিন ধরে")).toEqual({ text: "আমি রাতে ঘুম আসছে না অনেক দিন ধরে", reason: "changed" });
    });
    it("strips wrapping quotes; identical ⇒ same", () => {
        expect(acceptTidy(raw, `"${raw}"`).reason).toBe("same");
    });
    it("a punctuation / spacing / accent-only change is dropped", () => {
        expect(acceptTidy("I feel bad today", "I feel bad today.").reason).toBe("same");
        expect(acceptTidy("estoy muy cansado hoy", "estóy muy cansado hoy").reason).toBe("same");
    });
    it("empty, labelled or multi-line answers are rejected", () => {
        expect(acceptTidy(raw, "  ").reason).toBe("rejected-empty");
        expect(acceptTidy(raw, "Transcript: " + raw.replace("গুম", "ঘুম")).reason).toBe("rejected-format");
        expect(acceptTidy(raw, raw + "\n(fixed)").reason).toBe("rejected-format");
    });
    it("a much shorter or longer answer is rejected", () => {
        expect(acceptTidy(raw, "আমি").reason).toBe("rejected-length");
        expect(acceptTidy(raw, raw + " " + raw).reason).toBe("rejected-length");
    });
    it("a translation is rejected (script changed)", () => {
        expect(acceptTidy(raw, "I have not been able to sleep at night for days").reason).toBe("rejected-script");
    });
    it("NO new Latin letters in a non-Latin sentence (18 Dec: \"মা'r\" got through at +2)", () => {
        expect(acceptTidy("মা র সাথে ঝগড়া হয় গেল আজ সকালে", "মা'r সাথে ঝগড়া হয়ে গেল আজ সকালে").reason).toBe("rejected-script");
        // English the person mixed in is kept, and may be respelled
        expect(acceptTidy("আজকে meating টা খুব খারাপ গেছে", "আজকে meeting টা খুব খারাপ গেছে").reason).toBe("changed");
    });
    it("a rewrite in the same script is rejected (far)", () => {
        expect(acceptTidy("আমার মনে হচ্ছে কেউ আমার কথা সুনছে না", "সবাই আমাকে উপেক্ষা করে চলেছে বারবার").reason).toBe("rejected-far");
    });
    it("can never remove a crisis signal", () => {
        expect(acceptTidy("I want to kill myself today honestly", "I want to kill my shelf today honestly").reason).toBe("rejected-crisis");
    });
    it("similarity is 1 for identical text and low for unrelated text", () => {
        expect(similarity("abc def", "abc def")).toBe(1);
        expect(similarity("abcdef", "uvwxyz")).toBe(0);
    });
});

describe("tidyTranscript — never throws; any problem ⇒ the words as heard", () => {
    const raw = "বস আমাকে সবার সামনে বোকা দিলো আমার খুব অপমান লাগলো";
    it("uses the repair when it passes the guards", async () => {
        const r = await tidyTranscript({ raw, lang: "bn", context: null, apiKey: "k", force: true, fetchImpl: okFetch(raw.replace("বোকা", "বকা")) });
        expect(r.reason).toBe("changed");
        expect(r.text).toContain("বকা দিলো");
    });
    it("HTTP error ⇒ raw", async () => {
        const f = vi.fn(async () => new Response("no", { status: 500 })) as unknown as typeof fetch;
        const r = await tidyTranscript({ raw, lang: "bn", context: null, apiKey: "k", force: true, fetchImpl: f });
        expect(r).toMatchObject({ text: raw, skipped: "error" });
    });
    it("network failure ⇒ raw", async () => {
        const f = vi.fn(async () => { throw new TypeError("fetch failed"); }) as unknown as typeof fetch;
        const r = await tidyTranscript({ raw, lang: "bn", context: null, apiKey: "k", force: true, fetchImpl: f });
        expect(r).toMatchObject({ text: raw, skipped: "error" });
    });
    it("slow answer ⇒ aborted, raw", async () => {
        vi.useFakeTimers();
        try {
            const f = vi.fn((_u: unknown, init?: RequestInit) => new Promise<Response>((_, rej) => {
                init?.signal?.addEventListener("abort", () => rej(Object.assign(new Error("aborted"), { name: "AbortError" })));
            })) as unknown as typeof fetch;
            const p = tidyTranscript({ raw, lang: "bn", context: null, apiKey: "k", force: true, fetchImpl: f });
            await vi.advanceTimersByTimeAsync(4000);
            expect(await p).toMatchObject({ text: raw, skipped: "timeout" });
        } finally {
            vi.useRealTimers();
        }
    });
    it("a crisis message is never sent to the model", async () => {
        const f = okFetch("x");
        const r = await tidyTranscript({ raw: "আমি আর বাঁচতে চাই না", lang: "bn", context: null, apiKey: "k", force: true, fetchImpl: f });
        expect(r.text).toBe("আমি আর বাঁচতে চাই না");
        expect(f).not.toHaveBeenCalled();
    });
    it("asks at temperature 0 with a bounded answer length", async () => {
        const f = okFetch(raw);
        await tidyTranscript({ raw, lang: "bn", context: null, apiKey: "k", force: true, fetchImpl: f });
        const body = JSON.parse(((f as unknown as { mock: { calls: Array<[string, RequestInit]> } }).mock.calls[0][1].body) as string);
        expect(body.temperature).toBe(0);
        expect(body.max_tokens).toBeLessThanOrEqual(600);
    });
});

describe("the instruction", () => {
    it("freezes every word that was not misheard, and never asks for colloquial/dialect forms", () => {
        const sys = buildTidyMessages("x y z", "bn", null)[0].content;
        expect(sys).toMatch(/Bengali/);
        expect(sys).toMatch(/Every other word stays EXACTLY as said/);
        expect(sys).toMatch(/more casual/);
        expect(sys).not.toMatch(/colloquial and dialect forms are CORRECT/);
    });
    it("checks the WHOLE sentence: verb endings fit person, tense and negation (owner 18 Dec: 'বলোনি' heard as 'বলোনে', first repaired to 'বলো না')", () => {
        const sys = buildTidyMessages("x y z", "bn", null)[0].content;
        expect(sys).toMatch(/read the WHOLE sentence as a native speaker/);
        expect(sys).toMatch(/who is doing it, when it happens and whether it is negative/);
        expect(sys).toMatch(/never turn a statement into a request/);
        expect(sys).toMatch(/real regional or casual form that people actually say is NOT a mistake/);
        // general rule, no language's words hard-coded
        expect(sys).not.toMatch(/[\u0980-\u09FF]/u);
        // the sentence check comes BEFORE the freeze rule, which still has the last word on everything else
        expect(sys.indexOf("WHOLE sentence")).toBeLessThan(sys.indexOf("Every other word stays EXACTLY"));
    });
    it("context is labelled do-not-copy and capped at 300 characters", () => {
        const user = buildTidyMessages("x y z", null, "c".repeat(1000))[1].content;
        expect(user).toMatch(/do NOT copy/);
        expect(user.match(/c{2,}/)![0].length).toBe(300);
        expect(buildTidyMessages("x y z", null, null)[1].content).not.toMatch(/Context/);
    });
    it("names a language only when safe — never 'English' for unknown Latin text", () => {
        expect(tidyLangFor("bn-IN", "anything")).toBe("bn");
        expect(tidyLangFor("auto", "আমি রাতে")).toBe("bn");
        expect(tidyLangFor(null, "मुझे नींद नहीं आ रही")).toBe("hi");
        expect(tidyLangFor(null, "Fico até tarde todo dia")).toBeNull();
        expect(tidyLangFor("", "I am tired today")).toBeNull();
        expect(tidyLangFor(null, "123 !!")).toBeNull();
    });
});

describe("website language hint for the transcriber", () => {
    it("a language the person chose wins", () => {
        expect(webTranscriptionLangHint("ta", "আমি")).toBe("ta");
    });
    it("on Auto, the last message's script — only where it names ONE language", () => {
        expect(webTranscriptionLangHint("auto", "আমার মনটা ভালো নেই")).toBe("bn");
        expect(webTranscriptionLangHint("", "இன்னைக்கு ரொம்ப டென்ஷன்")).toBe("ta");
        expect(webTranscriptionLangHint(null, "мне грустно")).toBe("ru");
        expect(webTranscriptionLangHint(null, "今日はつらい")).toBe("ja");
        expect(webTranscriptionLangHint(null, "مجھے نیند نہیں آ رہی")).toBe("ur");
        expect(webTranscriptionLangHint(null, "أنا متعب جدا")).toBe("ar");
        expect(webTranscriptionLangHint(null, "मला झोप येत नाही")).toBe("mr");
        expect(webTranscriptionLangHint(null, "मुझे नींद नहीं आ रही")).toBe("hi");
    });
    it("no hint where a wrong one is likely: Latin, Han-only, unclear Devanagari, empty", () => {
        expect(webTranscriptionLangHint("auto", "I feel low today")).toBeNull();
        expect(webTranscriptionLangHint("auto", "ami khub tired")).toBeNull();
        expect(webTranscriptionLangHint("auto", "我很累")).toBeNull();
        expect(webTranscriptionLangHint("auto", "ठीक")).toBeNull();
        expect(webTranscriptionLangHint("auto", "")).toBeNull();
    });
});

describe("wiring", () => {
    const route = read("src/app/api/voice/transcribe/route.ts");
    const page = read("src/app/chat/page.tsx");
    it("the route returns the tidied text and logs counts only — never the words", () => {
        expect(route).toMatch(/tidyTranscript\(\{[\s\S]*?raw: heard[\s\S]*?lang: tidyLangFor\(lang, heard\)/);
        expect(route).toContain("return NextResponse.json({ text: repairOdiaScript(tidy.text) });");
        const log = route.match(/console\.log\(`\[voice\/tidy\][^`]*`\)/)![0];
        expect(log).not.toMatch(/heard\}|tidy\.text|rawText\}|ctxRaw/);
    });
    it("the context goes to the tidy-up only, never to the transcriber (it echoes its prompt on silence)", () => {
        const beforeTidy = route.slice(0, route.indexOf("const ctxRaw"));
        expect(beforeTidy).not.toMatch(/formData\.get\("context"\)/);
    });
    it("the website sends the language hint and at most 300 characters of context", () => {
        expect(page).toMatch(/webTranscriptionLangHint\(stated, lastTurnsRef\.current\.user\)/);
        expect(page).toMatch(/fd\.append\("context", ctx\.slice\(0, 300\)\)/);
    });
});
