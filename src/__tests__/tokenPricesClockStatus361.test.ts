// #361 Phase 2 step 14: one price list, one clock (midnight India time), one status answer.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { pricesFrom, DEFAULT_TOKEN_PRICES, TOKEN_PACKS } from "@/lib/imotara/tokenPrices";
import { istDayStart, nextIstMidnight, istDate } from "@/lib/imotara/tokenClock";

describe("price list", () => {
  it("defaults are the owner's settled plan", () => {
    expect(DEFAULT_TOKEN_PRICES).toMatchObject({
      freeRepliesPerDay: 6, welcomeTokens: 60, chatReply: 6, starsQuestion: 18, mindsetInsight: 18,
      starsOtherReading: 6, storyVoice: 8, yogaVoice: 5, connectNotesPer30Min: 25, translationPerMinute: 1,
      familyChatPerMinute: 1, familyAudioPerMinute: 2, familyVideoPerMinute: 3,
    });
    expect(TOKEN_PACKS.map((p) => [p.id, p.tokens, p.inr])).toEqual([
      ["tokens_v2_100", 100, 99], ["tokens_v2_250", 250, 249], ["tokens_v2_600", 600, 599], ["tokens_v2_1800", 1800, 1799],
    ]);
  });
  it("admin overrides apply; typos fall back to the default", () => {
    const p = pricesFrom({ storyVoice: 10, chatReply: -1, starsQuestion: 2.5, mindsetInsight: "18", yogaVoice: 5000, nope: 1 });
    expect(p.storyVoice).toBe(10);
    expect(p.chatReply).toBe(6);
    expect(p.starsQuestion).toBe(18);
    expect(p.mindsetInsight).toBe(18);
    expect(p.yogaVoice).toBe(5);
    expect("nope" in p).toBe(false);
    expect(pricesFrom(null)).toEqual(DEFAULT_TOKEN_PRICES);
  });
});

describe("one clock — midnight India time", () => {
  it("23:59 IST is still today; 00:00 IST is the new day", () => {
    const late = new Date("2026-12-31T18:29:00Z"); // 23:59 IST, 31 Dec
    expect(istDate(late)).toBe("2026-12-31");
    expect(istDayStart(late).toISOString()).toBe("2026-12-30T18:30:00.000Z");
    expect(nextIstMidnight(late).toISOString()).toBe("2026-12-31T18:30:00.000Z");
    const midnight = new Date("2026-12-31T18:30:00Z"); // 00:00 IST, 1 Jan
    expect(istDate(midnight)).toBe("2027-01-01");
    expect(istDayStart(midnight).toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });
  it("UTC early morning (still the same India day as late UTC evening) is handled", () => {
    expect(istDayStart(new Date("2027-01-01T03:00:00Z")).toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });
});

// ── the status answer ──
const state = { count: 2 as number | null, balances: [{ kind: "gift", balance: 54 }] as unknown, user: "u1" as string | null, created: undefined as string | undefined };
vi.mock("@/lib/supabase/userServer", () => ({ supabaseUserServer: async () => ({ auth: { getUser: async () => ({ data: { user: state.user ? { id: state.user, created_at: state.created } : null } }) } }) }));
vi.mock("@/lib/supabaseServer", () => {
  const q: Record<string, unknown> = {};
  Object.assign(q, { select: () => q, eq: () => q, gte: async () => ({ count: state.count, error: state.count === null ? { m: 1 } : null }), maybeSingle: async () => ({ data: null }) });
  return { getSupabaseAdmin: () => ({ from: () => q, rpc: async () => ({ data: state.balances, error: null }), auth: { getUser: async () => ({ data: { user: null } }) } }) };
});
const tier = { value: "free", expiresAt: null as string | null, ok: true };
vi.mock("@/lib/imotara/org", () => ({ resolveUserTier: async () => tier.ok ? { ok: true, data: { effectiveTier: tier.value, expiresAt: tier.expiresAt, tokenBalance: 0 } } : { ok: false, error: "x" } }));
import { GET } from "@/app/api/tokens/status/route";

describe("GET /api/tokens/status", () => {
  beforeEach(() => { vi.unstubAllEnvs(); Object.assign(state, { count: 2, balances: [{ kind: "gift", balance: 54 }], user: "u1", created: undefined }); Object.assign(tier, { value: "free", expiresAt: null, ok: true }); });
  it("switch OFF (today): prices + packs + reset time only, no per-person reads", async () => {
    const j = await (await GET(new Request("http://x/api/tokens/status"))).json();
    expect(j).toMatchObject({ ok: true, enabled: false });
    expect(j.prices.chatReply).toBe(6);
    expect(j.balances).toBeUndefined();
    expect(j.freeRepliesLeft).toBeUndefined();
    expect(typeof j.resetsAt).toBe("string");
  });
  it("switch ON: free replies left today + balances", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    // #361 step 15: an account made after Day 0 has 6 a day (2 used ⇒ 4 left).
    vi.stubEnv("IMOTARA_TOKENS_DAY0", "2026-01-01T00:00:00+05:30");
    state.created = "2026-06-01T00:00:00Z";
    const j = await (await GET(new Request("http://x/api/tokens/status"))).json();
    expect(j).toMatchObject({ enabled: true, signedIn: true, freeRepliesLeft: 4, dailyFreeReplies: 6, balances: { gift: 54, total: 54 } });
  });
  it("switch ON, Day 0 not set ⇒ everyone keeps 20", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    const j = await (await GET(new Request("http://x/api/tokens/status"))).json();
    expect(j).toMatchObject({ freeRepliesLeft: 18, dailyFreeReplies: 20 });
  });
  it("⛔ a failed read says null (unknown), never 0", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    state.count = null; state.balances = "bad";
    const j = await (await GET(new Request("http://x/api/tokens/status"))).json();
    expect(j.freeRepliesLeft).toBeNull();
    expect(j.balances).toBeNull();
  });
  it("not signed in: signedIn false", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    state.user = null;
    const j = await (await GET(new Request("http://x/api/tokens/status"))).json();
    expect(j).toMatchObject({ signedIn: false, freeRepliesLeft: null, balances: null });
  });
  it("Plus before Day 30: no daily limit (unlimitedToday), never the free 6", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    vi.stubEnv("IMOTARA_TOKENS_DAY0", "2099-01-01T00:00:00+05:30");
    tier.value = "plus";
    const j = await (await GET(new Request("http://x/api/tokens/status"))).json();
    expect(j).toMatchObject({ paid: true, unlimitedToday: true, freeRepliesLeft: null, dailyFreeReplies: null, balances: { total: 54 } });
  });
  it("Plus from Day 30: 12 a day (2 used ⇒ 10 left)", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    vi.stubEnv("IMOTARA_TOKENS_DAY0", "2026-01-01T00:00:00+05:30");
    tier.value = "plus";
    const j = await (await GET(new Request("http://x/api/tokens/status"))).json();
    expect(j).toMatchObject({ paid: true, freeRepliesLeft: 10, dailyFreeReplies: 12 });
  });
  it("a free-tier trial (future expiry) counts as paid", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    vi.stubEnv("IMOTARA_TOKENS_DAY0", "2026-01-01T00:00:00+05:30");
    tier.expiresAt = "2099-01-01T00:00:00Z";
    const j = await (await GET(new Request("http://x/api/tokens/status"))).json();
    expect(j).toMatchObject({ paid: true, dailyFreeReplies: 12 });
  });
  it("a failed tier read ⇒ the free number (never promises more)", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    vi.stubEnv("IMOTARA_TOKENS_DAY0", "2026-01-01T00:00:00+05:30");
    state.created = "2026-06-01T00:00:00Z";
    tier.ok = false;
    const j = await (await GET(new Request("http://x/api/tokens/status"))).json();
    expect(j).toMatchObject({ paid: false, dailyFreeReplies: 6 });
  });
});
