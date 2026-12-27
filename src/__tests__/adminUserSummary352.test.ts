/**
 * #352 (owner 27 Dec 2026): Admin → Users shows real people · never got a reply · our test accounts,
 * and hides our test accounts from the list unless "Show our test accounts" is ticked.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { summariseUsers } from "@/lib/admin/userSummary";

const read = (f: string) => readFileSync(join(process.cwd(), f), "utf8");

describe("summariseUsers", () => {
  const users = [
    { id: "a", email: "x@y.org" },                                         // real, replied
    { id: "b", email: null },                                              // empty guest
    { id: "c", email: null, app_metadata: { imotara_internal: true } },    // test (flag)
    { id: "d", email: "Team@Z.com" },                                      // test (team email), replied
    { id: "e", email: null, app_metadata: { imotara_internal: "true" } },  // not exactly true ⇒ not test
  ];
  it("splits every account into exactly one group", () => {
    const s = summariseUsers(users, new Set(["a", "d", "e"]), new Set(["team@z.com"]));
    expect(s).toEqual({ total: 5, real: 2, neverReplied: 1, test: 2 });
    expect(s.real + s.neverReplied + s.test).toBe(s.total);
  });
  it("no team list ⇒ only flagged accounts are tests", () => {
    expect(summariseUsers(users, new Set(), new Set()).test).toBe(1);
  });
});

describe("summary route + list", () => {
  it("summary route: admin only, pages both reads, returns counts only", () => {
    const r = read("src/app/api/admin/users/summary/route.ts");
    expect(r).toMatch(/adminAuthorized\(req\)/);
    expect(r).toMatch(/listUsers\(\{ page, perPage: PAGE \}\)/);
    expect(r).toMatch(/\.range\(off, off \+ PAGE - 1\)/);
    expect(r).not.toMatch(/email:\s*u\.email[^\n]*NextResponse/);
  });
  it("list route asks v8 with hide_test (default hidden), falls back to v7", () => {
    const r = read("src/app/api/admin/licenses/route.ts");
    expect(r).toMatch(/searchParams\.get\("showTest"\) !== "1"/);
    expect(r).toMatch(/rpc\("admin_search_users_v8",[^\n]*hide_test: hideTest/);
    expect(r.indexOf("admin_search_users_v8")).toBeLessThan(r.indexOf('rpc("admin_search_users_v7"'));
  });
  it("v8 SQL: security definer locked to service_role; no email in the file", () => {
    const sql = read("docs/sql/admin_v8_hide_test_accounts.sql");
    expect(sql).toMatch(/security definer/);
    expect(sql).toMatch(/revoke execute on function admin_search_users_v8\([^)]*\)\s*\n\s*from public, anon, authenticated;/);
    expect(sql).toMatch(/grant\s+execute on function admin_search_users_v8\([^)]*\)\s*\n\s*to service_role;/);
    expect(sql).toMatch(/\(not hide_test or not base\.is_test\)/);
    expect(sql.match(/[\w.+-]+@[\w-]+\.[a-z]{2,}/gi) ?? []).toEqual([]);
  });
  it("admin page: 3 cards + 'Show our test accounts' (off by default)", () => {
    const p = read("src/app/admin/page.tsx");
    expect(p).toMatch(/useState\(false\);\s*\n\s*const \[testHidden/);
    expect(p).toMatch(/Real people who got at least 1 reply/);
    expect(p).toMatch(/Show our test accounts/);
    expect(p).toMatch(/fetch\("\/api\/admin\/users\/summary"/);
  });
});
