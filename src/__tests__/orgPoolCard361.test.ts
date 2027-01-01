import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { istMonthStart } from "@/lib/imotara/tokenClock";

const st = { admin: true, balance: 1840 as number | null, rows: [] as { user_id: string | null; delta: number }[], pages: 0 };
vi.mock("@/app/api/org/_auth", () => ({
  requireOrgAdmin: async () => (st.admin ? { ok: true, orgId: "o1" } : { ok: false, response: new Response("no", { status: 403 }) }),
}));
vi.mock("@/lib/imotara/orgTokens", () => ({ orgPoolBalance: async () => st.balance }));
vi.mock("@/lib/imotara/tokenPrices", () => ({ readTokenPrices: async () => ({ orgTokensPerSeatMonth: 500, paidFreeRepliesPerDay: 12 }), DEFAULT_TOKEN_PRICES: { orgTokensPerSeatMonth: 500, paidFreeRepliesPerDay: 12 } }));
vi.mock("@/lib/supabaseServer", () => ({
  getSupabaseAdmin: () => ({
    from: (t: string) => {
      const q: Record<string, unknown> = {};
      Object.assign(q, {
        select: (_c: string, o?: { head?: boolean }) => (o?.head ? Object.assign(q, { __head: true }) : q),
        eq: () => (t === "org_members" ? Promise.resolve({ count: 4 }) : q),
        gte: () => q, order: () => q,
        maybeSingle: async () => ({ data: { seats_purchased: 4 } }),
        range: async (a: number, b: number) => { st.pages++; return { data: st.rows.slice(a, b + 1), error: null }; },
      });
      if (t === "org_members") return { select: () => ({ eq: () => ({ eq: async () => ({ count: 4 }) }) }) };
      return q;
    },
  }),
}));
import { GET } from "@/app/api/org/dashboard/token-pool/route";

describe("org team pool (screen 15)", () => {
  beforeEach(() => { vi.unstubAllEnvs(); Object.assign(st, { admin: true, balance: 1840, rows: [], pages: 0 }); });
  it("switch off ⇒ enabled:false", async () => {
    expect(await (await GET(new Request("http://x") as never)).json()).toEqual({ enabled: false });
  });
  it("members (not admins) are refused", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    st.admin = false;
    expect((await GET(new Request("http://x") as never)).status).toBe(403);
  });
  it("counts only: tokens used this month + how many members, paged past 1,000 rows", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    st.rows = [
      ...Array.from({ length: 1000 }, () => ({ user_id: "a", delta: -2 })),
      { user_id: "b", delta: -6 }, { user_id: "c", delta: -6 }, { user_id: null, delta: -6 },
    ];
    const j = await (await GET(new Request("http://x") as never)).json();
    expect(j).toEqual({ enabled: true, balance: 1840, perSeat: 500, seats: 4, usedThisMonth: 2018, membersWhoUsed: 3, members: 4, memberFreeReplies: 12 });
    expect(st.pages).toBe(2);
    expect(JSON.stringify(j)).not.toMatch(/"a"|user_id/);
  });
  it("a failed pool read ⇒ 503, never a made-up 0", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    st.balance = null;
    expect((await GET(new Request("http://x") as never)).status).toBe(503);
  });
  it("month start is 00:00 India time on the 1st", () => {
    expect(istMonthStart(new Date("2027-01-15T10:00:00Z")).toISOString()).toBe("2026-12-31T18:30:00.000Z");
    expect(istMonthStart(new Date("2027-01-31T19:00:00Z")).toISOString()).toBe("2027-01-31T18:30:00.000Z"); // 1 Feb IST
  });
  it("card: mail to info@ (payments), counts-only wording", () => {
    const c = readFileSync("src/components/org/OrgTokenPoolCard.tsx", "utf8");
    expect(c).toMatch(/mailto:info@imotara\.com/);
    expect(c).toMatch(/never who said what/);
  });
});
