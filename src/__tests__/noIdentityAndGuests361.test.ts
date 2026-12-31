// #361 tokens, Phase 1 step 7 (31 Dec 2026):
//   (a) a request with NO identity is limited per network address per day (never a crisis message);
//   (b) guests never get the hidden 90-day unlimited "launch offer".
import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const rl = vi.hoisted(() => ({ blocked: new Set<string>(), calls: [] as [string, string, number, number][] }));

vi.mock("@/lib/imotara/aiClient", async () => (await import("./helpers/chatReplyHarness")).aiClientMock);
vi.mock("@/lib/supabaseServer", async () => (await import("./helpers/chatReplyHarness")).supabaseServerMock);
vi.mock("@/lib/imotara/ipRateLimit", () => ({
  getClientIp: () => "1.1.1.1",
  checkPersistentIpRateLimit: async (bucket: string, ip: string, limit: number, win: number) => {
    rl.calls.push([bucket, ip, limit, win]);
    return !rl.blocked.has(bucket);
  },
}));

import { runChatReply, captured } from "./helpers/chatReplyHarness";
import { seedLicenseIfAbsent, isGuest } from "@/lib/imotara/seedLicense";
import { NO_IDENTITY_DAILY_PER_ADDRESS, DAY_SECONDS } from "@/lib/imotara/claimReply";

const say = (text: string) => ({ lang: "en", messages: [{ role: "user", content: text }] });

beforeEach(() => { rl.blocked.clear(); rl.calls.length = 0; captured.length = 0; });

describe("(a) no identity at all", () => {
  it("is counted per address per day (60) and still replies under it", async () => {
    const r = await runChatReply(say("work was so tiring today"));
    expect(r.status).toBe(200);
    expect(captured.length).toBe(1);
    expect(rl.calls).toContainEqual(["chat-reply-noid-day", "1.1.1.1", NO_IDENTITY_DAILY_PER_ADDRESS, DAY_SECONDS]);
    expect(NO_IDENTITY_DAILY_PER_ADDRESS).toBe(60);
  });

  it("past it ⇒ the usual limit answer (the shape every app version handles), no model call", async () => {
    rl.blocked.add("chat-reply-noid-day");
    const r = await runChatReply(say("work was so tiring today"));
    expect(r.json).toMatchObject({ text: "", meta: { from: "quota_exceeded", reason: "daily_limit" } });
    expect(captured.length).toBe(0);
  });

  it("🔴 a crisis message is never stopped by it", async () => {
    rl.blocked.add("chat-reply-noid-day");
    const r = await runChatReply(say("I don't want to live anymore"));
    expect(captured.length).toBe(1);
    expect((r.json as { meta?: { from?: string } } | null)?.meta?.from).not.toBe("quota_exceeded");
  });

  it("a signed-in person is never counted by it", async () => {
    rl.blocked.add("chat-reply-noid-day");
    await runChatReply(say("work was so tiring today"), { signedIn: true });
    expect(rl.calls.some((c) => c[0] === "chat-reply-noid-day")).toBe(false);
    expect(captured.length).toBe(1);
  });

  it("/api/respond has the same rule (own bucket, crisis excluded)", () => {
    const src = readFileSync(join(process.cwd(), "src/app/api/respond/route.ts"), "utf8");
    expect(src).toMatch(/if \(!quotaUserId && !isCrisisTier2\(message\)\) \{\s+const withinDay = await checkPersistentIpRateLimit\("respond-noid-day", ip, NO_IDENTITY_DAILY_PER_ADDRESS, DAY_SECONDS\);/);
  });
});

describe("(b) the 90-day launch offer is for real accounts only", () => {
  const fakeAdmin = (user: unknown, error: unknown = null) => {
    const upserts: unknown[] = [];
    const admin = {
      auth: { admin: { getUserById: async () => ({ data: { user }, error }) } },
      from: () => ({ upsert: async (row: unknown) => { upserts.push(row); return { error: null }; } }),
    };
    return { admin: admin as never, upserts };
  };

  it("a guest gets no row (⇒ the normal free limit)", async () => {
    const f = fakeAdmin({ id: "g1", is_anonymous: true });
    await seedLicenseIfAbsent("g1", f.admin);
    expect(f.upserts).toEqual([]);
  });

  it("a real account still gets it, exactly as before", async () => {
    const f = fakeAdmin({ id: "u1", is_anonymous: false });
    await seedLicenseIfAbsent("u1", f.admin);
    expect(f.upserts).toHaveLength(1);
    expect(f.upserts[0]).toMatchObject({ user_id: "u1", tier: "free", status: "trial", notes: "launch-offer" });
  });

  it("if we can't tell who it is, nothing is given (tried again at the next sign-in)", async () => {
    for (const f of [fakeAdmin(null), fakeAdmin({ id: "x" }, { message: "down" })]) {
      await seedLicenseIfAbsent("x", f.admin);
      expect(f.upserts).toEqual([]);
    }
  });

  it("isGuest reads Supabase's own flag only", () => {
    expect(isGuest({ is_anonymous: true })).toBe(true);
    expect(isGuest({ is_anonymous: false })).toBe(false);
    expect(isGuest({})).toBe(false);
  });
});
