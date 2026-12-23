// #309 ⑧ Connect age rules — public 18+, family 13+ (13–17 with a guardian's OK), under 13 none.
import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { connectAgeOf, storedAgeRange } from "@/lib/connect/ageGate";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");

describe("connectAgeOf", () => {
  it("no age given ⇒ adult (owner skipped #315)", () => {
    expect(connectAgeOf(undefined)).toBe("adult");
    expect(connectAgeOf({})).toBe("adult");
    expect(connectAgeOf({ connect_age_restricted: false, connect_age_range: null })).toBe("adult");
  });
  it("13–17 ⇒ minor", () => {
    expect(connectAgeOf({ connect_age_restricted: true, connect_age_range: "13_17" })).toBe("minor");
  });
  it("an old restricted flag without a range stays a minor (family with consent, never public)", () => {
    expect(connectAgeOf({ connect_age_restricted: true })).toBe("minor");
  });
  it("under 13 ⇒ no Connect", () => {
    expect(connectAgeOf({ connect_age_restricted: true, connect_age_range: "under_13" })).toBe("under_13");
  });
});

describe("storedAgeRange keeps nothing about adults", () => {
  it("only under_13 and 13_17", () => {
    expect(storedAgeRange("under_13")).toBe("under_13");
    expect(storedAgeRange("13_17")).toBe("13_17");
    expect(storedAgeRange("25_34")).toBeNull();
    expect(storedAgeRange(undefined)).toBeNull();
  });
});

describe("the rules are enforced on the server", () => {
  it("registration refuses under 13, and 13–17 unless family-only", () => {
    const s = read("src/app/api/connect/consultant/register/route.ts");
    expect(s).toMatch(/age === "under_13"[\s\S]{0,120}UNDER_13_MESSAGE/);
    expect(s).toMatch(/age === "minor" && !familyOnly[\s\S]{0,120}PUBLIC_ADULTS_MESSAGE/);
  });
  it("family request and accept refuse under 13; 13–17 still need the guardian's OK", () => {
    const s = read("src/app/api/connect/family/route.ts");
    expect(s.match(/=== "under_13"\) return bad\(UNDER_13_MESSAGE, 403\)/g)?.length).toBe(2);
    expect(s.match(/isMinor\(user\.user_metadata\) && body\.guardianConsent !== true/g)?.length).toBe(2);
  });
  it("public booking stays 18+", () => {
    expect(read("src/app/api/connect/sessions/route.ts")).toContain("connect_age_restricted === true");
  });
  it("settings sends the range so under 13 can be told apart", () => {
    expect(read("src/app/settings/page.tsx")).toContain('ageRange: userAge === "under_13" || userAge === "13_17" ? userAge : null');
  });
  it("an org can never turn a family-only profile public", () => {
    expect(read("src/app/api/org/dashboard/connect-companions/route.ts")).toContain('.neq("visibility", "family_only")');
  });
});
