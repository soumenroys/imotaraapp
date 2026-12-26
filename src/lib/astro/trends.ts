// #334 round 4 — "Life trends" (owner 26 Dec 2026: show career, money, relationships, education and home
// as charts — "how it changes"; and "compare every sub-chart, ayanamsa, natal, transit and dasha — don't
// work from the main chart alone"). Approved mock-up: Reports/334_Astrology_Round4_Mockup_26Dec2026.
//
// Every number is CALCULATED here — no model, no cost. For each month (12 back, 12 ahead) and each area we
// add up signed contributions and keep the reasons, so the page can show WHY a line rises or falls:
//   Vedic  — birth chart (D1, whole signs from lagna; from the Moon when the time is unknown) · the area's
//            divisional chart (D10 career, D2 money, D9 relationships, D24 education, D4 home) · Vimshottari
//            maha → antar → pratyantar lords (houses they own and sit in, functional nature) · transits from
//            the lagna AND the Moon, each weighted by that planet's Ashtakavarga points in the sign it is in
//   KP     — the same dasha lords judged by what they SIGNIFY (four-level significators) and each area's
//            cusp sub-lord promise · transits on the KP (Placidus, cusp-to-cusp) houses
//   Western— transits by Placidus house (solar houses when the time is unknown) · transit aspects to the
//            rulers of each area's houses · secondary progressions (Sun, Moon, Venus)
// Scores are scaled within the person's own 25 months × 6 areas to 15–95 — "compared with your own range".
// Tendencies to reflect on, never predictions. No death or legal areas, by design. "health" (owner 26 Dec,
// safe version) = energy, rest and routine only: 1st + 6th house, Sun/Moon; the 8th house is NEVER used for it.
import * as A from "astronomy-engine";
import { DASHA_ORDER, DASHA_YEARS, SIGNS, RASHIS, norm, lahiri, houseOf, tropicalPositions, dashaAt, type Chart, type DashaPeriod, type Aspect } from "@/lib/astro/chart";
import { SIGN_LORD } from "@/lib/astro/breakdown";
import { kpAyanamsa, kpHouse, subLordPromise, type KpChart } from "@/lib/astro/kp";
import { vargaSign, ashtakavarga, AV_PLANETS, type Varga, type AvPlanet, type Ashtakavarga } from "@/lib/astro/vargas";

// 26 Dec (owner, approved mock-up Reports/334_Love_Marriage_Mockup_26Dec2026): + "love" (love & romance — 5th house
// and Venus); "relationships" is now partner, friends and people around you (7th + 11th), so the two differ.
export const AREAS = ["career", "money", "relationships", "love", "education", "home", "health"] as const;
export type Area = (typeof AREAS)[number];
export type TrendSystem = "western" | "vedic" | "kp";
type Lvl = "maha" | "antar" | "prat";

/** Why a score moved — the page writes these in the person's language. v = signed contribution. */
export type Reason =
  | { k: "dasha"; level: Lvl; lord: string; houses: number[]; v: number }
  | { k: "varga"; varga: Varga; lord: string; house: number | null; hora?: "Sun" | "Moon"; v: number }
  | { k: "transit"; planet: string; house: number; from: "lagna" | "moon" | "asc" | "sun"; points?: number; v: number }
  | { k: "aspect"; planet: string; kind: Aspect["kind"]; natal: string; rules: number; v: number }
  | { k: "prog"; planet: string; house: number; v: number }
  | { k: "kpDasha"; level: Lvl; lord: string; houses: number[]; v: number }
  | { k: "kpPromise"; cusp: number; sub: string; houses: number[]; v: number }
  | { k: "karaka"; planet: string; level: Lvl; v: number }
  | { k: "vital"; planet: string; level: Lvl; v: number };

export interface TrendMonth { month: string; scores: Record<Area, number>; reasons: Record<Area, Reason[]> }
export interface TurningPoint { month: string; kind: "antar" | "sign" | "house"; planet: string; to: string; house?: number }
export interface Trends {
  system: TrendSystem;
  months: TrendMonth[];
  todayIndex: number;
  turning: TurningPoint[];
  /** What these numbers were built from (the page lists them) */
  basis: string[];
  /** Houses counted from — lagna/asc, the Moon (Vedic, time unknown) or the Sun (Western, time unknown) */
  houseFrom: "lagna" | "moon" | "asc" | "sun";
}

/** Health line (safe version): drop anything that touches the 8th house (death, accidents) — never shown, never counted. */
function withoutEighth(rs: Reason[]): Reason[] {
  return rs.filter((r) => !(("house" in r && r.house === 8) || ("houses" in r && r.houses.includes(8)) || ("rules" in r && r.rules === 8)));
}
const VEDIC_HOUSES: Record<Area, number[]> = { career: [10, 6, 11], money: [2, 11], relationships: [7, 11], love: [5, 11], education: [4, 5, 9], home: [4, 2], health: [1, 6] };
const AREA_VARGA: Record<Area, Varga> = { career: "D10", money: "D2", relationships: "D9", love: "D9", education: "D24", home: "D4", health: "D1" };
const KP_HOUSES: Record<Area, { yes: number[]; no: number[]; cusp: number }> = {
  career: { yes: [2, 6, 10, 11], no: [5, 8, 12], cusp: 10 },
  money: { yes: [2, 6, 11], no: [5, 8, 12], cusp: 2 },
  relationships: { yes: [2, 7, 11], no: [1, 6, 10], cusp: 7 },
  love: { yes: [5, 11], no: [1, 6, 10], cusp: 5 },
  health: { yes: [1, 5, 11], no: [6, 12], cusp: 1 }, // the 8th house is never used for health
  education: { yes: [4, 9, 11], no: [3, 8, 12], cusp: 4 },
  home: { yes: [2, 4, 11], no: [3, 8, 12], cusp: 4 },
};
const WEST_HOUSES: Record<Area, number[]> = { career: [10, 6], money: [2, 8], relationships: [7, 11], love: [5], education: [9, 3], home: [4], health: [1, 6] };

const NATURAL_BENEFIC = new Set(["Jupiter", "Venus", "Mercury", "Moon"]);
const LEVEL_W: Record<Lvl, number> = { maha: 1, antar: 0.8, prat: 0.5 };
const YEAR_MS = 365.25 * 86400000;
const houseFrom = (sign: number, from: number) => ((sign - from + 12) % 12) + 1;
const r2 = (x: number) => Math.round(x * 100) / 100;

/** The pratyantar (3rd level) lord inside an antardasha. */
export function pratyantar(antar: DashaPeriod, when: Date): DashaPeriod {
  const a = Date.parse(antar.start), b = Date.parse(antar.end);
  const i0 = DASHA_ORDER.indexOf(antar.lord);
  let s = a;
  for (let k = 0; k < 9; k++) {
    const lord = DASHA_ORDER[(i0 + k) % 9];
    const e = s + ((b - a) * DASHA_YEARS[lord]) / 120;
    if (when.getTime() < e || k === 8) return { lord, start: new Date(s).toISOString(), end: new Date(e).toISOString() };
    s = e;
  }
  return antar;
}

export function monthsAround(now: Date, back = 12, ahead = 12): Date[] {
  return Array.from({ length: back + ahead + 1 }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back + i, 15, 6)));
}

function scale(months: { raw: Record<Area, number> }[]): Record<Area, number>[] {
  const all = months.flatMap((m) => AREAS.map((a) => m.raw[a]));
  const lo = Math.min(...all), hi = Math.max(...all);
  return months.map((m) => Object.fromEntries(AREAS.map((a) => [a, hi - lo < 1e-6 ? 55 : Math.round(15 + (80 * (m.raw[a] - lo)) / (hi - lo))])) as Record<Area, number>);
}

function topReasons(list: Reason[]): Reason[] {
  return list.filter((r) => Math.abs(r.v) >= 0.05).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 5).map((r) => ({ ...r, v: r2(r.v) }));
}

/** Sidereal (Lahiri, or KP) longitudes of the moving bodies at a moment. */
function skySidereal(d: Date, ayanamsa: (t: A.AstroTime) => number): Record<string, number> {
  const ay = ayanamsa(A.MakeTime(d));
  return Object.fromEntries(tropicalPositions(d).map((p) => [p.name, norm(p.lon - ay)]));
}

/** Transit rules shared by Vedic and KP: what a planet in house h (counted from somewhere) does to an area. */
function transitValue(planet: string, h: number, areaHouses: number[]): number {
  const inArea = areaHouses.includes(h);
  const aspects = (offs: number[]) => offs.some((o) => areaHouses.includes(((h + o - 2) % 12) + 1));
  switch (planet) {
    case "Jupiter": return (inArea ? 1 : 0) + (aspects([5, 7, 9]) ? 0.5 : 0);
    case "Saturn": return [3, 6, 11].includes(h) ? (inArea ? 0.6 : 0.15) : inArea ? -0.6 : aspects([3, 7, 10]) ? -0.25 : 0;
    case "Rahu": return [3, 6, 11].includes(h) ? (inArea ? 0.4 : 0.1) : inArea ? -0.25 : 0;
    case "Ketu": return inArea ? -0.2 : 0;
    case "Venus": return inArea ? 0.5 : 0;
    case "Mercury": return inArea ? 0.3 : 0;
    case "Sun": return inArea ? ([3, 6, 10, 11].includes(h) ? 0.35 : 0.15) : 0;
    case "Mars": return inArea ? ([3, 6, 11].includes(h) ? 0.35 : -0.15) : 0;
    default: return 0;
  }
}
const TRANSIT_BODIES = ["Jupiter", "Saturn", "Rahu", "Ketu", "Sun", "Mercury", "Venus", "Mars"];

function vedicAv(chart: Chart): Ashtakavarga {
  const v = chart.vedic;
  const sign = (n: string) => v.planets.find((p) => p.name === n)!.sign;
  const lagna = v.lagna !== null ? Math.floor(v.lagna / 30) : v.rashi; // Moon sign stands in when the time is unknown
  return ashtakavarga({ Sun: sign("Sun"), Moon: sign("Moon"), Mars: sign("Mars"), Mercury: sign("Mercury"), Jupiter: sign("Jupiter"), Venus: sign("Venus"), Saturn: sign("Saturn"), Lagna: lagna });
}

function dashaLevels(chart: Chart, d: Date): { level: Lvl; lord: string }[] | null {
  const da = dashaAt(chart.vedic.dasha, d);
  if (!da) return null;
  return [{ level: "maha", lord: da.maha.lord }, { level: "antar", lord: da.antar.lord }, { level: "prat", lord: pratyantar(da.antar, d).lord }];
}

// ───────────────────────────── Vedic ─────────────────────────────
function vedicTrends(chart: Chart, dates: Date[]): Omit<Trends, "todayIndex"> {
  const v = chart.vedic;
  const hasLagna = v.lagna !== null;
  const first = hasLagna ? Math.floor(v.lagna! / 30) : v.rashi;
  const owned = (pl: string) => [...Array(12).keys()].filter((s) => SIGN_LORD[s] === pl).map((s) => houseFrom(s, first));
  const natalSid = (pl: string) => v.planets.find((p) => p.name === pl)!.lon;
  const natalHouse = (pl: string) => houseFrom(Math.floor(natalSid(pl) / 30), first);
  const av = vedicAv(chart);
  const vargaLagna = (vg: Varga) => (hasLagna ? vargaSign(v.lagna!, vg) : null);

  const raw = dates.map((d) => {
    const levels = dashaLevels(chart, d) ?? [];
    const sky = skySidereal(d, lahiri);
    const out = { raw: {} as Record<Area, number>, reasons: {} as Record<Area, Reason[]> };
    for (const area of AREAS) {
      const hs = VEDIC_HOUSES[area];
      const rs: Reason[] = [];
      for (const { level, lord } of levels) {
        const w = LEVEL_W[level];
        const sig = [...new Set([...owned(lord), natalHouse(lord)])];
        const hit = sig.filter((h) => hs.includes(h)).length;
        if (hit) {
          const own = owned(lord);
          const nature = 1 + (own.some((h) => [1, 5, 9].includes(h)) ? 0.3 : 0) - (own.some((h) => [8, 12].includes(h)) ? 0.3 : 0);
          rs.push({ k: "dasha", level, lord, houses: sig.filter((h) => hs.includes(h)), v: w * hit * nature * (NATURAL_BENEFIC.has(lord) ? 1.15 : 0.85) });
        }
        // Venus is the natural significator (karaka) of love: its own periods lift the love line
        if (area === "love" && lord === "Venus") rs.push({ k: "karaka", planet: "Venus", level, v: w * 0.6 });
        // Sun (vitality) and Moon (mind, rest) look after the health line
        if (area === "health" && (lord === "Sun" || lord === "Moon")) rs.push({ k: "vital", planet: lord, level, v: w * 0.5 });
        // the area's divisional chart
        const vg = AREA_VARGA[area];
        const vs = vargaSign(natalSid(lord), vg);
        if (vg === "D2") {
          const sunHora = ["Sun", "Jupiter", "Mars"], moonHora = ["Moon", "Venus", "Saturn"];
          const hora = vs === 4 ? "Sun" : "Moon";
          const good = lord === "Mercury" || (hora === "Sun" ? sunHora.includes(lord) : moonHora.includes(lord));
          rs.push({ k: "varga", varga: "D2", lord, house: null, hora, v: w * (good ? 0.4 : -0.2) });
        } else {
          const vl = vargaLagna(vg);
          if (vl !== null) {
            const vh = houseFrom(vs, vl);
            const good = [1, 4, 5, 7, 9, 10, 11].includes(vh) || hs.includes(vh);
            const bad = [6, 8, 12].includes(vh) && !hs.includes(vh);
            if (good || bad) rs.push({ k: "varga", varga: vg, lord, house: vh, v: w * 0.6 * (good ? 1 : -1) });
          }
        }
      }
      for (const pl of TRANSIT_BODIES) {
        const s = Math.floor(sky[pl] / 30);
        const pts = (AV_PLANETS as readonly string[]).includes(pl) ? av.bav[pl as AvPlanet][s] : null;
        const weight = pts === null ? 1 : 0.5 + pts / 8;
        const froms: ["lagna" | "moon", number, number][] = hasLagna ? [["lagna", first, 1], ["moon", v.rashi, 0.7]] : [["moon", v.rashi, 1]];
        for (const [from, base, fw] of froms) {
          const h = houseFrom(s, base);
          const val = transitValue(pl, h, hs) * fw * weight;
          if (val) rs.push({ k: "transit", planet: pl, house: h, from, ...(pts !== null ? { points: pts } : {}), v: val });
        }
      }
      const use = area === "health" ? withoutEighth(rs) : rs;
      out.raw[area] = use.reduce((n, r) => n + r.v, 0);
      out.reasons[area] = topReasons(use);
    }
    return out;
  });
  const scores = scale(raw);
  const basis = ["D1", "dasha3", hasLagna ? "transitLagnaMoon" : "transitMoon", "ashtakavarga", "D2", ...(hasLagna ? ["D4", "D9", "D10", "D24"] : []), "lahiri"];
  return { system: "vedic", months: dates.map((d, i) => ({ month: d.toISOString().slice(0, 7), scores: scores[i], reasons: raw[i].reasons })), turning: turningVedic(chart, dates, lahiri, first, hasLagna ? "lagna" : "moon"), basis, houseFrom: hasLagna ? "lagna" : "moon" };
}

function turningVedic(chart: Chart, dates: Date[], ay: (t: A.AstroTime) => number, first: number, _from: string): TurningPoint[] {
  const out: TurningPoint[] = [];
  for (let i = 1; i < dates.length; i++) {
    const a = dashaAt(chart.vedic.dasha, dates[i - 1]), b = dashaAt(chart.vedic.dasha, dates[i]);
    if (a && b && a.antar.lord !== b.antar.lord) out.push({ month: dates[i].toISOString().slice(0, 7), kind: "antar", planet: b.maha.lord, to: b.antar.lord });
    const s0 = skySidereal(dates[i - 1], ay), s1 = skySidereal(dates[i], ay);
    for (const pl of ["Jupiter", "Saturn", "Rahu"]) {
      const x = Math.floor(s0[pl] / 30), y = Math.floor(s1[pl] / 30);
      if (x !== y) out.push({ month: dates[i].toISOString().slice(0, 7), kind: "sign", planet: pl, to: RASHIS[y], house: houseFrom(y, first) });
    }
  }
  return out;
}

// ───────────────────────────── KP ─────────────────────────────
function kpTrends(chart: Chart, kp: KpChart, dates: Date[]): Omit<Trends, "todayIndex"> {
  const cuspLons = kp.cusps.map((c) => c.lon);
  const av = vedicAv(chart);
  const moonHouse = kp.planets.find((p) => p.name === "Moon")!.house;
  const raw = dates.map((d) => {
    const levels = dashaLevels(chart, d) ?? [];
    const sky = skySidereal(d, kpAyanamsa);
    const out = { raw: {} as Record<Area, number>, reasons: {} as Record<Area, Reason[]> };
    for (const area of AREAS) {
      const { yes, no, cusp } = KP_HOUSES[area];
      const rs: Reason[] = [];
      const promise = subLordPromise(kp, cusp);
      const pYes = promise.houses.filter((h) => yes.includes(h)).length, pNo = promise.houses.filter((h) => no.includes(h)).length;
      if (pYes || pNo) rs.push({ k: "kpPromise", cusp, sub: promise.sub, houses: promise.houses.filter((h) => yes.includes(h) || no.includes(h)), v: 0.5 * (pYes - 0.6 * pNo) });
      for (const { level, lord } of levels) {
        const sig = kp.signifies[lord] ?? [];
        const y = sig.filter((h) => yes.includes(h)), n = sig.filter((h) => no.includes(h));
        if (y.length || n.length) rs.push({ k: "kpDasha", level, lord, houses: [...y, ...n], v: LEVEL_W[level] * (y.length - 0.6 * n.length) });
      }
      for (const pl of TRANSIT_BODIES) {
        const lon = sky[pl];
        const pts = (AV_PLANETS as readonly string[]).includes(pl) ? av.bav[pl as AvPlanet][Math.floor(lon / 30)] : null;
        const weight = pts === null ? 1 : 0.5 + pts / 8;
        const h = kpHouse(lon, cuspLons);
        const val = transitValue(pl, h, yes) * weight;
        if (val) rs.push({ k: "transit", planet: pl, house: h, from: "lagna", ...(pts !== null ? { points: pts } : {}), v: val });
        const hm = ((h - moonHouse + 12) % 12) + 1;
        const vm = transitValue(pl, hm, yes) * 0.7 * weight;
        if (vm) rs.push({ k: "transit", planet: pl, house: hm, from: "moon", ...(pts !== null ? { points: pts } : {}), v: vm });
      }
      const use = area === "health" ? withoutEighth(rs) : rs;
      out.raw[area] = use.reduce((n, r) => n + r.v, 0);
      out.reasons[area] = topReasons(use);
    }
    return out;
  });
  const scores = scale(raw);
  const turning: TurningPoint[] = [];
  for (let i = 1; i < dates.length; i++) {
    const a = dashaAt(chart.vedic.dasha, dates[i - 1]), b = dashaAt(chart.vedic.dasha, dates[i]);
    if (a && b && a.antar.lord !== b.antar.lord) turning.push({ month: dates[i].toISOString().slice(0, 7), kind: "antar", planet: b.maha.lord, to: b.antar.lord });
    const s0 = skySidereal(dates[i - 1], kpAyanamsa), s1 = skySidereal(dates[i], kpAyanamsa);
    for (const pl of ["Jupiter", "Saturn"]) {
      const x = kpHouse(s0[pl], cuspLons), y = kpHouse(s1[pl], cuspLons);
      if (x !== y) turning.push({ month: dates[i].toISOString().slice(0, 7), kind: "house", planet: pl, to: SIGNS[Math.floor(s1[pl] / 30)], house: y });
    }
  }
  return { system: "kp", months: dates.map((d, i) => ({ month: d.toISOString().slice(0, 7), scores: scores[i], reasons: raw[i].reasons })), turning, basis: ["kpCusps", "kpSignificators", "kpSubLord", "dasha3", "transitLagnaMoon", "ashtakavarga", "kpAyanamsa"], houseFrom: "lagna" };
}

// ───────────────────────────── Western ─────────────────────────────
function westernTrends(chart: Chart, dates: Date[]): Omit<Trends, "todayIndex"> {
  const w = chart.western;
  const sunSign = w.planets.find((p) => p.name === "Sun")!.sign;
  const hasHouses = !!w.cusps;
  const solar = Array.from({ length: 12 }, (_, i) => ((sunSign + i) % 12) * 30);
  const cusps = w.cusps ?? solar;
  const birth = Date.parse(chart.utc);
  const ruler = (h: number) => SIGN_LORD[Math.floor(norm(cusps[h - 1]) / 30)];
  const natal = (n: string) => w.planets.find((p) => p.name === n)!;
  const WT: Record<string, (inArea: boolean, h: number) => number> = {
    Jupiter: (x) => (x ? 1 : 0), Saturn: (x) => (x ? -0.45 : 0), Uranus: (x) => (x ? 0.25 : 0), Neptune: (x) => (x ? -0.2 : 0),
    Pluto: (x) => (x ? 0.15 : 0), Venus: (x) => (x ? 0.5 : 0), Mercury: (x) => (x ? 0.3 : 0), Sun: (x) => (x ? 0.3 : 0), Mars: (x) => (x ? 0.2 : 0),
  };
  const ANG: [Aspect["kind"], number][] = [["conjunction", 0], ["sextile", 60], ["square", 90], ["trine", 120], ["opposition", 180]];
  const raw = dates.map((d) => {
    const sky = Object.fromEntries(tropicalPositions(d).map((p) => [p.name, p.lon]));
    // secondary progressions: one day after birth = one year of life
    const ageYears = (d.getTime() - birth) / YEAR_MS;
    const prog = Object.fromEntries(tropicalPositions(new Date(birth + ageYears * 86400000)).map((p) => [p.name, p.lon]));
    const out = { raw: {} as Record<Area, number>, reasons: {} as Record<Area, Reason[]> };
    for (const area of AREAS) {
      const hs = WEST_HOUSES[area];
      const rs: Reason[] = [];
      for (const [pl, fn] of Object.entries(WT)) {
        const h = houseOf(sky[pl], cusps);
        const val = fn(hs.includes(h), h);
        if (val) rs.push({ k: "transit", planet: pl, house: h, from: hasHouses ? "asc" : "sun", v: val });
      }
      // slow transits aspecting the rulers of this area's houses and the natal planets IN those houses (orb 5°)
      const targets = new Map<string, number>();
      if (area === "love") targets.set("Venus", 5); // Venus = love, whatever house it is in
      if (area === "health") { targets.set("Sun", 1); targets.set("Moon", 1); } // vitality + rest
      for (const h of hs) {
        targets.set(ruler(h), h);
        if (hasHouses) for (const p of w.planets) if (p.house === h && !["Rahu", "Ketu"].includes(p.name)) targets.set(p.name, h);
      }
      for (const [r, h] of targets) {
        const np = natal(r);
        for (const tp of ["Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"]) {
          const dd = Math.abs(norm(sky[tp] - np.lon + 180) - 180);
          for (const [kind, ang] of ANG) {
            if (Math.abs(dd - ang) > 5) continue;
            const soft = kind === "trine" || kind === "sextile" || (kind === "conjunction" && tp === "Jupiter");
            const base = tp === "Jupiter" ? (soft || kind === "opposition" ? 0.6 : 0.3) : tp === "Saturn" ? (soft ? 0.3 : -0.5) : soft ? 0.2 : -0.25;
            const close = 1 - Math.abs(dd - ang) / 10; // exact = full, 5° off = half
            rs.push({ k: "aspect", planet: tp, kind, natal: r, rules: h, v: base * close });
          }
        }
      }
      for (const [pl, wt] of [["Moon", 0.6], ["Sun", 0.4], ["Venus", 0.3]] as const) {
        const h = houseOf(prog[pl], cusps);
        if (hs.includes(h)) rs.push({ k: "prog", planet: pl, house: h, v: wt });
      }
      const use = area === "health" ? withoutEighth(rs) : rs;
      out.raw[area] = use.reduce((n, r) => n + r.v, 0);
      out.reasons[area] = topReasons(use);
    }
    return out;
  });
  const scores = scale(raw);
  const turning: TurningPoint[] = [];
  for (let i = 1; i < dates.length; i++) {
    const s0 = Object.fromEntries(tropicalPositions(dates[i - 1]).map((p) => [p.name, p.lon]));
    const s1 = Object.fromEntries(tropicalPositions(dates[i]).map((p) => [p.name, p.lon]));
    for (const pl of ["Jupiter", "Saturn"]) {
      const x = houseOf(s0[pl], cusps), y = houseOf(s1[pl], cusps);
      if (x !== y) turning.push({ month: dates[i].toISOString().slice(0, 7), kind: "house", planet: pl, to: SIGNS[Math.floor(s1[pl] / 30)], house: y });
    }
  }
  return { system: "western", months: dates.map((d, i) => ({ month: d.toISOString().slice(0, 7), scores: scores[i], reasons: raw[i].reasons })), turning, basis: [hasHouses ? "placidus" : "solarHouses", "transitHouses", "transitAspects", "progressions", "tropical"], houseFrom: hasHouses ? "asc" : "sun" };
}

/** Life trends for one system. KP needs the birth time (returns null without it). */
export function trendsFor(chart: Chart, system: TrendSystem, now: Date, kp: KpChart | null): Trends | null {
  const dates = monthsAround(now);
  const base = system === "vedic" ? vedicTrends(chart, dates) : system === "kp" ? (kp ? kpTrends(chart, kp, dates) : null) : westernTrends(chart, dates);
  return base ? { ...base, todayIndex: 12 } : null;
}

