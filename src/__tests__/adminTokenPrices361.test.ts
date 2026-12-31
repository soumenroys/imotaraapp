// #361 Phase 2 step 14: admin token-price screen (owner picked mock-up B) + its API.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { DEFAULT_TOKEN_PRICES } from "@/lib/imotara/tokenPrices";

const st = { role: "owner" as string, ok: true, writes: [] as unknown[], deletes: 0, stored: null as unknown };
vi.mock("@/app/api/admin/_auth", () => ({
  requireSuperAdmin: async () => st.ok ? { ok: true, admin: { role: st.role, email: "owner@example.test" } } : { ok: false, response: new Response("no", { status: 401 }) },
}));
vi.mock("@/lib/supabaseServer", () => {
  const q: Record<string, unknown> = {};
  Object.assign(q, {
    select: () => q, eq: () => q,
    maybeSingle: async () => ({ data: st.stored, error: null }),
    upsert: async (row: unknown) => (st.writes.push(row), { error: null }),
    delete: () => ({ eq: async () => (st.deletes++, { error: null }) }),
  });
  return { getSupabaseAdmin: () => ({ from: () => q }) };
});
import { GET, POST } from "@/app/api/admin/token-prices/route";
import { GROUPS } from "@/app/admin/_components/TokenPrices";

const post = (body: unknown) => POST(new Request("http://x", { method: "POST", body: JSON.stringify(body) }) as never);
beforeEach(() => Object.assign(st, { role: "owner", ok: true, writes: [], deletes: 0, stored: null }));

describe("admin token prices", () => {
  it("screen shows every price exactly once", () => {
    const keys = GROUPS.flatMap((g) => g.rows.flatMap((r) => r.keys)).sort();
    expect(keys).toEqual(Object.keys(DEFAULT_TOKEN_PRICES).sort());
  });
  it("GET: defaults when nothing stored; stored overrides shown; non-owner can see but not edit", async () => {
    let j = await (await GET(new Request("http://x") as never)).json();
    expect(j.prices).toEqual(DEFAULT_TOKEN_PRICES);
    expect(j.canEdit).toBe(true);
    st.stored = { value: { prices: { storyVoice: 10 }, by: "owner@example.test" }, updated_at: "2026-12-31T15:00:00Z" };
    st.role = "admin";
    j = await (await GET(new Request("http://x") as never)).json();
    expect(j.prices.storyVoice).toBe(10);
    expect(j.canEdit).toBe(false);
    expect(j.changedBy).toBe("owner@example.test");
  });
  it("POST: owner only", async () => {
    st.role = "admin";
    expect((await post({ prices: DEFAULT_TOKEN_PRICES })).status).toBe(403);
    expect(st.writes).toEqual([]);
  });
  it("POST: a typo is refused, nothing saved", async () => {
    const r = await post({ prices: { ...DEFAULT_TOKEN_PRICES, chatReply: 6.5, storyVoice: -1 } });
    expect(r.status).toBe(400);
    expect((await r.json()).error).toMatch(/chatReply, .*storyVoice|storyVoice.*chatReply|chatReply.*storyVoice/);
    expect(st.writes).toEqual([]);
  });
  it("POST: saves the whole list with who changed it; reset deletes the override", async () => {
    expect((await post({ prices: { ...DEFAULT_TOKEN_PRICES, storyVoice: 10 } })).status).toBe(200);
    expect(st.writes[0]).toMatchObject({ key: "token_prices", value: { prices: { storyVoice: 10, chatReply: 6 }, by: "owner@example.test" } });
    expect((await post({ reset: true })).status).toBe(200);
    expect(st.deletes).toBe(1);
  });
});
