// Option A (owner, 13 Dec 2026) — the website's read-aloud plays its FIRST clip while it downloads.
// BEHAVIOUR with a fake <audio> and a fake server (silent — nothing is ever played). The new path may
// only change WHEN the first sound starts — never the words, the voice, or whether a reply is spoken.
// Every failure of it must land on the old path (download, then play).

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fetchTtsClip, playTtsClip, STREAM_STALL_MS } from "@/lib/voice/ttsClip";

class FakeAudio {
    static all: FakeAudio[] = [];
    src = "";
    preload = "";
    playbackRate = 1;
    currentTime = 0;
    paused = true;
    removed = false;
    onended: (() => void) | null = null;
    onerror: (() => void) | null = null;
    ontimeupdate: (() => void) | null = null;
    constructor(src?: string) { if (src) this.src = src; FakeAudio.all.push(this); }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
    load() {}
    removeAttribute(a: string) { if (a === "src") { this.src = ""; this.removed = true; } }
    // test drivers
    progress(t: number) { this.currentTime = t; this.ontimeupdate?.(); }
    end() { this.paused = true; this.onended?.(); }
    fail() { this.onerror?.(); }
}

type Call = { url: string; body: unknown; headers: Record<string, string> };
let calls: Call[] = [];
let ticketAnswer: () => Response;

const audioRes = () => new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "content-type": "audio/mpeg", "x-imotara-speed": "applied" } });
const jsonRes = (j: unknown) => new Response(JSON.stringify(j), { status: 200, headers: { "content-type": "application/json" } });

beforeEach(() => {
    calls = [];
    FakeAudio.all = [];
    ticketAnswer = () => jsonRes({ url: "/api/tts?t=sealed", speedApplied: true, expiresInMs: 120000 });
    vi.stubGlobal("Audio", FakeAudio);
    vi.stubGlobal("URL", Object.assign(Object.create(URL), { createObjectURL: () => "blob:x", revokeObjectURL: () => {} }));
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
        calls.push({ url, body: JSON.parse(String(init.body)), headers: init.headers as Record<string, string> });
        if (url === "/api/tts?ticket=1") return ticketAnswer();
        if (url === "/api/tts") return audioRes();
        throw new Error("unexpected " + url);
    }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

const BODY = { text: "আমি তোমার কথা শুনছি।", lang: "bn", gender: "male", chunkIndex: 0, speed: 0.95 };
const HEADERS = { "Content-Type": "application/json", "x-imotara-guest-token": "guest-tok" };
const live = () => new AbortController();

describe("🔑 the first clip streams from its sealed link", () => {
    it("same body + same guest identity; the <audio> gets the link and plays at 1.0 (Azure made the speed)", async () => {
        const c = live();
        const clip = await fetchTtsClip(BODY, HEADERS, c.signal, c.signal, true);
        expect(calls).toEqual([{ url: "/api/tts?ticket=1", body: BODY, headers: HEADERS }]);
        expect(clip.audio?.src).toBe("/api/tts?t=sealed");
        expect(clip.speedApplied).toBe(true);
        const p = playTtsClip(clip, 1.0, c.signal);
        const a = FakeAudio.all[0];
        expect(a.paused).toBe(false);
        expect(a.playbackRate).toBe(1);
        a.progress(0.5);
        a.end();
        await expect(p).resolves.toBeUndefined();
        expect(a.removed).toBe(true);                         // the connection is released after playing
    });

    it("later clips (stream=false) are downloaded exactly as before — one plain POST", async () => {
        const c = live();
        const clip = await fetchTtsClip({ ...BODY, chunkIndex: 1 }, HEADERS, c.signal, c.signal, false);
        expect(calls.map((x) => x.url)).toEqual(["/api/tts"]);
        expect(clip.blob).toBeDefined();
    });
});

describe("⚖️ every failure of the new path lands on the old one", () => {
    it("an OLDER server (or tickets switched off) answers with audio ⇒ that audio, no second request", async () => {
        ticketAnswer = () => audioRes();
        const c = live();
        const clip = await fetchTtsClip(BODY, HEADERS, c.signal, c.signal, true);
        expect(calls.length).toBe(1);
        expect(clip.blob).toBeDefined();
    });

    it.each([404, 405, 413, 503])("ticket refused with %i ⇒ the identical request, the old way", async (status) => {
        ticketAnswer = () => new Response("{}", { status, headers: { "content-type": "application/json" } });
        const c = live();
        const clip = await fetchTtsClip(BODY, HEADERS, c.signal, c.signal, true);
        expect(calls.map((x) => x.url)).toEqual(["/api/tts?ticket=1", "/api/tts"]);
        expect(calls[1].body).toEqual(calls[0].body);
        expect(calls[1].headers).toEqual(calls[0].headers);
        expect(clip.blob).toBeDefined();
    });

    it("⛔ 429 is NOT retried — it throws `TTS 429` so the 'sign in for the natural voice' notice still shows", async () => {
        ticketAnswer = () => new Response("{}", { status: 429, headers: { "content-type": "application/json" } });
        const c = live();
        await expect(fetchTtsClip(BODY, HEADERS, c.signal, c.signal, true)).rejects.toThrow(/\bTTS 429\b/);
        expect(calls.length).toBe(1);
    });

    it("the browser cannot open the link (error before any sound) ⇒ downloaded the old way and played", async () => {
        const c = live();
        const clip = await fetchTtsClip(BODY, HEADERS, c.signal, c.signal, true);
        const p = playTtsClip(clip, 1.0, c.signal);
        FakeAudio.all[0].fail();
        await vi.waitFor(() => expect(FakeAudio.all.length).toBe(2));
        expect(calls.map((x) => x.url)).toEqual(["/api/tts?ticket=1", "/api/tts"]);
        expect(FakeAudio.all[0].removed).toBe(true);
        expect(FakeAudio.all[1].src).toBe("blob:x");
        FakeAudio.all[1].end();
        await expect(p).resolves.toBeUndefined();
    });

    it("an error AFTER sound was heard is a failure (the caller's fallback speaks the rest) — never a replay", async () => {
        const c = live();
        const clip = await fetchTtsClip(BODY, HEADERS, c.signal, c.signal, true);
        const p = playTtsClip(clip, 1.0, c.signal);
        FakeAudio.all[0].progress(0.8);
        FakeAudio.all[0].fail();
        await expect(p).rejects.toThrow("audio playback failed");
        expect(calls.length).toBe(1);                          // no second download — nothing repeated
    });
});

describe("🛑 stop and 🔴 stall", () => {
    it("stop while the streamed clip plays ⇒ AbortError (no fallback, no onDone), the clip is released", async () => {
        const c = live();
        const clip = await fetchTtsClip(BODY, HEADERS, c.signal, c.signal, true);
        const p = playTtsClip(clip, 1.0, c.signal);
        c.abort();
        await expect(p).rejects.toMatchObject({ name: "AbortError" });
        expect(FakeAudio.all[0].paused).toBe(true);
        expect(FakeAudio.all[0].removed).toBe(true);
    });

    it("no progress for 10 s ⇒ an ordinary failure, so the browser voice can take over instead of silence", async () => {
        vi.useFakeTimers();
        const c = live();
        const clip = await fetchTtsClip(BODY, HEADERS, c.signal, c.signal, true);
        const p = playTtsClip(clip, 1.0, c.signal);
        const settled = p.catch((e) => e);
        FakeAudio.all[0].progress(0.3);
        vi.advanceTimersByTime(STREAM_STALL_MS + 2_000);
        const err = await settled;
        expect(err).toBeInstanceOf(Error);
        expect((err as Error).message).toBe("streamed clip stalled");
        expect((err as Error).name).not.toBe("AbortError");
        expect(FakeAudio.all[0].removed).toBe(true);
    });

    it("a downloaded clip has no stall timer (unchanged behaviour)", async () => {
        vi.useFakeTimers();
        const c = live();
        const clip = await fetchTtsClip(BODY, HEADERS, c.signal, c.signal, false);
        const p = playTtsClip(clip, 1.0, c.signal);
        vi.advanceTimersByTime(60_000);
        FakeAudio.all[0].end();
        await expect(p).resolves.toBeUndefined();
    });
});
