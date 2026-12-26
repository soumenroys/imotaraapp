// #334 "Show the full calculation" (owner-approved mock-up, 26 Dec 2026): the chart broken down house by
// house and planet by planet, plus where the planets are moving now — all CALCULATED, nothing written by
// a model, so it costs nothing and can never invent a fact.
import * as A from "astronomy-engine";
import { SIGNS, RASHIS, NAKSHATRAS, norm, lahiri, houseOf, tropicalPositions, dashaAt, type Chart } from "@/lib/astro/chart";

export type System = "western" | "vedic";

/** Traditional rulers (used by Vedic, and by Western for house lordship). Index = sign 0–11. */
export const SIGN_LORD = ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"] as const;

const MOVING = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"];

export interface BreakdownHouse { house: number; sign: string; lord: string; planets: string[] }
export interface BreakdownPlanet {
  name: string; sign: string; deg: number; retro: boolean; house: number | null;
  rules: number[]; nowSign: string | null; nowHouse: number | null;
}
export interface Breakdown {
  system: System;
  /** Houses counted from: the rising sign / lagna, or (time unknown, Vedic) the Moon sign; null = no houses. */
  housesFrom: "rising" | "lagna" | "moon" | null;
  basics: { label: string; value: string }[];
  houses: BreakdownHouse[];
  planets: BreakdownPlanet[];
  aspects: { a: string; kind: string; b: string; orb: number }[];
  moonNowNakshatra: string | null;
  dasha: { maha: string; antar: string; until: string } | null;
  asOf: string;
}

const signIdx = (lon: number) => Math.floor(norm(lon) / 30);
const round1 = (x: number) => Math.round(x * 10) / 10;

export function breakdownFor(chart: Chart, system: System, now: Date): Breakdown {
  const sky = tropicalPositions(now).filter((p) => MOVING.includes(p.name));
  if (system === "vedic") {
    const v = chart.vedic;
    const ay = lahiri(A.MakeTime(now));
    const first = v.lagna !== null ? signIdx(v.lagna) : v.rashi; // whole-sign houses
    const housesFrom = v.lagna !== null ? "lagna" : "moon";
    const houseOfSign = (s: number) => ((s - first + 12) % 12) + 1;
    const houses: BreakdownHouse[] = Array.from({ length: 12 }, (_, i) => {
      const s = (first + i) % 12;
      return { house: i + 1, sign: RASHIS[s], lord: SIGN_LORD[s], planets: v.planets.filter((p) => p.sign === s).map((p) => p.name) };
    });
    const planets: BreakdownPlanet[] = v.planets.map((p) => {
      const cur = sky.find((x) => x.name === p.name);
      const ns = cur ? signIdx(cur.lon - ay) : null;
      return {
        name: p.name, sign: RASHIS[p.sign], deg: round1(p.deg), retro: p.retro, house: houseOfSign(p.sign),
        rules: houses.filter((h) => h.lord === p.name).map((h) => h.house),
        nowSign: ns === null ? null : RASHIS[ns], nowHouse: ns === null ? null : houseOfSign(ns),
      };
    });
    const moonNow = sky.find((x) => x.name === "Moon");
    const d = dashaAt(v.dasha, now);
    return {
      system, housesFrom, houses, planets, aspects: [],
      basics: [
        { label: "lagna", value: v.lagna === null ? "—" : RASHIS[signIdx(v.lagna)] },
        { label: "rashi", value: RASHIS[v.rashi] },
        { label: "nakshatra", value: `${NAKSHATRAS[v.nakshatra]} · ${v.pada}` },
        { label: "ayanamsa", value: `Lahiri ${round1(v.ayanamsa)}°` },
      ],
      moonNowNakshatra: moonNow ? NAKSHATRAS[Math.floor(norm(moonNow.lon - ay) / (360 / 27))] : null,
      dasha: d ? { maha: d.maha.lord, antar: d.antar.lord, until: d.antar.end.slice(0, 7) } : null,
      asOf: now.toISOString(),
    };
  }

  const w = chart.western;
  const cusps = w.cusps;
  const houses: BreakdownHouse[] = cusps
    ? cusps.map((c, i) => {
        const s = signIdx(c);
        return { house: i + 1, sign: SIGNS[s], lord: SIGN_LORD[s], planets: w.planets.filter((p) => p.house === i + 1).map((p) => p.name) };
      })
    : [];
  const planets: BreakdownPlanet[] = w.planets.map((p) => {
    const cur = sky.find((x) => x.name === p.name);
    return {
      name: p.name, sign: SIGNS[p.sign], deg: round1(p.deg), retro: p.retro, house: p.house,
      rules: houses.filter((h) => h.lord === p.name).map((h) => h.house),
      nowSign: cur ? SIGNS[signIdx(cur.lon)] : null,
      nowHouse: cur && cusps ? houseOf(cur.lon, cusps) : null,
    };
  });
  const sun = w.planets.find((p) => p.name === "Sun")!;
  const moon = w.planets.find((p) => p.name === "Moon")!;
  return {
    system, housesFrom: cusps ? "rising" : null, houses, planets,
    aspects: w.aspects.slice(0, 8).map((a) => ({ a: a.a, kind: a.kind, b: a.b, orb: round1(a.orb) })),
    basics: [
      { label: "sun", value: `${SIGNS[sun.sign]} ${Math.floor(sun.deg)}°` },
      { label: "moon", value: `${SIGNS[moon.sign]} ${Math.floor(moon.deg)}°` },
      { label: "rising", value: w.ascendant === null ? "—" : `${SIGNS[signIdx(w.ascendant)]} ${Math.floor(norm(w.ascendant) % 30)}°` },
      { label: "houseSystem", value: w.houseSystem === "placidus" ? "Placidus" : w.houseSystem === "equal" ? "Equal" : "—" },
    ],
    moonNowNakshatra: null, dasha: null, asOf: now.toISOString(),
  };
}
