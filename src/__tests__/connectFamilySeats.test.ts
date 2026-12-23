// #309 ⑦ care-home seat — owner 24 Dec 2026:
//   only orgs with the switch ON · keep your own seat / plan · family seats never see the home's pages.
import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { planFamilySeat, orgGivesFamilySeats, isFamilySeat } from "@/lib/connect/familySeats";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const HOME = "home-1", HOME2 = "home-2", F = "father", M = "mother";
const base = { desired: [], managed: [], otherActiveMembership: false, hasPersonalPlan: false, removedOrgIds: [] };

describe("planFamilySeat", () => {
  it("takes a seat when a live link's elder lives in a seat-giving home", () => {
    expect(planFamilySeat({ ...base, desired: [{ orgId: HOME, elderId: F }] }))
      .toEqual([{ kind: "take", candidates: [{ orgId: HOME, elderId: F }] }]);
  });
  it("does nothing without a live link in such a home", () => {
    expect(planFamilySeat(base)).toEqual([]);
  });
  it("keeps the relative's own workplace seat (owner: 'Keep his own seat')", () => {
    expect(planFamilySeat({ ...base, desired: [{ orgId: HOME, elderId: F }], otherActiveMembership: true })).toEqual([]);
  });
  it("never seats someone with a personal paid plan (releasing would drop them to free)", () => {
    expect(planFamilySeat({ ...base, desired: [{ orgId: HOME, elderId: F }], hasPersonalPlan: true })).toEqual([]);
  });
  it("never re-seats a relative the home removed", () => {
    expect(planFamilySeat({ ...base, desired: [{ orgId: HOME, elderId: F }], removedOrgIds: [HOME] })).toEqual([]);
  });
  it("tries the next home when the first one removed them", () => {
    expect(planFamilySeat({
      ...base, desired: [{ orgId: HOME, elderId: F }, { orgId: HOME2, elderId: M }], removedOrgIds: [HOME],
    })).toEqual([{ kind: "take", candidates: [{ orgId: HOME2, elderId: M }] }]);
  });
  it("releases the seat when the link is no longer live", () => {
    expect(planFamilySeat({ ...base, managed: [{ orgId: HOME, elderId: F }] }))
      .toEqual([{ kind: "release", orgId: HOME }]);
  });
  it("keeps the seat while the link stays live", () => {
    expect(planFamilySeat({ ...base, desired: [{ orgId: HOME, elderId: F }], managed: [{ orgId: HOME, elderId: F }] }))
      .toEqual([]);
  });
  it("re-points the seat to the other parent in the same home when one link ends", () => {
    expect(planFamilySeat({ ...base, desired: [{ orgId: HOME, elderId: M }], managed: [{ orgId: HOME, elderId: F }] }))
      .toEqual([{ kind: "repoint", orgId: HOME, elderId: M }]);
  });
  it("holds at most ONE family seat", () => {
    const plan = planFamilySeat({
      ...base,
      desired: [{ orgId: HOME, elderId: F }, { orgId: HOME2, elderId: M }],
      managed: [{ orgId: HOME, elderId: F }, { orgId: HOME2, elderId: M }],
    });
    expect(plan).toEqual([{ kind: "release", orgId: HOME2 }]);
  });
});

describe("orgGivesFamilySeats", () => {
  const now = Date.parse("2026-12-24T00:00:00Z");
  it("is OFF by default (companies, schools, NGOs never see family)", () => {
    expect(orgGivesFamilySeats({ status: "active", org_settings: {} }, now)).toBe(false);
    expect(orgGivesFamilySeats({ status: "active", org_settings: null }, now)).toBe(false);
    expect(orgGivesFamilySeats({ status: "active", org_settings: { family_seats: "true" } }, now)).toBe(false);
  });
  it("needs the switch, an active home and an unexpired licence", () => {
    const on = { family_seats: true };
    expect(orgGivesFamilySeats({ status: "active", org_settings: on }, now)).toBe(true);
    expect(orgGivesFamilySeats({ status: "suspended", org_settings: on }, now)).toBe(false);
    expect(orgGivesFamilySeats({ status: "active", expires_at: "2026-12-01T00:00:00Z", org_settings: on }, now)).toBe(false);
  });
  it("isFamilySeat reads family_of_user_id", () => {
    expect(isFamilySeat({ family_of_user_id: "x" })).toBe(true);
    expect(isFamilySeat({ family_of_user_id: null })).toBe(false);
    expect(isFamilySeat(null)).toBe(false);
  });
});

describe("guards and hooks stay wired", () => {
  it("family seats are refused by the org dashboard guard (both resolution paths)", () => {
    const src = read("src/app/api/org/_auth.ts");
    expect((src.match(/family_of_user_id\) return familySeatRefused\(\)/g) ?? []).length).toBe(2);
  });
  it("account deletion ends family links BEFORE the auth user is deleted (FK would null family_of_user_id)", () => {
    for (const f of ["src/lib/account/purgeUserData.ts", "src/app/api/admin/users/[userId]/route.ts"]) {
      const src = read(f);
      const end = src.indexOf("await endFamilyForDeletedAccount(");
      const del = src.indexOf("auth.admin.deleteUser(userId)");
      expect(end, f).toBeGreaterThan(0);
      expect(end, f).toBeLessThan(del);
    }
  });
  it("every place a link goes live or ends re-syncs seats", () => {
    expect(read("src/app/api/connect/family/route.ts").match(/syncFamilySeats\(/g)?.length).toBeGreaterThanOrEqual(3);
    expect(read("src/app/api/admin/connect/family/route.ts")).toContain("syncFamilySeats(db, userId)");
    expect(read("src/app/api/admin/connect/[id]/approve/route.ts")).toContain("syncFamilySeats(");
    expect(read("src/app/api/admin/connect/consultants/route.ts")).toContain("syncFamilySeats(");
    expect(read("src/app/api/org/dashboard/members/route.ts")).toContain("syncFamilySeats(admin, targetUserId)");
    expect(read("src/app/api/admin/organizations/[orgId]/members/route.ts")).toContain("syncFamilySeats(");
    expect(read("src/app/api/admin/organizations/[orgId]/route.ts")).toContain("syncOrgFamilySeats(admin, orgId)");
  });
  it("the home's family list is for owners/admins only", () => {
    const src = read("src/app/api/org/dashboard/members/route.ts");
    expect(src).toMatch(/if \(auth\.role === "owner" \|\| auth\.role === "admin"\) \{\s*try \{ familyOfResidentsList = await familyOfResidents/);
  });
});

describe("family seats stay out of the home's per-person reports", () => {
  it("seat rows start with report_consent false and member-trends skips them", () => {
    expect(read("src/lib/connect/familySeats.ts")).toContain("report_consent: false");
    expect(read("src/app/api/org/dashboard/member-trends/route.ts"))
      .toContain("m.report_consent && !m.family_of_user_id");
  });
});

describe("family charge function (SQL v52 fix)", () => {
  it("names table columns in full — v49's bare charged_paise was ambiguous and every charge failed", () => {
    const sql = read("docs/sql/connect_v52_family_charge_fix.sql");
    expect(sql).toContain("#variable_conflict use_column");
    expect(sql).toContain("charged_paise  = c.charged_paise  + v_cost");
    expect(sql).toContain("revoke execute on function public.connect_family_charge(uuid, integer) from public, anon, authenticated;");
  });
  it("a failed charge gives the claimed time back", () => {
    expect(read("src/lib/connect/familyCalls.ts")).toMatch(/charge failed[\s\S]{0,400}\.eq\("last_billed_at", claimedAt\)/);
  });
});
