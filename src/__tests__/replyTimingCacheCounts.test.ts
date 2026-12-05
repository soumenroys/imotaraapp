// #231 (owner A, 5 Dec 2026) — the reply timing line also says how much of the prompt came
// from OpenAI's cache, so slow replies can be matched to cache misses.
//
// 🔴 OWNER: reply quality and the experience must not change. This proves, with OpenAI faked
// (no network, no spend):
//   1. the streamed words are exactly the same with and without the counts;
//   2. the counts (input tokens, cached tokens) are reported — numbers only;
//   3. a caller that does not ask for counts sends exactly the old request (no stream_options);
//   4. the non-streamed path reports the counts too, and its reply is unchanged;
//   5. a throwing counts callback never breaks the reply.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { streamImotaraAI, callImotaraAI } from "@/lib/imotara/aiClient";

const realFetch = globalThis.fetch;
const savedEnv: Record<string, string | undefined> = {};
let bodies: Record<string, unknown>[] = [];

const sse = (chunks: unknown[]) =>
  new Response(chunks.map((c) => `data: ${typeof c === "string" ? c : JSON.stringify(c)}\n\n`).join(""), {
    status: 200, headers: { "Content-Type": "text/event-stream" },
  });

const STREAM = [
  { choices: [{ delta: { content: "That sounds " } }] },
  { choices: [{ delta: { content: "really heavy." }, finish_reason: null }] },
  { choices: [{ delta: {}, finish_reason: "stop" }] },
];
const USAGE = { choices: [], usage: { prompt_tokens: 61234, completion_tokens: 40, prompt_tokens_details: { cached_tokens: 60928 } } };

function stub(withUsageChunk: boolean) {
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (!url.includes("api.openai.com")) throw new Error(`unexpected request: ${url}`);
    const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
    bodies.push(body);
    if (body.stream) return sse([...STREAM, ...(withUsageChunk ? [USAGE] : []), "[DONE]"]);
    return new Response(JSON.stringify({
      model: "gpt-4.1", choices: [{ message: { content: "I'm here with you." }, finish_reason: "stop" }],
      usage: USAGE.usage,
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  }) as unknown as typeof fetch;
}

async function collect(it: AsyncIterable<string>): Promise<string> {
  let s = ""; for await (const t of it) s += t; return s;
}

beforeEach(() => {
  bodies = [];
  for (const k of ["OPENAI_API_KEY", "GEMINI_API_KEY", "ALERT_GMAIL_USER", "ALERT_GMAIL_APP_PASSWORD"]) savedEnv[k] = process.env[k];
  process.env.OPENAI_API_KEY = "test-openai-key";
  delete process.env.GEMINI_API_KEY;
  delete process.env.ALERT_GMAIL_USER;
  delete process.env.ALERT_GMAIL_APP_PASSWORD;
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  globalThis.fetch = realFetch;
  for (const [k, v] of Object.entries(savedEnv)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  vi.restoreAllMocks();
});

describe("#231 cached-token counts on the timing line", () => {
  it("streamed words are identical with and without the counts, and the counts are reported", async () => {
    stub(false);
    const plain = await collect(streamImotaraAI("Reply now.", { system: "S" }));
    stub(true);
    let usage: { promptTokens: number; cachedTokens: number } | null = null;
    const counted = await collect(streamImotaraAI("Reply now.", { system: "S", onUsage: (u) => { usage = u; } }));
    expect(plain).toBe("That sounds really heavy.");
    expect(counted).toBe(plain);
    expect(usage).toEqual({ promptTokens: 61234, cachedTokens: 60928 });
  });

  it("only a caller that asks for counts adds stream_options — everything else in the request is the same", async () => {
    stub(false);
    await collect(streamImotaraAI("Reply now.", { system: "S" }));
    stub(true);
    await collect(streamImotaraAI("Reply now.", { system: "S", onUsage: () => {} }));
    const [without, withCounts] = bodies;
    expect(without).not.toHaveProperty("stream_options");
    expect(withCounts.stream_options).toEqual({ include_usage: true });
    const { stream_options: _drop, ...rest } = withCounts;
    expect(rest).toEqual(without);
  });

  it("the non-streamed path reports the counts and its reply is unchanged", async () => {
    stub(true);
    let usage: { promptTokens: number; cachedTokens: number } | null = null;
    const r = await callImotaraAI("Reply now.", { system: "S", onUsage: (u) => { usage = u; } });
    expect(r.text).toBe("I'm here with you.");
    expect(usage).toEqual({ promptTokens: 61234, cachedTokens: 60928 });
  });

  it("a throwing counts callback never breaks the reply", async () => {
    stub(true);
    const words = await collect(streamImotaraAI("Reply now.", { system: "S", onUsage: () => { throw new Error("boom"); } }));
    expect(words).toBe("That sounds really heavy.");
    const r = await callImotaraAI("Reply now.", { system: "S", onUsage: () => { throw new Error("boom"); } });
    expect(r.text).toBe("I'm here with you.");
  });
});
