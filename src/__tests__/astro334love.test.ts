// #334 (owner 26 Dec 2026, approved mock-up): "Love & romance" (প্রেম ভালোবাসা) as its own life area beside
// Relationships — love = 5th house (+11th, Venus as karaka, D9 in Vedic), Relationships narrowed to partner and
// friends (7th + 11th). Marriage yoga DROPPED by the owner ("বিবাহ যোগটা বন্ধ করে দাও"). Every line a clearly
// different colour in BOTH dark and light themes.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { buildChart } from "@/lib/astro/chart";
import { localToUtc } from "@/lib/astro/time";
import { kpChart } from "@/lib/astro/kp";
import { trendsFor, AREAS } from "@/lib/astro/trends";
import { loveStrings, LOVE_LANGS } from "@/lib/astro/loveStrings";
import { round4Strings } from "@/lib/astro/strings4";
import { reasonText, areaName } from "@/components/astro/TrendsCard";
import { SOCIAL_LANGUAGE_CODES } from "@/lib/social/languages";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const now = new Date("2026-12-26T12:00:00Z");
const known = buildChart(localToUtc("1985-08-15", "05:30", "Asia/Kolkata")!, 22.5726, 88.3639, true);

describe("love & romance area", () => {
  it("is a separate area next to relationships", () => {
    expect(AREAS).toContain("love");
    expect(AREAS).toContain("relationships");
    expect(AREAS).toHaveLength(7); // + health (26 Dec, safe version)
  });
  it("uses the 5th house for love and 7th + 11th for relationships", () => {
    const src = read("src/lib/astro/trends.ts");
    expect(src).toMatch(/relationships:\s*\[7,\s*11\]/);
    expect(src).toMatch(/love:\s*\[5,\s*11\]/);
    expect(src).toMatch(/love:\s*\{\s*yes:\s*\[5,\s*11\]/);
  });
  it("gets scores in every system", () => {
    const kp = kpChart(known, 22.5726, 88.3639);
    for (const sys of ["vedic", "kp", "western"] as const) {
      const t = trendsFor(known, sys, now, kp)!;
      for (const m of t.months) {
        expect(m.scores.love).toBeGreaterThanOrEqual(15);
        expect(m.scores.love).toBeLessThanOrEqual(95);
      }
    }
  });
  it("has a name and a Venus line in all 22 languages", () => {
    expect([...LOVE_LANGS].sort()).toEqual([...SOCIAL_LANGUAGE_CODES].sort());
    for (const l of SOCIAL_LANGUAGE_CODES) {
      const s = loveStrings(l);
      expect(s.love.length).toBeGreaterThan(1);
      expect(s.rKaraka("X", "Y")).toContain("X");
      const t = round4Strings(l);
      expect(areaName("love", t, l)).toBe(s.love);
      expect(areaName("career", t, l)).toBe(t.areas.career);
      expect(reasonText({ k: "karaka", planet: "Venus", level: "maha", v: 1 } as never, t, l).length).toBeGreaterThan(3);
    }
    expect(loveStrings("bn").love).toBe("প্রেম ভালোবাসা");
  });
  it("has no marriage-yoga code (owner dropped it)", () => {
    for (const f of ["src/lib/astro/trends.ts", "src/lib/astro/loveStrings.ts", "src/components/astro/TrendsCard.tsx"]) {
      // Comments may name the mock-up file; no code may.
      const code = read(f).split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
      expect(code).not.toMatch(/marriage|vivah|বিবাহ/i);
    }
  });
  it("gives each line its own colour in both themes", () => {
    const src = read("src/components/astro/TrendsCard.tsx");
    const light = [...src.matchAll(/(?<!dark:)\[--tr-(\w+):(#[0-9a-f]{6})\]/g)].map((m) => m[2]);
    const dark = [...src.matchAll(/dark:\[--tr-(\w+):(#[0-9a-f]{6})\]/g)].map((m) => m[2]);
    expect(new Set(light).size).toBe(7);
    expect(new Set(dark).size).toBe(7);
    for (const a of AREAS) expect(src).toContain(`var(--tr-${a})`);
  });
});
