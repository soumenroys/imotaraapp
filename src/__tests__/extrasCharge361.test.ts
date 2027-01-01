// #361 Phase 3 step 19: Stars question 18, a reading for another saved person 6, Mindset 18 — everyone pays
// (owner 1 Jan); letter / arc / year review free but once a week / month / year; former Plus-only extras free;
// nothing unlimited: Plus, organisations and trials get 12 free replies a day from Day 30 (owner 1 Jan, option B).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { canPay, chargeExtra, extraPrice, _resetExtraPriceMemo } from "@/lib/imotara/tokenCharge";
import { generatedExtraOf, GENERATED_WINDOW_SECONDS, generatedBucket } from "@/lib/imotara/generatedExtras";
import { paidDailyFreeLimit, _resetFreeAllowanceMemo } from "@/lib/imotara/freeAllowance";
import { DEFAULT_TOKEN_PRICES } from "@/lib/imotara/tokenPrices";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const rpcDb = (data: unknown, error: unknown = null) => {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  return { calls, db: { rpc: async (fn: string, args: Record<string, unknown>) => { calls.push({ fn, args }); return { data, error }; } } };
};
const priceDb = (value: unknown) => ({
  from: () => { const c: Record<string, unknown> = {}; c.select = () => c; c.eq = () => c; c.maybeSingle = async () => ({ data: value }); return c; },
});

describe("tokenCharge helpers", () => {
  beforeEach(() => _resetExtraPriceMemo());
  it("default prices 18 / 6 / 18; admin list wins", async () => {
    expect(await extraPrice(priceDb(null) as never, "starsQuestion", 0)).toBe(18);
    expect(await extraPrice(priceDb(null) as never, "starsOtherReading", 0)).toBe(6);
    expect(await extraPrice(priceDb(null) as never, "mindsetInsight", 0)).toBe(18);
    _resetExtraPriceMemo();
    expect(await extraPrice(priceDb({ value: { prices: { starsQuestion: 20 } } }) as never, "starsQuestion", 0)).toBe(20);
  });
  it("can pay counts personal tokens only; unreadable ⇒ null", async () => {
    expect(await canPay(rpcDb([{ kind: "bought", balance: 17 }, { kind: "organisation", balance: 500 }]).db as never, "u", 18)).toBe(false);
    expect(await canPay(rpcDb([{ kind: "bought", balance: 17 }, { kind: "converted", balance: 1 }]).db as never, "u", 18)).toBe(true);
    expect(await canPay(rpcDb(null, { e: 1 }).db as never, "u", 18)).toBeNull();
  });
  it("charge: reason per extra, personal order, ref required", async () => {
    const f = rpcDb("spent");
    expect(await chargeExtra(f.db as never, { userId: "u", extra: "mindsetInsight", ref: "mindset:abcdefgh", price: 18 })).toBe("spent");
    expect(f.calls[0].args).toEqual({ p_user: "u", p_amount: 18, p_reason: "mindset_insight", p_ref: "mindset:abcdefgh", p_order: ["free", "gift", "converted", "bought"] });
    expect(await chargeExtra(rpcDb("spent").db as never, { userId: "u", extra: "starsQuestion", ref: "", price: 18 })).toBeNull();
  });
});

describe("letter / arc / year review", () => {
  it("recognised from the web flags or generatedMode; anything else is a reply", () => {
    expect(generatedExtraOf({ isLetterMode: true })).toBe("letter");
    expect(generatedExtraOf({ isArcMode: true })).toBe("arc");
    expect(generatedExtraOf({ isYearReviewMode: true })).toBe("yearReview");
    expect(generatedExtraOf({ generatedMode: "arc" })).toBe("arc");
    for (const b of [null, {}, { isLetterMode: "true" }, { generatedMode: "story" }]) expect(generatedExtraOf(b)).toBeNull();
  });
  it("once a week / month / year", () => {
    expect(GENERATED_WINDOW_SECONDS).toEqual({ letter: 604800, arc: 2592000, yearReview: 31536000 });
    expect(generatedBucket("letter")).toBe("gen-letter");
  });
  it("both reply routes: free, once per window, skipped entirely with the switch off", () => {
    for (const f of ["src/app/api/respond/route.ts", "src/app/api/chat-reply/route.ts"]) {
      const s = read(f);
      expect(s).toMatch(/const generated = tokensEnabled\(\) && (quotaUserId|authedUserId) \? generatedExtraOf\(body\) : null;/);
      expect(s).toContain("generatedBucket(generated)");
      expect(s).toContain("GENERATED_WINDOW_SECONDS[generated]");
    }
    expect(read("src/app/api/respond/route.ts")).toContain("if (quotaUserId && !isCrisisTier2(message) && !generated) {");
    const c = read("src/app/api/chat-reply/route.ts");
    expect(c).toContain("if (quotaInfo && !generated) {");
    expect(c).toContain("usageRecorded = true; // nothing counted toward the free replies");
  });
});

describe("nothing unlimited — paid daily free number", () => {
  const env = { ...process.env };
  afterEach(() => { process.env = { ...env }; _resetFreeAllowanceMemo(); });
  it("default 12 in the price list (owner 1 Jan: option B)", () => {
    expect(DEFAULT_TOKEN_PRICES.paidFreeRepliesPerDay).toBe(12);
  });
  it("switch off / Day 0 unset / before Day 30 ⇒ no limit (null); from Day 30 ⇒ 12", async () => {
    process.env.IMOTARA_TOKENS = "off";
    expect(await paidDailyFreeLimit(priceDb(null) as never, new Date("2027-03-01T00:00:00Z"))).toBeNull();
    process.env.IMOTARA_TOKENS = "on";
    delete process.env.IMOTARA_TOKENS_DAY0;
    expect(await paidDailyFreeLimit(priceDb(null) as never, new Date("2027-03-01T00:00:00Z"))).toBeNull();
    process.env.IMOTARA_TOKENS_DAY0 = "2027-02-06";
    expect(await paidDailyFreeLimit(priceDb(null) as never, new Date("2027-02-20T00:00:00Z"))).toBeNull();
    expect(await paidDailyFreeLimit(priceDb(null) as never, new Date("2027-03-10T00:00:00Z"))).toBe(12);
    _resetFreeAllowanceMemo();
    expect(await paidDailyFreeLimit(priceDb({ value: { prices: { paidFreeRepliesPerDay: 25 } } }) as never, new Date("2027-03-10T00:00:00Z"))).toBe(25);
  });
  it("chat-reply: paid/trial capped by it (crisis never); a failed token claim never caps a paid account", () => {
    const s = read("src/app/api/chat-reply/route.ts");
    expect(s).toContain("const paidCap = !capped && !isCrisisAdjacent && tokensEnabled()");
    expect(s).toContain("const freeLimit = capped ? dailyLimit : paidCap;");
    expect(s).toContain("claimReply(quotaAdmin as never, capped ? claimArgs : { ...claimArgs, freeLimit: null })");
    expect(s).toContain("if (!tokensEnabled()) return { licRow, usageCount: 0 };");
  });
  it("respond: the same for the fallback reply", () => {
    const s = read("src/app/api/respond/route.ts");
    expect(s).toContain("} else if (tokensEnabled()) {");
    expect(s).toContain("const paidCap = await paidDailyFreeLimit(quotaAdmin as never);");
  });
  it("admin screen can change it", () => {
    expect(read("src/app/admin/_components/TokenPrices.tsx")).toContain('{ label: "Free replies a day (Plus, organisations, trials)", keys: ["paidFreeRepliesPerDay"] }');
  });
});

describe("route wiring", () => {
  it("stars question: checked before the answer, charged once after it; short ⇒ the usual limit card; no tier exemption", () => {
    const s = read("src/app/api/astro/ask/route.ts");
    const check = s.indexOf('(await canPay(db as never, uid, price)) === false');
    expect(check).toBeGreaterThan(0);
    expect(check).toBeLessThan(s.indexOf("const r = await answerQuestion("));
    expect(s).toContain('return NextResponse.json({ kind: "limit", limit: null, usage: null, code: "needs_tokens", need: price });');
    expect(s.indexOf('chargeExtra(db as never, { userId: uid, extra: "starsQuestion"')).toBeGreaterThan(s.indexOf("if (!r) return"));
    // crisis / blocked topics answered before any price is read
    expect(s.indexOf('kind: "care"')).toBeLessThan(s.indexOf("const price = tokensEnabled()"));
    const q = read("src/lib/astro/quota.ts");
    expect(q).toMatch(/if \(tokensEnabled\(\)\) \{[\s\S]*?allowed: used < PAID_STARS_CEILING, spendsCredit: false/);
  });
  it("other person's reading: own chart free; never spent without pay=1; once per reading per period", () => {
    const s = read("src/app/api/astro/reading/route.ts");
    expect(s).toContain('const price = person && tokensEnabled() ? await extraPrice(db as never, "starsOtherReading") : 0;');
    expect(s).toContain('if (sp.get("pay") !== "1" || enough === false) {');
    expect(s).toContain("ref: `reading:${person}:${period}:${key}:${lang}:${system}:${hash}`");
    // a cached reading is returned before any price check
    expect(s.indexOf("cached: true")).toBeLessThan(s.indexOf("const price = person"));
  });
  it("mindset: only with the button (pay: true), charged only when an insight came back", () => {
    const s = read("src/app/api/mindset-analysis/route.ts");
    expect(s).toContain("if (body?.pay !== true || enough === false) {");
    expect(s).toContain("if (price > 0 && (parsed.analysis || parsed.advice)) {");
    expect(s.indexOf('extra: "mindsetInsight"')).toBeGreaterThan(s.indexOf('error: "analysis_unavailable"'));
  });
  it("former Plus-only extras free with tokens", () => {
    const g = read("src/lib/imotara/serverGate.ts");
    expect(g).toContain("if (tokensEnabled() && TOKEN_FREE_EXTRAS.has(feature)) return { ok: true, tier, userId };");
    const list = read("src/lib/imotara/featureGates.ts"); // the list lives here since step 33 (shared with the web pages)
    for (const f of ["HISTORY_UNLIMITED", "TRENDS_INSIGHTS", "EXPORT_DATA", "TTS_ADVANCED", "SEARCH_MODE", "REPLY_CADENCE"]) expect(list).toContain(`"${f}"`);
    expect(read("src/app/api/history/route.ts")).toContain('if (getLicenseMode() === "enforce" && !tokensEnabled()) {');
  });
});

vi.mock("server-only", () => ({}));
