/**
 * #235 (owner, 10 Dec 2026): on a slow line a website reply still arriving
 * word by word was cut at 20s — `AbortSignal.timeout(apiTimeoutMs)` on the
 * fetch also covers READING the body. The window is now "nothing arrived for
 * apiTimeoutMs" (until the response starts, then between chunks), with a 60s
 * cap. And each fallback to the template sends ONE count-only line.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { formatReplyFallbackLine } from "@/lib/imotara/replyFallbackLine";

vi.mock("@/lib/imotara/guestChatIdentity", () => ({ guestChatToken: async () => null }));
vi.mock("@/lib/imotara/connectVisibility", () => ({ readShowConnect: () => false }));

const enc = new TextEncoder();
const sse = (t: string) => enc.encode(`data: ${JSON.stringify({ t })}\n\n`);

/** A stream whose chunks arrive with the given gaps; honours the abort signal. */
function streamingResponse(chunks: Array<{ gap: number; bytes: Uint8Array }>, signal?: AbortSignal) {
  let i = 0;
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (i >= chunks.length) { controller.close(); return; }
      const c = chunks[i++];
      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(resolve, c.gap);
        signal?.addEventListener("abort", () => { clearTimeout(t); reject(signal.reason ?? new Error("aborted")); });
      });
      controller.enqueue(c.bytes);
    },
  });
  return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
}

let beacons: unknown[] = [];
function installFetch(chunks: Array<{ gap: number; bytes: Uint8Array }>) {
  beacons = [];
  globalThis.fetch = vi.fn(async (url: unknown, init?: RequestInit) => {
    const u = String(url);
    if (u.startsWith("/api/chat-reply")) return streamingResponse(chunks, init?.signal ?? undefined);
    if (u === "/api/reply-fallback") { beacons.push(JSON.parse(String(init?.body))); return new Response(null, { status: 204 }); }
    if (u === "/api/respond") return new Response(JSON.stringify({ message: "TEMPLATE" }), { status: 200 });
    throw new Error("unexpected " + u);
  }) as never;
}

const realFetch = globalThis.fetch;
beforeEach(() => {
  const store: Record<string, string> = { "imotara.api.timeout.v1": "1" }; // 1s window (the setting is whole seconds)
  vi.stubGlobal("window", { localStorage: { getItem: (k: string) => store[k] ?? null, setItem: () => {} } });
  vi.stubGlobal("navigator", { onLine: true });
});
afterEach(() => { globalThis.fetch = realFetch; vi.unstubAllGlobals(); });

async function run() {
  const { respondRemote } = await import("@/lib/imotara/respondRemote");
  return respondRemote({ message: "I feel low today", context: {} });
}

describe("slow line: the window is 'nothing arrived', not 'everything arrived'", () => {
  it("🔑 a reply LONGER than the timeout overall, but still arriving, is kept whole", async () => {
    const parts = ["I hear you. ", "That sounds ", "really heavy. ", "I'm here. ", "Tell me more."];
    installFetch([...parts.map((t) => ({ gap: 400, bytes: sse(t) })), { gap: 400, bytes: enc.encode("data: [DONE]\n\n") }]);
    const r = await run();
    expect(r.message).toBe(parts.join(""));
    expect(beacons).toHaveLength(0); // no fallback ⇒ nothing counted
  }, 10_000);

  it("a line that goes silent still falls back within the timeout — and is counted as a stall", async () => {
    installFetch([{ gap: 10, bytes: sse("Hmm") }, { gap: 5_000, bytes: sse("never") }]);
    const started = Date.now();
    const r = await run();
    expect(Date.now() - started).toBeLessThan(3_000);
    expect(r.message).toBe("TEMPLATE");
    expect(beacons).toEqual([{ platform: "web", reason: "stall", connectivity: "online", offlineKind: "none" }]);
  }, 10_000);

  it("finished sentences already shown are still kept (9 Oct behaviour unchanged)", async () => {
    installFetch([{ gap: 10, bytes: sse("I hear you. That sounds really ") }, { gap: 5_000, bytes: sse("heavy.") }]);
    const r = await run();
    expect(r.message).toBe("I hear you.");
  }, 10_000);
});

describe("the count line carries nothing but fixed labels", () => {
  it("known values pass through", () => {
    expect(formatReplyFallbackLine({ platform: "android", reason: "timeout", connectivity: "offline", offlineKind: "unreachable" }))
      .toBe("[reply-fallback] platform=android reason=timeout connectivity=offline offline_kind=unreachable");
  });
  it("⛔ anything else becomes 'other' — words or ids can never reach the log", () => {
    const line = formatReplyFallbackLine({ platform: "I want to die", reason: "user@x.com", connectivity: 5, offlineKind: null, text: "secret" });
    expect(line).toBe("[reply-fallback] platform=other reason=other connectivity=other offline_kind=other");
  });
  it("garbage body is safe", () => {
    expect(formatReplyFallbackLine(null)).toContain("platform=other");
  });
});
