import { describe, it, expect, vi, beforeEach } from "vitest";

const state = { user: "u1" as string | null, rows: [] as unknown, error: null as unknown, asked: [] as unknown[] };
vi.mock("@/lib/imotara/requestUser", () => ({ requestUser: async () => (state.user ? { id: state.user } : null) }));
vi.mock("@/lib/supabaseServer", () => {
  const q: Record<string, unknown> = {};
  Object.assign(q, {
    select: (cols: string) => { state.asked.push(["select", cols]); return q; },
    eq: (c: string, v: string) => { state.asked.push(["eq", c, v]); return q; },
    order: () => q,
    limit: async (n: number) => { state.asked.push(["limit", n]); return { data: state.rows, error: state.error }; },
  });
  return { getSupabaseAdmin: () => ({ from: () => q }) };
});
import { GET } from "@/app/api/tokens/history/route";

const call = async (qs = "") => GET(new Request("http://x/api/tokens/history" + qs));

describe("GET /api/tokens/history", () => {
  beforeEach(() => { vi.unstubAllEnvs(); Object.assign(state, { user: "u1", rows: [], error: null, asked: [] }); });

  it("switch OFF ⇒ nothing read", async () => {
    const j = await (await call()).json();
    expect(j).toEqual({ ok: true, enabled: false, lines: [] });
    expect(state.asked).toEqual([]);
  });
  it("not signed in ⇒ 401", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    state.user = null;
    expect((await call()).status).toBe(401);
  });
  it("own lines only, no refs, no text, marker lines dropped", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    state.rows = [
      { created_at: "2027-01-01T06:00:00Z", delta: -6, kind: "gift", reason: "chat_reply", meta: { note: "x" } },
      { created_at: "2027-01-01T05:00:00Z", delta: 250, kind: "bought", reason: "pack", meta: { productId: "tokens_v2_250" } },
      { created_at: "2027-01-01T04:00:00Z", delta: 0, kind: "bought", reason: "refund", meta: { marker: true } },
    ];
    const res = await call();
    const j = await res.json();
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(j.lines).toEqual([
      { at: "2027-01-01T06:00:00Z", delta: -6, kind: "gift", reason: "chat_reply", pack: null },
      { at: "2027-01-01T05:00:00Z", delta: 250, kind: "bought", reason: "pack", pack: "tokens_v2_250" },
    ]);
    expect(state.asked).toContainEqual(["eq", "user_id", "u1"]);
    expect(String((state.asked[0] as string[])[1])).not.toMatch(/ref/);
  });
  it("limit is capped at 100, bad values ⇒ 50", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    await call("?limit=5000");
    await call("?limit=abc");
    expect(state.asked.filter((a) => (a as unknown[])[0] === "limit")).toEqual([["limit", 100], ["limit", 50]]);
  });
  it("a failed read ⇒ 503, never an empty 'you have nothing'", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    state.error = { m: 1 };
    expect((await call()).status).toBe(503);
  });
});
