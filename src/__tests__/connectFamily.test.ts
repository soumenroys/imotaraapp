// #309 family in Connect — pure helpers.
import { describe, it, expect } from "vitest";
import {
  newFamilyCode, normaliseCode, CODE_RE, looksLikeEmail, linkState,
  parseFamilyPrices, DEFAULT_FAMILY_PRICES, familyWindowsError, topUpPaise,
  effectiveFamilyPrices, pricesFromRupees, familyBillableSeconds, familyCost,
  FAMILY_MAX_TICK_SECONDS, FAMILY_MIN_TICK_SECONDS, isFamilyRelation, FAMILY_RELATIONS, RELATION_LABEL,
} from "@/lib/connect/family";

describe("family connection codes", () => {
  it("are 8 characters without 0, O, 1 or I", () => {
    for (let i = 0; i < 500; i++) {
      const c = newFamilyCode();
      expect(c).toMatch(CODE_RE);
      expect(c).not.toMatch(/[01OI]/);
    }
  });
  it("use every byte value safely (no undefined characters)", () => {
    const c = newFamilyCode(() => new Uint8Array([0, 31, 32, 255, 128, 64, 7, 200]));
    expect(c).toMatch(CODE_RE);
  });
  it("normalise what people type", () => {
    expect(normaliseCode("abcd-2345")).toBe("ABCD2345");
    expect(normaliseCode(" ABCD 2345 ")).toBe("ABCD2345");
    expect(normaliseCode("ABCD0345")).toBeNull(); // 0 is never in a code
    expect(normaliseCode("ABC")).toBeNull();
    expect(normaliseCode("someone@example.com")).toBeNull();
  });
  it("tell an email from a code", () => {
    expect(looksLikeEmail("someone@example.com")).toBe(true);
    expect(looksLikeEmail("ABCD2345")).toBe(false);
  });
});

describe("family relations", () => {
  it("every relation has a label; unknown values are refused", () => {
    for (const r of FAMILY_RELATIONS) expect(RELATION_LABEL[r]).toBeTruthy();
    expect(isFamilyRelation("son")).toBe(true);
    expect(isFamilyRelation("friend")).toBe(false);
    expect(isFamilyRelation(undefined)).toBe(false);
  });
});

describe("linkState", () => {
  it("is live only when accepted AND both sides are approved", () => {
    expect(linkState({ status: "accepted" }, "approved", "approved")).toBe("live");
    expect(linkState({ status: "accepted" }, "pending", "approved")).toBe("waiting_for_approval");
    expect(linkState({ status: "accepted" }, "approved", "pending")).toBe("waiting_for_approval");
    expect(linkState({ status: "accepted" }, "approved", null)).toBe("waiting_for_approval");
    expect(linkState({ status: "accepted" }, "suspended", "approved")).toBe("waiting_for_approval");
    // #309 review 25 Dec: a rejected side is said plainly, never "being checked" for ever
    expect(linkState({ status: "accepted" }, "rejected", "approved")).toBe("not_approved");
    expect(linkState({ status: "accepted" }, "approved", "rejected")).toBe("not_approved");
  });
  it("pending, declined and removed never become live", () => {
    expect(linkState({ status: "pending" }, "approved", "approved")).toBe("waiting_for_elder");
    expect(linkState({ status: "declined" }, "approved", "approved")).toBe("declined");
    expect(linkState({ status: "removed" }, "approved", "approved")).toBe("removed");
  });
});

describe("parseFamilyPrices", () => {
  it("reads the setting and falls back per field", () => {
    expect(parseFamilyPrices({ chat_paise_min: 60, audio_paise_min: 160, video_paise_min: 210 }))
      .toEqual({ chat: 60, audio: 160, video: 210 });
    expect(parseFamilyPrices(null)).toEqual(DEFAULT_FAMILY_PRICES);
    expect(parseFamilyPrices({ chat_paise_min: -5, audio_paise_min: "x", video_paise_min: 0 }))
      .toEqual(DEFAULT_FAMILY_PRICES);
  });
});

describe("familyWindowsError", () => {
  const ok = { days: ["monday", "Friday"], start: "18:00", end: "20:30", timezone: "Asia/Kolkata" };
  it("accepts any time (null) and the registration shape", () => {
    expect(familyWindowsError(null)).toBeNull();
    expect(familyWindowsError([ok])).toBeNull();
    expect(familyWindowsError([{ ...ok, months: ["january"], year: "2027" }])).toBeNull();
  });
  it("refuses bad slots", () => {
    expect(familyWindowsError([{ ...ok, days: [] }])).toBeTruthy();
    expect(familyWindowsError([{ ...ok, start: "25:00" }])).toBeTruthy();
    expect(familyWindowsError([{ ...ok, extra: 1 }])).toBeTruthy();
    expect(familyWindowsError("monday")).toBeTruthy();
    expect(familyWindowsError(Array(29).fill(ok))).toBeTruthy();
  });
});

import fs from "fs";
import path from "path";
const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

describe("#309 wiring", () => {
  it("the registration form uses the shared relation list (no second copy)", () => {
    const src = read("src/app/connect/register/page.tsx");
    expect(src).toContain('from "@/lib/connect/familyRelations"');
    expect(src).not.toMatch(/\["grandson",\s*"Grandson"\]/);
  });
  it("family-only registrations are stored as family_only and never priced", () => {
    const src = read("src/app/api/connect/consultant/register/route.ts");
    expect(src).toContain('body.family_only === true');
    expect(src).toContain('visibility: "family_only"');
    expect(src).toMatch(/if \(familyOnly\) \{\s*body\.rate_per_min = 0;/);
  });
  it("an org admin can never turn a family-only profile into an org companion", () => {
    const src = read("src/app/api/org/dashboard/connect-companions/route.ts");
    expect(src).toContain('consultant.visibility === "family_only"');
  });
  it("minutes are never sold for a family-only profile", () => {
    expect(read("src/app/api/connect/wallet/recharge/create/route.ts")).toContain('.neq("visibility", "family_only")');
  });
});

describe("#309 top-up", () => {
  it("any whole amount from ₹50 to ₹1,00,000", () => {
    expect(topUpPaise(50)).toBe(5000);
    expect(topUpPaise("200")).toBe(20000);
    expect(topUpPaise(100000)).toBe(10_000_000);
    expect(topUpPaise(49)).toBeNull();
    expect(topUpPaise(100001)).toBeNull();
    expect(topUpPaise(75.5)).toBeNull();
    expect(topUpPaise("abc")).toBeNull();
  });
  it("what a payment is for comes from the server's order, never the browser", () => {
    const v = read("src/app/api/connect/family/topup/verify/route.ts");
    expect(v).toContain("fetchRzpOrder(orderId)");
    expect(v).toContain("notes.userId !== user.id");
    expect(v).toContain("paise: order.amount");
    expect(v).not.toMatch(/body\?\.(amount|rupees|link_?[iI]d)/);
  });
  it("the webhook adds a family top-up only when the payment paid its order in full", () => {
    const w = read("src/app/api/payments/razorpay/webhook/route.ts");
    expect(w).toContain("purpose === FAMILY_TOPUP_PURPOSE");
    expect(w).toMatch(/if \(!paidInFull \|\| !paymentId/);
  });
  it("SQL v50: server-only, adds a payment once", () => {
    const sql = read("docs/sql/connect_v50_family_credit.sql");
    expect(sql).toContain("security definer");
    expect(sql).toMatch(/revoke execute on function public\.connect_family_credit\(uuid, uuid, bigint, text\) from public, anon, authenticated/);
    expect(sql).toContain("on conflict (ref_id) where reason = 'top_up' do nothing");
  });
});

describe("#309 per-link family rates (owner 24 Dec)", () => {
  const D = { chat: 50, audio: 150, video: 200 };
  it("no link rate ⇒ the default", () => {
    expect(effectiveFamilyPrices(D, null)).toEqual({ ...D, custom: false });
  });
  it("a link rate replaces the default, field by field", () => {
    expect(effectiveFamilyPrices(D, { chat_paise_min: 30, audio_paise_min: 100, video_paise_min: 120 }))
      .toEqual({ chat: 30, audio: 100, video: 120, custom: true });
    expect(effectiveFamilyPrices(D, { video_paise_min: 300 })).toEqual({ chat: 50, audio: 150, video: 300, custom: true });
    expect(effectiveFamilyPrices(D, { chat_paise_min: -1 })).toEqual({ ...D, custom: false });
  });
  it("admin types rupees per minute", () => {
    expect(pricesFromRupees({ chat: "0.50", audio: 1.5, video: "2" })).toEqual({ prices: { chat: 50, audio: 150, video: 200 }, error: null });
    expect(pricesFromRupees({ chat: "0.505", audio: 1, video: 2 }).prices).toBeNull();
    expect(pricesFromRupees({ chat: "0", audio: 1, video: 2 }).prices).toBeNull();
    expect(pricesFromRupees({ chat: "", audio: 1, video: 2 }).prices).toBeNull();
    expect(pricesFromRupees({ chat: 1001, audio: 1, video: 2 }).prices).toBeNull();
  });
});

describe("#309 family billing clock (server time)", () => {
  const t0 = Date.parse("2026-12-24T10:00:00Z");
  const iso = (ms: number) => new Date(ms).toISOString();
  it("bills the seconds since the last bill", () => {
    expect(familyBillableSeconds(iso(t0), null, t0 + 60_000)).toEqual({ seconds: 60, stale: false, tooSoon: false });
    expect(familyBillableSeconds(null, iso(t0), t0 + 45_000)).toEqual({ seconds: 45, stale: false, tooSoon: false });
  });
  it("ignores a second tick too soon (both people ticking)", () => {
    expect(familyBillableSeconds(iso(t0), null, t0 + (FAMILY_MIN_TICK_SECONDS - 1) * 1000).tooSoon).toBe(true);
  });
  it("never bills a long silence: capped and marked stale", () => {
    expect(familyBillableSeconds(iso(t0), null, t0 + 30 * 60_000)).toEqual({ seconds: FAMILY_MAX_TICK_SECONDS, stale: true, tooSoon: false });
  });
  it("cost rounds up like the database charge", () => {
    expect(familyCost(150, 60)).toBe(150);
    expect(familyCost(50, 1)).toBe(1);
    expect(familyCost(200, 90)).toBe(300);
    const sql = read("docs/sql/connect_v49_family_links.sql");
    expect(sql).toContain("v_cost := ceil(v_call.rate_paise_min * p_seconds / 60.0);");
  });
});

describe("#309 family calls wiring", () => {
  it("only one of two simultaneous ticks bills (claim on last_billed_at)", () => {
    const src = read("src/lib/connect/familyCalls.ts");
    expect(src).toContain('claim.eq("last_billed_at", call.last_billed_at)');
    expect(src).toContain('db.rpc("connect_family_charge"');
  });
  it("the browser never says how long — the tick route sends no duration", () => {
    const src = read("src/app/api/connect/family/calls/[id]/tick/route.ts");
    expect(src).not.toMatch(/req\.json\(/);
  });
  it("the rate is locked from the link when the call starts", () => {
    const src = read("src/app/api/connect/family/calls/route.ts");
    expect(src).toContain("const rate = link.prices[mode];");
    expect(src).toContain("rate_paise_min: rate");
  });
  it("Connect session calls still ask the session route by default", () => {
    expect(read("src/components/connect/CallPanel.tsx")).toContain("tokenUrl ?? `/api/connect/sessions/${sessionId}/call-token`");
  });
  it("rates are changed only by owner/admin, never a reviewer", () => {
    expect(read("src/app/api/admin/connect/family/prices/route.ts")).toContain('auth.admin.role === "connect_reviewer"');
  });
  it("SQL v51: messages table server-only, one open call per pair", () => {
    const sql = read("docs/sql/connect_v51_family_sessions.sql");
    expect(sql).toContain("revoke all on public.connect_family_messages from public, anon, authenticated;");
    expect(sql).toContain("grant select, insert, update, delete on public.connect_family_messages to service_role;");
    expect(sql).toMatch(/connect_family_calls_one_open[\s\S]*where status in \('ringing','active'\)/);
  });
});
