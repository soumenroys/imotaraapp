/**
 * #311 (owner 22 + 26 Dec 2026): the organisation wellbeing view — whole org + each team, every org type.
 * 10+ people · weekly only · a week needs 5+ different people · team member counts after 28 days ·
 * exact score · never one person, never words · counted inside the database (no 1,000-row cut-off).
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { buildWellbeing, usageByWeek, WELLBEING_MIN_MEMBERS, WELLBEING_MIN_WEEK_CONTRIBUTORS, TEAM_MIN_TENURE_DAYS } from "@/lib/org/wellbeingWeekly";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("#311 rules", () => {
  it("the limits are the owner's: 10 people, 5 per week, 28 days in a team", () => {
    expect(WELLBEING_MIN_MEMBERS).toBe(10);
    expect(WELLBEING_MIN_WEEK_CONTRIBUTORS).toBe(5);
    expect(TEAM_MIN_TENURE_DAYS).toBe(28);
  });

  it("fewer than 10 people ⇒ nothing about feelings at all", () => {
    const v = buildWellbeing([{ week_start: "2026-12-14", emotion: "sad", n: 40, week_contributors: 9 }], 9);
    expect(v.available).toBe(false);
    expect(v.reason).toBe("fewer_than_10");
    expect(v.weeks).toEqual([]);
    expect(v.themes).toEqual([]);
    expect(v.score).toBeNull();
  });

  it("a week with fewer than 5 people is hidden, and leaves no trace in the score or themes", () => {
    const v = buildWellbeing([
      { week_start: "2026-12-07", emotion: "calm", n: 10, week_contributors: 6 },
      { week_start: "2026-12-14", emotion: "hopeless", n: 3, week_contributors: 1 }, // one person's week
    ], 12);
    expect(v.weeks).toEqual([
      { week: "2026-12-07", score: 0.5, shown: true },
      { week: "2026-12-14", score: null, shown: false },
    ]);
    expect(v.score).toBe(0.5);
    expect(v.themes.map((t) => t.emotion)).toEqual(["calm"]);
  });

  it("exact score: count-weighted polarity, 2 decimals; labels folded (sad = sadness)", () => {
    const v = buildWellbeing([
      { week_start: "2026-12-07", emotion: "joy", n: 1, week_contributors: 5 },
      { week_start: "2026-12-07", emotion: "sadness", n: 1, week_contributors: 5 },
      { week_start: "2026-12-07", emotion: "sad", n: 2, week_contributors: 5 },
      { week_start: "2026-12-07", emotion: "", n: 50, week_contributors: 5 }, // empty label never counted
    ], 10);
    expect(v.available).toBe(true);
    expect(v.themes.find((t) => t.emotion === "sad")?.share).toBe(75);
    expect(v.weeks[0].score).not.toBeNull();
    expect(v.weeks[0].score!).toBeLessThan(0);
    expect(Number.isInteger(v.weeks[0].score! * 100)).toBe(true);
  });

  it("the result never carries a person — only weeks, scores and label shares", () => {
    const v = buildWellbeing([{ week_start: "2026-12-07", emotion: "calm", n: 7, week_contributors: 7 }], 30);
    expect(JSON.stringify(v)).not.toMatch(/user|email/i);
    expect(Object.keys(v.weeks[0]).sort()).toEqual(["score", "shown", "week"]); // no per-week head-count either
  });

  it("usage folds days into Monday weeks — no single day is shown", () => {
    const w = usageByWeek([
      { statDate: "2026-12-21", activeUsers: 3, totalEvents: 10 }, // Monday
      { statDate: "2026-12-27", activeUsers: 1, totalEvents: 2 },  // Sunday, same week
      { statDate: "2026-12-28", activeUsers: 0, totalEvents: 0 },  // next Monday
    ]);
    expect(w).toEqual([
      { week: "2026-12-21", interactions: 12, activeDays: 2 },
      { week: "2026-12-28", interactions: 0, activeDays: 0 },
    ]);
  });
});

describe("#311 wiring", () => {
  const ROUTE = () => strip(read("src/app/api/org/dashboard/analytics/route.ts"));
  it("every kind of organisation — the old school/NGO-only gate is gone", () => {
    expect(ROUTE()).not.toMatch(/\["edu",\s*"ngo"\]/);
  });
  it("counts inside the database; no member list and no raw usage_events read in the route", () => {
    expect(ROUTE()).toContain("org_wellbeing_weekly");
    expect(ROUTE()).toContain("org_wellbeing_eligible");
    expect(ROUTE()).not.toMatch(/from\("usage_events"\)/);
    expect(ROUTE()).not.toMatch(/\.in\("user_id"/);
  });
  it("teams use the 28-day rule", () => {
    expect(ROUTE()).toMatch(/TEAM_MIN_TENURE_DAYS/);
  });
  it("per-person trends stay schools/NGOs only", () => {
    expect(strip(read("src/app/api/org/dashboard/member-trends/route.ts"))).toMatch(/\["edu",\s*"ngo"\]/);
  });
  it("SQL: server-only, search_path pinned, never returns a user id", () => {
    const sql = read("docs/sql/org_v311_wellbeing_weekly.sql");
    expect(sql).toMatch(/revoke all on function public\.org_wellbeing_weekly[^;]*from public, anon, authenticated/);
    expect(sql).toMatch(/grant\s+execute on function public\.org_wellbeing_weekly[^;]*to service_role/);
    expect(sql).toMatch(/set search_path = public, extensions, pg_temp/);
    expect(sql).toMatch(/returns table \(week_start date, emotion text, n bigint, week_contributors bigint\)/);
  });
  it("the page explains the limits and never says 'EDU and NGO only'", () => {
    const page = read("src/app/org/dashboard/analytics/page.tsx");
    expect(page).not.toMatch(/EDU and NGO organisations only/);
    expect(page).toMatch(/10 or more people/);
    expect(page).toContain("/api/org/dashboard/member-trends");
  });
});
