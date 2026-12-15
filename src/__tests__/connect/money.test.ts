/**
 * src/__tests__/connect/money.test.ts
 *
 * Regression tests for the Connect 80/20 platform-fee split
 * (P2-16, code_review_audit_2026_08_14). The whole point of
 * splitSessionEarnings is that platformFee + consultantCredited ===
 * amountCharged is true BY CONSTRUCTION — these tests exist to catch any
 * future change that breaks that invariant, especially the exact
 * repeating-decimal rate that originally exposed the float-drift bug
 * (P1-4).
 */

import { describe, it, expect } from "vitest";
import {
  splitSessionEarnings,
  DEFAULT_PLATFORM_FEE_RATE as PLATFORM_FEE_RATE,
  creditMinutesFor,
  creditStep,
  normalizeFeeRate,
  feePercentToRate,
} from "@/lib/connect/money";
import { isBillingFresh } from "@/lib/connect/billingFresh";

describe("splitSessionEarnings", () => {
  it("reconciles exactly: platformFee + consultantCredited === amountCharged", () => {
    const cases: [number, number][] = [
      [3, 36.663],   // the exact P1-4 audit repro (109.98899999999999 raw)
      [1, 5],
      [0, 10],       // zero minutes
      [7, 12.345],
      [60, 0.01],    // smallest legal rate (rate_per_min CHECK > 0)
      [1000, 999.9999],
    ];
    for (const [minutes, rate] of cases) {
      const split = splitSessionEarnings(minutes, rate);
      expect(split.platformFee + split.consultantCredited).toBeCloseTo(split.amountCharged, 10);
    }
  });

  it("matches the exact P1-4 audit numbers", () => {
    const split = splitSessionEarnings(3, 36.663);
    expect(split.amountCharged).toBe(109.989);
    expect(split.platformFee).toBe(21.9978);
    expect(split.consultantCredited).toBe(87.9912);
  });

  it("platformFee is ~20% (within rounding) of amountCharged", () => {
    const split = splitSessionEarnings(10, 50);
    expect(split.amountCharged).toBe(500);
    expect(split.platformFee).toBeCloseTo(500 * PLATFORM_FEE_RATE, 10);
  });

  it("zero minutes produces zero everywhere, no NaN/negative", () => {
    const split = splitSessionEarnings(0, 36.663);
    expect(split).toEqual({ amountCharged: 0, platformFee: 0, consultantCredited: 0, creditMinutes: 0 });
  });

  it("consultantCredited is never negative for any positive input", () => {
    for (const rate of [0.01, 1, 36.663, 999.9999]) {
      for (const minutes of [0, 1, 5, 60, 500]) {
        const split = splitSessionEarnings(minutes, rate);
        expect(split.consultantCredited).toBeGreaterThanOrEqual(0);
        expect(split.platformFee).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("output never carries more than 4 decimal places (matches NUMERIC(12,4) columns)", () => {
    const split = splitSessionEarnings(7, 12.345);
    for (const v of [split.amountCharged, split.platformFee, split.consultantCredited]) {
      const decimals = (String(v).split(".")[1] ?? "").length;
      expect(decimals).toBeLessThanOrEqual(4);
    }
  });
});

// ── #261 (owner, 15 Dec 2026): per-counsellor fee + translation paid in minutes ──
describe("#261 per-counsellor platform fee", () => {
  it("uses the counsellor's own fee: 0 %, 20 %, 30 %", () => {
    expect(splitSessionEarnings(10, 10, 0)).toMatchObject({ amountCharged: 100, platformFee: 0, consultantCredited: 100 });
    expect(splitSessionEarnings(10, 10, 0.2)).toMatchObject({ amountCharged: 100, platformFee: 20, consultantCredited: 80 });
    expect(splitSessionEarnings(10, 10, 0.3)).toMatchObject({ amountCharged: 100, platformFee: 30, consultantCredited: 70 });
  });

  it("a fee outside 0–30 % can never be applied", () => {
    expect(normalizeFeeRate(0.9)).toBe(0.3);
    expect(normalizeFeeRate(-1)).toBe(0);
    expect(normalizeFeeRate(null)).toBe(0.2);
    expect(normalizeFeeRate("abc")).toBe(0.2);
  });

  it("admin percent input: 0–30 accepted, anything else refused", () => {
    expect(feePercentToRate(20)).toBe(0.2);
    expect(feePercentToRate("0")).toBe(0);
    expect(feePercentToRate(30)).toBe(0.3);
    expect(feePercentToRate(12.5)).toBe(0.125);
    expect(feePercentToRate(31)).toBeNull();
    expect(feePercentToRate(-1)).toBeNull();
    expect(feePercentToRate("")).toBeNull();
    expect(feePercentToRate("x")).toBeNull();
  });
});

describe("#261 translation uses 1.1 bought minutes, extra goes to Imotara", () => {
  it("a translated minute consumes 1.1 bought minutes", () => {
    expect(creditStep(true)).toBe(1.1);
    expect(creditStep(false)).toBe(1);
    expect(creditMinutesFor(10, 10)).toBe(11);
    expect(creditMinutesFor(10, 4)).toBe(10.4);
    expect(creditMinutesFor(10, 0)).toBe(10);
    expect(creditMinutesFor(3, 99)).toBe(3.3); // translated can't exceed real minutes
  });

  it("user pays exactly what they bought; counsellor earns on real minutes only", () => {
    // Bought at ₹10/min, 10 minutes all translated, fee 20 %.
    const s = splitSessionEarnings(10, 10, 0.2, 10);
    expect(s.creditMinutes).toBe(11);
    expect(s.amountCharged).toBe(110);        // 11 bought minutes × ₹10
    expect(s.consultantCredited).toBe(80);    // 80 % of the 10 real minutes
    expect(s.platformFee).toBe(30);           // ₹20 fee + ₹10 translation
    expect(s.platformFee + s.consultantCredited).toBeCloseTo(s.amountCharged, 10);
  });

  it("the live 11 Aug bug can't recur: counsellor never gets more than (1 − fee) of the counsellor part", () => {
    // Before #261: paid 0.07/min, billed at 0.077, credited 0.1848 for 3 min (88 % of what was paid).
    const s = splitSessionEarnings(3, 0.07, 0.2, 3);
    expect(s.amountCharged).toBeCloseTo(0.231, 10);   // 3.3 bought minutes × 0.07 — what the user paid for
    expect(s.consultantCredited).toBeCloseTo(0.168, 10); // 80 % of 3 × 0.07
  });

  it("a last, partly-covered minute shrinks the translation part first", () => {
    // 10 real minutes, all translated, but only 10.5 bought minutes were left.
    const s = splitSessionEarnings(10, 10, 0.2, 10, 10.5);
    expect(s.creditMinutes).toBe(10.5);
    expect(s.amountCharged).toBe(105);
    expect(s.consultantCredited).toBe(80);   // counsellor untouched
    expect(s.platformFee).toBe(25);          // ₹20 fee + ₹5 translation
  });

  it("if even real minutes were not fully covered, nobody is paid for uncovered time", () => {
    const s = splitSessionEarnings(10, 10, 0.2, 0, 9.4);
    expect(s.amountCharged).toBe(94);
    expect(s.consultantCredited).toBeCloseTo(75.2, 10);
    expect(s.platformFee + s.consultantCredited).toBeCloseTo(s.amountCharged, 10);
  });

  it("free counsellor (price 0) charges nothing even with translation", () => {
    expect(splitSessionEarnings(30, 0, 0.2, 30)).toMatchObject({ amountCharged: 0, platformFee: 0, consultantCredited: 0, creditMinutes: 33 });
  });
});

describe("#261 F4 billing must be alive to chat", () => {
  const now = Date.parse("2026-12-16T10:00:00Z");
  const ago = (s: number) => new Date(now - s * 1000).toISOString();
  it("tick in the last 150 s → allowed; older → paused", () => {
    expect(isBillingFresh({ nowMs: now, lastTickAt: ago(70), clientFirstMessageAt: null })).toBe(true);
    expect(isBillingFresh({ nowMs: now, lastTickAt: ago(150), clientFirstMessageAt: null })).toBe(true);
    expect(isBillingFresh({ nowMs: now, lastTickAt: ago(151), clientFirstMessageAt: null })).toBe(false);
  });
  it("no tick yet: counsellor may greet before the client writes", () => {
    expect(isBillingFresh({ nowMs: now, lastTickAt: null, clientFirstMessageAt: null })).toBe(true);
  });
  it("no tick yet: the client gets 150 s after their first message for the first tick to arrive", () => {
    expect(isBillingFresh({ nowMs: now, lastTickAt: null, clientFirstMessageAt: ago(60) })).toBe(true);
    expect(isBillingFresh({ nowMs: now, lastTickAt: null, clientFirstMessageAt: ago(200) })).toBe(false);
  });
});
