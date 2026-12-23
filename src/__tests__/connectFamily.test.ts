// #309 family in Connect — pure helpers.
import { describe, it, expect } from "vitest";
import {
  newFamilyCode, normaliseCode, CODE_RE, looksLikeEmail, linkState,
  parseFamilyPrices, DEFAULT_FAMILY_PRICES, familyWindowsError, isFamilyRelation, FAMILY_RELATIONS, RELATION_LABEL,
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
  it("the registration form offers exactly the server's relations, with the same labels", () => {
    const all = read("src/app/connect/register/page.tsx");
    const src = all.slice(all.indexOf("const FAMILY_RELATION_OPTIONS"), all.indexOf("];", all.indexOf("const FAMILY_RELATION_OPTIONS")));
    const pairs = [...src.matchAll(/\["([a-z_]+)","([A-Za-z]+)"\]/g)].map((m) => [m[1], m[2]]);
    expect(pairs).toEqual(FAMILY_RELATIONS.map((r) => [r, RELATION_LABEL[r]]));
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
