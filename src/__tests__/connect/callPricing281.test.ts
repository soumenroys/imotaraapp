/**
 * #281 Connect audio/video money (owner 19 + 21 Dec 2026).
 * Locks: call charge formula, fee only on the counsellor part, call part all
 * Imotara's, sums exact, balance kept in chat-minute units, partial last
 * minute shrinks the call part first.
 */
import { describe, it, expect } from "vitest";
import {
  callChargePerMin,
  pricePerMin,
  creditPerMinute,
  splitCallSessionEarnings,
  normalizeCallFeeRate,
  callFeePercentToRate,
  normalizeCallPricing,
  balanceInRupees,
  minutesAffordable,
  DEFAULT_CALL_PRICING,
  DEFAULT_CALL_FEE_RATE,
} from "@/lib/connect/callPricing";

describe("call charge", () => {
  it("video ≈ ₹1.1/min and audio ≈ ₹0.28/min at ₹90/$ (board figures)", () => {
    const v = callChargePerMin("video", 90)!;
    const a = callChargePerMin("audio", 90)!;
    // 0.004 × 2 × 90 × 1.0413 × 1.5
    expect(v).toBeCloseTo(1.1246, 4);
    expect(a).toBeCloseTo(0.2812, 4);
  });
  it("refuses an unusable dollar rate instead of guessing", () => {
    expect(callChargePerMin("video", NaN)).toBeNull();
    expect(callChargePerMin("video", 1)).toBeNull();
    expect(callChargePerMin("video", 0)).toBeNull();
  });
  it("bad settings fields fall back to the defaults", () => {
    const p = normalizeCallPricing({ videoUsdPerParticipantMin: "x", multiplier: 99, participants: 5 });
    expect(p).toEqual(DEFAULT_CALL_PRICING);
    expect(normalizeCallPricing(null)).toEqual(DEFAULT_CALL_PRICING);
  });
});

describe("fee rate", () => {
  it("defaults to 25 %, clamps to 0–35 %", () => {
    expect(normalizeCallFeeRate(undefined)).toBe(DEFAULT_CALL_FEE_RATE);
    expect(normalizeCallFeeRate("")).toBe(DEFAULT_CALL_FEE_RATE);
    expect(normalizeCallFeeRate(0.5)).toBe(0.35);
    expect(normalizeCallFeeRate(-1)).toBe(0);
    expect(callFeePercentToRate(35)).toBe(0.35);
    expect(callFeePercentToRate(36)).toBeNull();
    expect(callFeePercentToRate("")).toBeNull();
  });
});

describe("price and credit units", () => {
  it("chat price is the rate; calls add the call charge", () => {
    expect(pricePerMin("chat", 10, 5)).toBe(10);
    expect(pricePerMin("video", 15, 1.1246)).toBe(16.1246);
  });
  it("a video minute uses (price ÷ chat price paid) chat minutes", () => {
    expect(creditPerMinute("chat", 10, 10)).toBe(1);
    expect(creditPerMinute("video", 16.1246, 10)).toBeCloseTo(1.6125, 4);
    expect(creditPerMinute("video", 16, 0)).toBeNull();
  });
});

describe("split", () => {
  const cases: Array<[number, number, number, number, number]> = [
    [30, 15, 1.1246, 0.25, 10],
    [7, 12.37, 0.2812, 0.3, 9.99],
    [1, 0, 1.1246, 0.25, 10],
    [45, 33.33, 1.1246, 0, 7.77],
  ];
  it.each(cases)("fee + counsellor === charged (min %d)", (min, rate, call, fee, chat) => {
    const s = splitCallSessionEarnings(min, rate, call, fee, chat);
    expect(+(s.platformFee + s.consultantCredited).toFixed(4)).toBe(s.amountCharged);
  });
  it("fee only on the counsellor part; call part all Imotara's", () => {
    const s = splitCallSessionEarnings(10, 15, 1.1246, 0.25, 10);
    expect(s.amountCharged).toBeCloseTo(161.246, 4);
    expect(s.callPart).toBeCloseTo(11.246, 4);
    expect(s.consultantCredited).toBeCloseTo(112.5, 4);
    expect(s.platformFee).toBeCloseTo(37.5 + 11.246, 4);
    expect(s.creditMinutes).toBeCloseTo(16.12, 2);
  });
  it("a partly-covered last minute shrinks the call part first", () => {
    // 2 minutes cost 2×16.1246 = 32.2492; only 3.1 chat minutes × ₹10 = ₹31 left
    const s = splitCallSessionEarnings(2, 15, 1.1246, 0.25, 10, 3.1);
    expect(s.amountCharged).toBeCloseTo(31, 4);
    expect(s.consultantCredited).toBeCloseTo(30 * 0.75, 4); // counsellor part intact
    expect(s.callPart).toBeCloseTo(1, 4);
    expect(s.creditMinutes).toBeCloseTo(3.1, 2);
  });
});

describe("rupee balance", () => {
  it("shows ₹ and minutes affordable", () => {
    expect(balanceInRupees(30, 10)).toBe(300);
    expect(balanceInRupees(-1, 10)).toBe(0);
    expect(minutesAffordable(300, 16.1246)).toBe(18);
    expect(minutesAffordable(300, 10)).toBe(30);
    expect(minutesAffordable(0, 10)).toBe(0);
  });
});

import { splitForSession, creditStepFor, splitSessionEarnings, creditStep, type SessionPriceTerms } from "@/lib/connect/money";

describe("one entry point for every completion path", () => {
  const chat: SessionPriceTerms = { mode: "chat", modeRate: 0, callCharge: 0, feeRate: 0.2, callFeeRate: 0.25 };
  const video: SessionPriceTerms = { mode: "video", modeRate: 15, callCharge: 1.1246, feeRate: 0.2, callFeeRate: 0.25 };
  it("chat is byte-for-byte the #261 maths", () => {
    expect(splitForSession(chat, 12, 9.99, 4, 13)).toEqual(splitSessionEarnings(12, 9.99, 0.2, 4, 13));
    expect(creditStepFor(chat, 10, true)).toBe(creditStep(true));
    expect(creditStepFor(chat, 10, false)).toBe(1);
  });
  it("video bills counsellor rate + call charge, in chat-minute units", () => {
    const s = splitForSession(video, 10, 10);
    expect(s.amountCharged).toBeCloseTo(161.246, 4);
    expect(s.consultantCredited).toBeCloseTo(112.5, 4);
    expect(creditStepFor(video, 10, false)).toBeCloseTo(1.6125, 4);
  });
  it("translation never changes a call's step", () => {
    expect(creditStepFor(video, 10, true)).toBe(creditStepFor(video, 10, false));
  });
});
