// #231 (owner A, 5 Dec 2026) — the server's own wait before the model starts.
//
// 🔑 WHY. The functions run in Washington (iad1) and the database is in Seoul: every database
// call is ≈ 0.2 s. Before this change a web reply made FIVE of them one after another before
// the model was even asked (rate limit → identity → name → tier → today's count ≈ 1 s).
// They are all reads, so they now run together. Same data, same rules, same prompt.
//
// 🔴 OWNER: reply quality and the experience must stay the same or get better. This file proves,
// on the REAL route with every database call delayed 190 ms:
//   1. a web guest's wait before the model is ≈ 2 round trips (was ≈ 5);
//   2. a rate-limited request still gets 429 — no model call, nothing written;
//   3. a failing rate-limit check still ends in the route's error answer — no model call, nothing written;
//   4. a guest token whose id does not match the verified identity is NOT trusted — the
//      reads are done again for the real identity (the phone's Bearer rule, unchanged);
//   5. the prompt is byte-identical whether the reads run slow or fast.
import { describe, it, expect, vi, beforeEach } from "vitest";

const RTT = 190;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const GUEST_ID = "11111111-2222-3333-4444-555555555555";
const OTHER_ID = "99999999-8888-7777-6666-555555555555";
const jwt = (sub: string) =>
  `h.${Buffer.from(JSON.stringify({ sub })).toString("base64")}.s`;
const GUEST_TOKEN = jwt(GUEST_ID);
const FORGED_TOKEN = jwt(OTHER_ID); // claims OTHER_ID, but the auth server says it is GUEST_ID

const state = vi.hoisted(() => ({
  rateLimit: "ok" as "ok" | "reject" | "throw",
  delay: 190,
  rpcCalls: 0,
  rateLimitSettled: false,
}));

vi.mock("@/lib/imotara/aiClient", async () => (await import("./helpers/chatReplyHarness")).aiClientMock);
vi.mock("@/lib/imotara/ipRateLimit", () => ({
  getClientIp: () => "1.1.1.1",
  checkPersistentIpRateLimit: async () => {
    await new Promise((r) => setTimeout(r, state.delay));
    state.rateLimitSettled = true;
    if (state.rateLimit === "throw") throw new Error("rate-limit store down");
    return state.rateLimit === "ok";
  },
}));
vi.mock("@/lib/supabaseServer", async () => {
  const h = await import("./helpers/chatReplyHarness");
  const admin = () => {
    const a = h.fakeAdmin() as unknown as {
      rpc: (n: string) => unknown;
      auth: { getUser: (t: string) => Promise<unknown> };
    };
    const orpc = a.rpc;
    a.rpc = (n: string) => {
      // #361: the per-message charge (imotara_claim_reply) is a WRITE that runs after the reads this
      // file measures — answered at once and not counted, so it can't spill into the next test.
      if (n === "imotara_claim_reply") return Promise.resolve({ data: "free", error: null });
      state.rpcCalls++;
      return orpc(n);
    };
    a.auth.getUser = async (t: string) => {
      await new Promise((r) => setTimeout(r, state.delay));
      if (t === GUEST_TOKEN || t === FORGED_TOKEN)
        return { data: { user: { id: GUEST_ID, is_anonymous: true } }, error: null };
      return { data: { user: null }, error: null };
    };
    return a;
  };
  return {
    getSupabaseAdmin: admin,
    getSupabaseUserServerClient: async () => ({ auth: { getUser: async () => ({ data: { user: null }, error: null }) } }),
  };
});

import { fakeDelayMs, fakeWrites, captured } from "./helpers/chatReplyHarness";

const TABLES = ["licenses", "usage_events", "user_memory", "user_memories", "connect_consultants", "__rpc"];

async function send(last: string, token = GUEST_TOKEN): Promise<{ status: number; beforeModelMs: number; system: string }> {
  const { POST } = await import("@/app/api/chat-reply/route");
  captured.length = 0;
  const t0 = performance.now();
  let beforeModelMs = -1;
  let done = false;
  const watch = (async () => {
    while (captured.length === 0 && !done && performance.now() - t0 < 10_000) await sleep(2);
    if (captured.length) beforeModelMs = performance.now() - t0;
  })();
  const res = await POST(new Request("https://x/api/chat-reply", {
    method: "POST",
    headers: { "content-type": "application/json", "x-imotara-guest-token": token },
    body: JSON.stringify({ messages: [{ role: "user", content: last }], lang: "en", clientLocalHour: 21, clientLocalMinute: 5 }),
  }));
  done = true;
  await watch;
  return { status: res.status, beforeModelMs, system: captured[0]?.system ?? "" };
}

describe("#231 the server's wait before the model", () => {
  beforeEach(() => {
    state.rateLimit = "ok";
    state.delay = RTT;
    state.rpcCalls = 0;
    fakeWrites.length = 0;
    for (const t of TABLES) fakeDelayMs[t] = RTT;
  });

  it("a web guest waits ≈ 2 database round trips before the model (was ≈ 5)", async () => {
    const r = await send("I feel really sad today");
    expect(r.status).toBe(200);
    expect(r.beforeModelMs).toBeGreaterThan(0);
    expect(r.beforeModelMs).toBeLessThan(RTT * 2.8);
  }, 20_000);

  it("a lonely turn (Connect lookup) waits no longer", async () => {
    const r = await send("I feel so lonely, nobody to talk to");
    expect(r.beforeModelMs).toBeGreaterThan(0);
    expect(r.beforeModelMs).toBeLessThan(RTT * 2.8);
  }, 20_000);

  it("🔴 rate limited ⇒ 429, no model call, nothing written", async () => {
    state.rateLimit = "reject";
    const r = await send("I feel really sad today");
    expect(r.status).toBe(429);
    expect(captured.length).toBe(0);
    expect(fakeWrites.length).toBe(0);
  }, 20_000);

  it("🔴 the rate-limit check fails ⇒ the request stops, no model call, nothing written", async () => {
    state.rateLimit = "throw";
    const r = await send("I feel really sad today");
    // As before: the route's catch answers { text: "", meta.from: "error" } (200) and the app
    // falls back to its own reply — never a model reply that skipped the check.
    expect(r.status).toBe(200);
    expect(r.system).toBe("");
    expect(captured.length).toBe(0);
    expect(fakeWrites.length).toBe(0);
  }, 20_000);

  it("🔴 a guest token claiming another id is not trusted — the reads are redone for the real one", async () => {
    await send("I feel really sad today", GUEST_TOKEN);
    const matching = state.rpcCalls;
    state.rpcCalls = 0;
    await send("I feel really sad today", FORGED_TOKEN);
    const forged = state.rpcCalls;
    expect(matching).toBe(1); // early read reused — it was for the verified guest
    expect(forged).toBe(2);   // early read (for the claimed id) ignored, read again for the real id
  }, 20_000);

  it("a malformed request still lets the rate-limit check finish before answering (seen live 5 Dec)", async () => {
    const { POST } = await import("@/app/api/chat-reply/route");
    state.rateLimitSettled = false;
    captured.length = 0;
    const res = await POST(new Request("https://x/api/chat-reply", {
      method: "POST", headers: { "content-type": "application/json" }, body: "not-json",
    }));
    expect(state.rateLimitSettled).toBe(true);
    expect(((await res.json()) as { meta?: { from?: string } }).meta?.from).toBe("error");
    expect(captured.length).toBe(0);
  }, 20_000);

    it("the prompt is byte-identical whether the database is slow or instant", async () => {
    const slow = await send("I feel really sad today");
    state.delay = 0;
    for (const t of TABLES) fakeDelayMs[t] = 0;
    const fast = await send("I feel really sad today");
    expect(slow.system.length).toBeGreaterThan(10_000);
    expect(fast.system).toBe(slow.system);
  }, 20_000);
});
