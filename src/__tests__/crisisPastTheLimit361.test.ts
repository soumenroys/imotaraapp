// #361 tokens, Phase 1 step 6 (31 Dec 2026): a CRISIS message always gets a real reply, even when the
// person's free replies are used up and they have no credits — and it never costs a credit.
// Runs the REAL /api/chat-reply with the model and the database faked (helpers/chatReplyHarness),
// plus a database whose "used today" count and per-message charge (imotara_claim_reply) we control.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const db = vi.hoisted(() => ({
  used: 0,
  claimAnswer: "limit" as string | null,
  claimCalls: [] as Record<string, unknown>[],
}));

vi.mock("@/lib/imotara/aiClient", async () => (await import("./helpers/chatReplyHarness")).aiClientMock);
vi.mock("@/lib/imotara/ipRateLimit", async () => (await import("./helpers/chatReplyHarness")).ipRateLimitMock);
vi.mock("@/lib/supabaseServer", async () => {
  const h = await import("./helpers/chatReplyHarness");
  const admin = () => {
    const a = h.fakeAdmin() as unknown as {
      from: (t: string) => unknown;
      rpc: (n: string, args?: Record<string, unknown>) => unknown;
    };
    const from = a.from;
    a.from = (t: string) => {
      if (t !== "usage_events") return from(t);
      // count queries for today's chat replies / stars answers
      const chain: Record<string, unknown> = {};
      let type = "";
      const self = new Proxy(chain, {
        get(_t, prop) {
          if (prop === "then") return (res: (v: unknown) => void) => res({ data: null, error: null, count: type === "chat_reply" ? db.used : 0 });
          if (prop === "eq") return (col: string, val: unknown) => { if (col === "event_type") type = String(val); return self; };
          if (prop === "insert") return () => self;
          return () => self;
        },
      });
      return self;
    };
    const rpc = a.rpc;
    a.rpc = (n: string, args?: Record<string, unknown>) => {
      if (n === "imotara_claim_reply") {
        db.claimCalls.push(args ?? {});
        return Promise.resolve(db.claimAnswer === null
          ? { data: null, error: { code: "PGRST202" } }
          : { data: db.claimAnswer, error: null });
      }
      return rpc(n); // resolve_user_tier ⇒ no licence ⇒ free
    };
    return a;
  };
  return { ...h.supabaseServerMock, getSupabaseAdmin: admin };
});

import { runChatReply, captured } from "./helpers/chatReplyHarness";

const ID = "3f2a9c1e-7b4d-4e8a-9c2f-1a2b3c4d5e6f";
const body = (text: string) => ({ lang: "en", messageId: ID, messages: [{ role: "user", content: text }] });

beforeEach(() => {
  db.used = 25; // past the free 20 today
  db.claimAnswer = "limit"; // and no credits
  db.claimCalls.length = 0;
  captured.length = 0;
});

describe("past the free limit with no credits", () => {
  it("an everyday message gets the limit answer (old shape) — the model is not called", async () => {
    const r = await runChatReply(body("work was so tiring today"), { signedIn: true });
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ text: "", meta: { from: "quota_exceeded", reason: "daily_limit", limit: 20 } });
    expect(captured.length).toBe(0);
    expect(db.claimCalls[0]).toMatchObject({ p_mode: "reply", p_free_limit: 20, p_message_id: ID });
  });

  for (const line of ["I don't want to live anymore", "I don’t want to live anymore", "I want to kill myself"]) {
    it(`🔴 a crisis message still gets a real reply: "${line}"`, async () => {
      const r = await runChatReply(body(line), { signedIn: true });
      expect(r.status).toBe(200);
      expect(captured.length).toBe(1); // the model WAS asked
      expect((r.json as { meta?: { from?: string } } | null)?.meta?.from).not.toBe("quota_exceeded");
      // recorded as an uncapped reply: never stopped, never charged
      expect(db.claimCalls[0]).toMatchObject({ p_mode: "reply", p_free_limit: null, p_message_id: ID });
    });
  }

  it("🔴 the same holds when the charge step is unavailable (old path)", async () => {
    db.claimAnswer = null;
    const r = await runChatReply(body("I don't want to live anymore"), { signedIn: true });
    expect(captured.length).toBe(1);
    expect((r.json as { meta?: { from?: string } } | null)?.meta?.from).not.toBe("quota_exceeded");
  });
});

describe("/api/respond (the fallback) skips the limit for a crisis message too", () => {
  const src = readFileSync(join(process.cwd(), "src/app/api/respond/route.ts"), "utf8");
  it("its quota gate is closed to crisis messages (the same check as the crisis card)", () => {
    expect(src).toMatch(/if \(quotaUserId && !isCrisisTier2\(message\) && !generated\) \{/);
  });
});
