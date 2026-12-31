// #361 Phase 2 step 15: free replies a day (20 → 6 behind the switch, older accounts on Day 30),
// the one clock, and 60 welcome tokens once per person (guests never).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  dailyFreeLimit, freeDayStart, freeLimitFor, oldUsersMoveAt, tokensDay0, _resetFreeAllowanceMemo,
} from "@/lib/imotara/freeAllowance";
import {
  giveWelcomeIfDue, signInFingerprint, signInIdentity, welcomeDue, _resetWelcomeMemo,
} from "@/lib/imotara/welcomeTokens";

const DAY0 = "2027-02-01T00:00:00+05:30";
const day0 = new Date(DAY0);
const DAY = 86_400_000;
const KEY = "test-key-0123456789abcdef";

function fakeDb(o: { prices?: Record<string, number>; user?: Record<string, unknown> | null; userError?: boolean; rpc?: unknown; rpcError?: boolean } = {}) {
  const calls = { from: 0, rpc: [] as unknown[], getUser: 0 };
  const db = {
    from: () => {
      calls.from++;
      const chain: Record<string, unknown> = {};
      chain.select = () => chain;
      chain.eq = () => chain;
      chain.maybeSingle = async () => ({ data: o.prices ? { value: { prices: o.prices } } : null, error: null });
      return chain;
    },
    rpc: async (fn: string, args: unknown) => {
      calls.rpc.push({ fn, args });
      return o.rpcError ? { data: null, error: { message: "x" } } : { data: o.rpc ?? "granted", error: null };
    },
    auth: {
      admin: {
        getUserById: async () => {
          calls.getUser++;
          return o.userError ? { data: { user: null }, error: { message: "x" } } : { data: { user: o.user ?? null }, error: null };
        },
      },
    },
  };
  return { db: db as never, calls };
}

beforeEach(() => {
  _resetFreeAllowanceMemo();
  _resetWelcomeMemo();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("switch OFF — today's rules, no reads", () => {
  it("20 a day from UTC midnight, nothing read, no welcome", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "");
    vi.stubEnv("IMOTARA_TOKENS_DAY0", DAY0);
    const now = new Date("2027-03-10T03:00:00Z");
    expect(freeDayStart(now).toISOString()).toBe("2027-03-10T00:00:00.000Z");
    const { db, calls } = fakeDb({ user: { id: "u", created_at: "2027-02-05T00:00:00Z" } });
    expect(await dailyFreeLimit(db, "u", 19, now)).toBe(20);
    expect(await giveWelcomeIfDue(db, "u", null, now)).toBeNull();
    expect(calls).toEqual({ from: 0, rpc: [], getUser: 0 });
  });
});

describe("switch ON — the daily number", () => {
  beforeEach(() => vi.stubEnv("IMOTARA_TOKENS", "on"));

  it("the day starts at midnight India time", () => {
    // 03:00 UTC on 10 Mar = 08:30 IST ⇒ the day began 18:30 UTC on 9 Mar.
    expect(freeDayStart(new Date("2027-03-10T03:00:00Z")).toISOString()).toBe("2027-03-09T18:30:00.000Z");
  });

  it("Day 0 not set ⇒ everyone keeps 20", async () => {
    vi.stubEnv("IMOTARA_TOKENS_DAY0", "");
    expect(tokensDay0()).toBeNull();
    const { db, calls } = fakeDb();
    expect(await dailyFreeLimit(db, "u", 10)).toBe(20);
    expect(calls.getUser).toBe(0);
    vi.stubEnv("IMOTARA_TOKENS_DAY0", "not a date");
    expect(tokensDay0()).toBeNull();
  });

  it("new accounts 6 from Day 0; older ones 20 until Day 30, then 6", () => {
    vi.stubEnv("IMOTARA_TOKENS_DAY0", DAY0);
    const before = new Date(day0.getTime() - DAY);
    const after = new Date(day0.getTime() + DAY);
    const in10 = new Date(day0.getTime() + 10 * DAY);
    expect(freeLimitFor({ createdAt: after, now: in10, newLimit: 6, day0 })).toBe(6);
    expect(freeLimitFor({ createdAt: before, now: in10, newLimit: 6, day0 })).toBe(20);
    expect(freeLimitFor({ createdAt: null, now: in10, newLimit: 6, day0 })).toBe(20);
    expect(oldUsersMoveAt(day0)!.getTime()).toBe(day0.getTime() + 30 * DAY);
    expect(freeLimitFor({ createdAt: before, now: oldUsersMoveAt(day0)!, newLimit: 6, day0 })).toBe(6);
  });

  it("reply path: account looked up only near the new number, inside the window; failures ⇒ 20", async () => {
    vi.stubEnv("IMOTARA_TOKENS_DAY0", DAY0);
    const in10 = new Date(day0.getTime() + 10 * DAY);
    const old = { id: "u", created_at: new Date(day0.getTime() - DAY).toISOString() };
    const fresh = { id: "u", created_at: new Date(day0.getTime() + DAY).toISOString() };

    let f = fakeDb({ user: old });
    expect(await dailyFreeLimit(f.db, "u", 1, in10)).toBe(6); // 1 + 3 < 6: both numbers allow it
    expect(f.calls.getUser).toBe(0);

    _resetFreeAllowanceMemo();
    f = fakeDb({ user: old });
    expect(await dailyFreeLimit(f.db, "u", 6, in10)).toBe(20);
    expect(f.calls.getUser).toBe(1);

    _resetFreeAllowanceMemo();
    f = fakeDb({ user: fresh });
    expect(await dailyFreeLimit(f.db, "u", 6, in10)).toBe(6);

    _resetFreeAllowanceMemo();
    f = fakeDb({ userError: true });
    expect(await dailyFreeLimit(f.db, "u", 6, in10)).toBe(20);

    _resetFreeAllowanceMemo();
    f = fakeDb({ user: old });
    expect(await dailyFreeLimit(f.db, "u", 6, new Date(day0.getTime() + 31 * DAY))).toBe(6);
    expect(f.calls.getUser).toBe(0);
  });

  it("an admin price change is used (read at most once a minute)", async () => {
    vi.stubEnv("IMOTARA_TOKENS_DAY0", DAY0);
    const late = new Date(day0.getTime() + 40 * DAY);
    const f = fakeDb({ prices: { freeRepliesPerDay: 8 } });
    expect(await dailyFreeLimit(f.db, "u", 0, late)).toBe(8);
    expect(await dailyFreeLimit(f.db, "u", 0, late)).toBe(8);
    expect(f.calls.from).toBe(1);
  });
});

describe("welcome tokens — once per person, never guests", () => {
  beforeEach(() => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    vi.stubEnv("IMOTARA_TOKENS_DAY0", DAY0);
    vi.stubEnv("IMOTARA_FINGERPRINT_KEY", KEY);
  });

  it("one sign-in = one fingerprint (Gmail dots, +tags, case); keyed; no key ⇒ none", () => {
    const a = signInFingerprint({ email: "A.b+promo@Gmail.com", identities: [], app_metadata: {} } as never);
    const b = signInFingerprint({ email: "ab@googlemail.com", identities: [], app_metadata: {} } as never);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).toBe(b);
    expect(signInFingerprint({ email: "ab@gmail.com" } as never, "another-key-0123456789")).not.toBe(a);
    expect(signInFingerprint({ email: "ab@gmail.com" } as never, "")).toBeNull();
    expect(signInFingerprint({ email: "ab@gmail.com" } as never, "short")).toBeNull();
    // Dots are kept for other mail providers.
    expect(signInIdentity({ email: "a.b@outlook.com" } as never)).toBe("email:a.b@outlook.com");
    expect(signInIdentity({ email: "", identities: [{ provider: "apple", id: "001.xyz" }] } as never)).toBe("apple:001.xyz");
    expect(signInIdentity({ email: "", identities: [{ provider: "anonymous", id: "z" }] } as never)).toBeNull();
  });

  it("due: real account from Day 0 at once; older ones on Day 30; guests never", () => {
    const in5 = new Date(day0.getTime() + 5 * DAY);
    expect(welcomeDue({ is_anonymous: false, created_at: new Date(day0.getTime() + DAY).toISOString() } as never, in5)).toBe(true);
    expect(welcomeDue({ is_anonymous: false, created_at: new Date(day0.getTime() - DAY).toISOString() } as never, in5)).toBe(false);
    expect(welcomeDue({ is_anonymous: false, created_at: new Date(day0.getTime() - DAY).toISOString() } as never, new Date(day0.getTime() + 30 * DAY))).toBe(true);
    expect(welcomeDue({ is_anonymous: true, created_at: new Date(day0.getTime() + DAY).toISOString() } as never, in5)).toBe(false);
  });

  it("gives 60 as a gift line with the fingerprint, once; later calls need no trip", async () => {
    const now = new Date(day0.getTime() + 2 * DAY);
    const user = { id: "u1", is_anonymous: false, email: "ab@gmail.com", identities: [], app_metadata: {}, created_at: new Date(day0.getTime() + DAY).toISOString() };
    const f = fakeDb({ user, rpc: "granted" });
    expect(await giveWelcomeIfDue(f.db, "u1", null, now)).toBe("granted");
    expect(f.calls.rpc).toEqual([{ fn: "imotara_token_welcome", args: { p_user: "u1", p_fingerprint: signInFingerprint(user as never), p_amount: 60 } }]);
    expect(await giveWelcomeIfDue(f.db, "u1", null, now)).toBe("already");
    expect(f.calls.rpc.length).toBe(1);
    expect(f.calls.getUser).toBe(1);
  });

  it("a guest: no welcome and no repeat look-up on every reply", async () => {
    const now = new Date(day0.getTime() + 2 * DAY);
    const f = fakeDb({ user: { id: "g", is_anonymous: true, created_at: new Date(day0.getTime() + DAY).toISOString() } });
    expect(await giveWelcomeIfDue(f.db, "g", null, now)).toBeNull();
    expect(await giveWelcomeIfDue(f.db, "g", null, now)).toBeNull();
    expect(f.calls.getUser).toBe(1);
    expect(f.calls.rpc).toEqual([]);
  });

  it("failures ⇒ null and tried again; no key or welcome set to 0 ⇒ nothing given", async () => {
    const now = new Date(day0.getTime() + 2 * DAY);
    const user = { id: "u2", is_anonymous: false, email: "c@d.com", created_at: new Date(day0.getTime() + DAY).toISOString() };
    let f = fakeDb({ user, rpcError: true });
    expect(await giveWelcomeIfDue(f.db, "u2", null, now)).toBeNull();
    expect(await giveWelcomeIfDue(f.db, "u2", null, now)).toBeNull();
    expect(f.calls.rpc.length).toBe(2);

    _resetWelcomeMemo();
    vi.stubEnv("IMOTARA_FINGERPRINT_KEY", "");
    f = fakeDb({ user });
    expect(await giveWelcomeIfDue(f.db, "u2", null, now)).toBeNull();
    expect(f.calls.rpc).toEqual([]);

    _resetWelcomeMemo();
    vi.stubEnv("IMOTARA_FINGERPRINT_KEY", KEY);
    f = fakeDb({ user, prices: { welcomeTokens: 0 } });
    expect(await giveWelcomeIfDue(f.db, "u2", null, now)).toBeNull();
    expect(f.calls.rpc).toEqual([]);
  });
});

describe("wiring + database function", () => {
  const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

  it("chat-reply and respond use the one daily number and clock; old answer shape kept", () => {
    for (const p of ["src/app/api/chat-reply/route.ts", "src/app/api/respond/route.ts"]) {
      const s = read(p);
      expect(s).toContain("dailyFreeLimit(");
      expect(s).toContain("freeDayStart()");
      expect(s).not.toMatch(/limit: 20 \}/);
      expect(s).not.toMatch(/>= 20\)/);
      expect(s).toContain('from: "quota_exceeded", reason: "daily_limit"');
      // the switch-off path makes no extra read
      expect(s).toMatch(/tokensEnabled\(\)\s*\n?\s*\?\s*await dailyFreeLimit/);
    }
    expect(read("src/app/api/chat-reply/route.ts")).toContain("if (tokensEnabled() && authedUserId) void giveWelcomeIfDue(");
    expect(read("src/app/api/tokens/status/route.ts")).toContain("await giveWelcomeIfDue(admin, userId, user, now)");
  });

  it("welcome function: once per fingerprint or account, locked, service role only", () => {
    const s = read("docs/sql/tokens_p2_welcome.sql");
    expect(s).toContain("security definer");
    expect(s).toContain("reason = 'welcome' and (ref = v_fp or user_id = p_user)");
    expect(s).toContain("pg_advisory_xact_lock(hashtextextended('imotara_welcome:'");
    expect(s).toContain("pg_advisory_xact_lock(hashtextextended('imotara_tokens:'");
    expect(s).toContain("revoke all on function public.imotara_token_welcome(uuid,text,integer) from public, anon, authenticated;");
    expect(s).toContain("grant execute on function public.imotara_token_welcome(uuid,text,integer) to service_role;");
    expect(s).not.toMatch(/alter table|drop /i);
  });
});
