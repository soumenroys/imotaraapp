// #334 (owner 26 Dec 2026, approved mock-up "Vedic chart, new look"): planet symbols + local short names,
// no English letters mixed into a local-language chart, marks (retrograde, exalted, debilitated, own sign,
// combust) with a legend in the page language.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { planetMarks, MARKS } from "@/lib/astro/dignity";
import { chartLegend, CHART_LEGEND_LANGS } from "@/lib/astro/chartLegend";
import { vedicShort, VEDIC_SHORT_LANGS } from "@/components/astro/ChartViews";
import { ROUND4_LANGS } from "@/lib/astro/strings4";

const P = (name: string, sign: number, lon: number, retro = false) => ({ name: name as never, sign, lon, retro });

describe("planet marks (classical rules)", () => {
  it("exalted / debilitated / own sign", () => {
    expect(planetMarks(P("Sun", 0, 10), null)).toEqual(["exalt"]);
    expect(planetMarks(P("Sun", 6, 190), null)).toEqual(["debil"]);
    expect(planetMarks(P("Sun", 4, 130), null)).toEqual(["own"]);
    expect(planetMarks(P("Mars", 3, 100), null)).toEqual(["debil"]);
    expect(planetMarks(P("Saturn", 6, 200), null)).toEqual(["exalt"]);
    expect(planetMarks(P("Jupiter", 8, 250), null)).toEqual(["own"]);
    expect(planetMarks(P("Mercury", 5, 160), null)).toEqual(["exalt"]); // Virgo: exalted wins over own
    expect(planetMarks(P("Venus", 2, 70), null)).toEqual([]);
  });
  it("retrograde (never for Sun/Moon) and combust, closer limit when Mercury/Venus go backwards", () => {
    expect(planetMarks(P("Saturn", 6, 200, true), null)).toEqual(["retro", "exalt"]);
    expect(planetMarks(P("Mercury", 0, 20), 7)).toEqual(["comb"]);           // 13° < 14°
    expect(planetMarks(P("Mercury", 0, 20, true), 7)).toEqual(["retro"]);    // 13° ≥ 12° when retrograde
    expect(planetMarks(P("Venus", 11, 355), 3)).toEqual(["exalt", "comb"]);  // across 0°: 8° apart
    expect(planetMarks(P("Moon", 1, 40), 300)).toEqual(["exalt"]);
  });
  it("Rahu and Ketu get no marks (always backwards; schools differ on their signs)", () => {
    expect(planetMarks(P("Rahu", 1, 40, true), 40)).toEqual([]);
    expect(planetMarks(P("Ketu", 7, 220, true), 220)).toEqual([]);
  });
});

describe("legend and short names in every language", () => {
  it("every site language has every legend word", () => {
    for (const l of ROUND4_LANGS) {
      expect(CHART_LEGEND_LANGS, l).toContain(l);
      const g = chartLegend(l);
      for (const m of MARKS) expect(g.mark[m], `${l} ${m}`).toBeTruthy();
      expect(g.planets && g.marks && g.signNo, l).toBeTruthy();
    }
  });
  it("13 languages draw the chart in their own script, with no English letters", () => {
    expect(VEDIC_SHORT_LANGS.sort()).toEqual(["bn", "gu", "hi", "ja", "kn", "ml", "mr", "or", "pa", "ru", "ta", "te", "zh"]);
    for (const l of VEDIC_SHORT_LANGS) {
      const all = Object.values(vedicShort(l)).join("") + Object.values(chartLegend(l)).flatMap((x) => typeof x === "string" ? [x] : Object.values(x)).join("");
      expect(all, l).not.toMatch(/[A-Za-z]/);
    }
  });
  it("the chart has no Latin retrograde letter, local digits, and full colour class names (Tailwind)", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "src/components/astro/ChartViews.tsx"), "utf8");
    expect(src).not.toMatch(/ᴿ/);
    expect(src).toMatch(/num\(sign, lang\)/);
    expect(src).not.toMatch(/className=\{`(fill|text)-\$\{/);
    expect(src).toMatch(/data-testid="vedic-legend"/);
  });
});

describe("Today's sky (owner 26 Dec, approved mock-up)", () => {
  it("the 9 Vedic bodies, sidereal, Rahu and Ketu opposite", async () => {
    const { skyAt } = await import("@/lib/astro/sky");
    const ps = skyAt(new Date("2026-12-26T06:00:00Z"));
    expect(ps.map((p) => p.name).sort()).toEqual(["Jupiter", "Ketu", "Mars", "Mercury", "Moon", "Rahu", "Saturn", "Sun", "Venus"]);
    const sun = ps.find((p) => p.name === "Sun")!;
    expect(sun.sign).toBe(8); // Sun in sidereal Sagittarius on 26 Dec
    const r = ps.find((p) => p.name === "Rahu")!.lon, k = ps.find((p) => p.name === "Ketu")!.lon;
    expect(Math.abs(((k - r + 360) % 360) - 180)).toBeLessThan(0.01);
  });
  it("behind the same switch, reads nothing about the caller, drawn under the chart on Vedic + KP only", () => {
    const route = fs.readFileSync(path.join(process.cwd(), "src/app/api/astro/sky/route.ts"), "utf8");
    expect(route).toMatch(/const g = await astroGate\(req\);\s*if \(!g\.ok\) return g\.res;/);
    expect(route).not.toMatch(/supabase|g\.caller/);
    const sc = fs.readFileSync(path.join(process.cwd(), "src/app/stars/StarsClient.tsx"), "utf8");
    expect(sc).toMatch(/system !== "western" && \(\s*<TodaySky chart=\{chart\} lang=\{lang\} headers=\{authHeaders\}/);
    for (const l of ROUND4_LANGS) expect(chartLegend(l).skyTitle && chartLegend(l).skyNote, l).toBeTruthy();
  });
});
