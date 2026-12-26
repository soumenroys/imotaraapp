// #334 (owner 26 Dec 2026, mock-up Reports/334_Health_Line_Mockup_26Dec2026, "Build the safe version"):
// "Body & health" (শরীর স্বাস্থ্য) life line — energy, rest and routine ONLY. 1st + 6th house, Sun/Moon; the 8th
// house (death, accidents) is never used or shown; no illness words; the note always says "see a doctor";
// illness questions on the stars page still get "talk to a professional".
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { buildChart } from "@/lib/astro/chart";
import { localToUtc } from "@/lib/astro/time";
import { kpChart } from "@/lib/astro/kp";
import { trendsFor, AREAS } from "@/lib/astro/trends";
import { healthStrings, HEALTH_LANGS } from "@/lib/astro/healthStrings";
import { round4Strings } from "@/lib/astro/strings4";
import { reasonText, areaName } from "@/components/astro/TrendsCard";
import { SOCIAL_LANGUAGE_CODES } from "@/lib/social/languages";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const now = new Date("2026-12-26T12:00:00Z");
const known = buildChart(localToUtc("1985-08-15", "05:30", "Asia/Kolkata")!, 22.5726, 88.3639, true);
const unknown = buildChart(localToUtc("1985-08-15", "12:00", "Asia/Kolkata")!, 22.5726, 88.3639, false);

const touches8 = (r: Record<string, unknown>) =>
  r.house === 8 || r.rules === 8 || (Array.isArray(r.houses) && (r.houses as number[]).includes(8));

describe("health line (safe version)", () => {
  it("is an area with scores 15–95 in every system", () => {
    expect(AREAS).toContain("health");
    const kp = kpChart(known, 22.5726, 88.3639);
    for (const sys of ["vedic", "kp", "western"] as const) {
      const t = trendsFor(known, sys, now, kp)!;
      for (const m of t.months) {
        expect(m.scores.health).toBeGreaterThanOrEqual(15);
        expect(m.scores.health).toBeLessThanOrEqual(95);
      }
    }
  });
  it("never uses or shows the 8th house", () => {
    const kp = kpChart(known, 22.5726, 88.3639);
    const all = [trendsFor(known, "vedic", now, null)!, trendsFor(known, "kp", now, kp)!, trendsFor(known, "western", now, null)!,
      trendsFor(unknown, "vedic", now, null)!, trendsFor(unknown, "western", now, null)!];
    for (const t of all) for (const m of t.months) for (const r of m.reasons.health) expect(touches8(r as never)).toBe(false);
    const src = read("src/lib/astro/trends.ts");
    expect(src).toMatch(/health:\s*\[1,\s*6\]/);
    expect(src).toMatch(/health:\s*\{\s*yes:\s*\[1,\s*5,\s*11\],\s*no:\s*\[6,\s*12\]/);
  });
  it("has its words in all 22 languages, with 'see a doctor' and no illness prediction words in the line", () => {
    expect([...HEALTH_LANGS].sort()).toEqual([...SOCIAL_LANGUAGE_CODES].sort());
    for (const l of SOCIAL_LANGUAGE_CODES) {
      const h = healthStrings(l);
      const t = round4Strings(l);
      expect(areaName("health", t, l)).toBe(h.health);
      expect(h.note.length).toBeGreaterThan(60);
      expect(h.note).not.toBe(t.trendsNote);
      expect(h.rVital("X", "Y")).toContain("X");
      expect(reasonText({ k: "vital", planet: "Sun", level: "maha", v: 1 } as never, t, l).length).toBeGreaterThan(3);
      expect(h.rVital("Sun", "M")).not.toMatch(/disease|illness|surgery|accident|অসুখ|রোগ|बीमारी/i);
    }
    expect(healthStrings("en").note).toMatch(/see a doctor/);
    expect(healthStrings("bn").note).toMatch(/ডাক্তার/);
    expect(healthStrings("bn").health).toBe("শরীর স্বাস্থ্য");
  });
  it("the stars page still refuses illness questions (talk to a professional)", () => {
    const ask = read("src/lib/astro/ask.ts");
    for (const w of ["illness", "disease", "surgery", "accident", "অসুখ", "रोग"]) expect(ask).toContain(`"${w}"`);
  });
});
