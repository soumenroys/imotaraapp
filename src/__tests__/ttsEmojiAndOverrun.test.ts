/**
 * 13 Dec 2026 — /api/tts end to end (no network: Azure is a stub that answers by the SSML it gets).
 * Owner (preview 3): "a part was said in another language", "a small part was said twice".
 *   ① emoji are never sent to a voice; an emoji-only chunk is answered with silence, Azure untouched;
 *   ② a SHORT HD clip that ran far past its text is asked for again, then read by the standard voice;
 *   ③ long HD clips and standard voices are not held — they stream exactly as before.
 * ⇒ src/lib/azure-tts/speechText.ts
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const cookieGetUser = vi.fn();
vi.mock("@supabase/supabase-js", async (orig) => ({
    ...(await orig<typeof import("@supabase/supabase-js")>()),
    createClient: () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
}));
vi.mock("@/lib/supabase/userServer", () => ({
    supabaseUserServer: async () => ({ auth: { getUser: () => cookieGetUser() } }),
}));
vi.mock("@/lib/supabaseServer", () => {
    const chain: Record<string, unknown> = {};
    for (const m of ["from", "select", "eq", "gte", "insert"]) chain[m] = () => chain;
    chain.then = (res: (v: unknown) => unknown) => res({ count: 0, error: null });
    return { getSupabaseAdmin: () => chain };
});
vi.mock("@/lib/imotara/ipRateLimit", () => ({
    getClientIp: () => "1.2.3.4",
    checkPersistentIpRateLimit: async () => true,
}));

const BPS = 6_000; // 48 kbit/s MP3
type Call = { voice: string; ssml: string };
let calls: Call[] = [];
/** seconds of audio Azure answers with, per call in order (by voice kind) */
let hdSeconds: number[] = [];
let stdSeconds = 2;

function fakeAzure() {
    return vi.fn(async (_url: string, init?: RequestInit) => {
        const ssml = String(init?.body ?? "");
        const voice = /<voice name="([^"]+)"/.exec(ssml)?.[1] ?? "";
        calls.push({ voice, ssml });
        const hd = /:DragonHD/.test(voice);
        const secs = hd ? (hdSeconds.shift() ?? 2) : stdSeconds;
        return new Response(new Uint8Array(Math.round(secs * BPS)), { status: 200, headers: { "Content-Type": "audio/mpeg" } });
    });
}

async function speak(text: string, lang = "bn", extra: Record<string, unknown> = {}) {
    const { POST } = await import("@/app/api/tts/route");
    const { NextRequest } = await import("next/server");
    const req = new NextRequest("https://www.imotara.com/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, lang, gender: "female", chunkIndex: 1, ...extra }),
    });
    const res = await POST(req);
    return { res, bytes: res.status === 200 ? (await res.arrayBuffer()).byteLength : 0 };
}

beforeEach(() => {
    process.env.AZURE_SPEECH_KEY_IN = "test-only";
    process.env.AZURE_SPEECH_REGION_IN = "centralindia";
    delete process.env.VERCEL_REGION;
    calls = [];
    hdSeconds = [];
    stdSeconds = 2;
    vi.stubGlobal("fetch", fakeAzure());
    cookieGetUser.mockReset().mockResolvedValue({ data: { user: { id: "person-1", is_anonymous: false } } });
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("① emoji never reach a voice", () => {
    it("an emoji inside a sentence becomes a pause in the SSML — no emoji, no English name", async () => {
        const { res } = await speak("এটা শুনে আমার সত্যিই খুব ভালো লাগল 💛 আজ নিজের জন্য একটু সময় রেখো।");
        expect(res.status).toBe(200);
        expect(calls).toHaveLength(1);
        expect(calls[0].ssml).toContain("ভালো লাগল, আজ নিজের");
        expect(calls[0].ssml).not.toMatch(/\p{Extended_Pictographic}/u);
    });

    it("the same for a standard voice (Marathi) — the old voices read emoji names aloud too", async () => {
        await speak("तू एकटा नाहीस 🤗 मी इथेच आहे.", "mr");
        expect(calls[0].voice).toMatch(/^mr-IN-/);
        expect(calls[0].ssml).not.toMatch(/\p{Extended_Pictographic}/u);
    });

    it("an emoji-only chunk ⇒ 200 with a moment of silence, and Azure is never asked", async () => {
        const { res, bytes } = await speak("🎉🙂", "bn", { speed: 0.95 });
        expect(res.status).toBe(200);
        expect(res.headers.get("Content-Type")).toBe("audio/mpeg");
        expect(res.headers.get("X-Imotara-Speed")).toBe("applied");
        expect(bytes).toBeGreaterThan(500);
        expect(calls).toHaveLength(0);
    });

    it("⛔ still needs a signed-in person or a guest — no identity is 401 even for emoji", async () => {
        cookieGetUser.mockResolvedValue({ data: { user: null } });
        const { res } = await speak("🙂");
        expect(res.status).toBe(401);
    });
});

describe("② a short HD clip that kept talking", () => {
    const SHORT = "আজ রাতে একবার চেষ্টা করে দেখবে?"; // 31 chars — clean ≈ 2.7 s, limit 5.1 s

    it("a clean clip is sent as it came — one request", async () => {
        hdSeconds = [2.7];
        const { res, bytes } = await speak(SHORT);
        expect(res.status).toBe(200);
        expect(bytes).toBe(Math.round(2.7 * BPS));
        expect(calls).toHaveLength(1);
    });

    it("an overrun clip (6.4 s, measured) is asked for again; the clean second one is sent", async () => {
        hdSeconds = [6.36, 2.6];
        const { bytes } = await speak(SHORT);
        expect(calls.map((c) => c.voice)).toEqual(["en-IN-Aarti:DragonHDLatestNeural", "en-IN-Aarti:DragonHDLatestNeural"]);
        expect(bytes).toBe(Math.round(2.6 * BPS));
    });

    it("overrun twice ⇒ this clip is read by the standard voice the language had before", async () => {
        hdSeconds = [6.36, 7.0];
        stdSeconds = 2.4;
        const { res, bytes } = await speak(SHORT);
        expect(res.status).toBe(200);
        expect(calls.map((c) => c.voice)).toEqual([
            "en-IN-Aarti:DragonHDLatestNeural", "en-IN-Aarti:DragonHDLatestNeural", "bn-IN-TanishaaNeural",
        ]);
        expect(bytes).toBe(Math.round(2.4 * BPS));
        expect(calls[2].ssml).not.toMatch(/<lang /); // a standard voice gets no <lang> wrapper
    });

    it("a slower chosen speed is allowed its longer clip — no second request", async () => {
        hdSeconds = [6.0];
        await speak(SHORT, "bn", { speed: 0.5 });
        expect(calls).toHaveLength(1);
    });
});

describe("③ nothing else is held back", () => {
    it("a long HD clip streams as before, even if long (the 92 reply-length readings never overran)", async () => {
        const long = "শুনে মনে হচ্ছে আজকের দিনটা তোমার ওপর দিয়ে অনেক ঝড় গেছে। অফিসের চাপ আর বাড়ির চিন্তা একসাথে এলে মাথা ভার হয়ে যাওয়াটাই স্বাভাবিক।";
        hdSeconds = [12];
        const { res } = await speak(long);
        expect(res.status).toBe(200);
        expect(calls).toHaveLength(1);
    });

    it("a standard voice is never checked or repeated", async () => {
        stdSeconds = 30;
        await speak("मी इथेच आहे.", "mr");
        expect(calls).toHaveLength(1);
    });
});
