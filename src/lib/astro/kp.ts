// #334 round 4 (owner 26 Dec 2026): KP — Krishnamurti Paddhati — as a third system next to Western and
// Vedic. Everything here is CALCULATED (no model):
//   • KP ayanamsa (Krishnamurti, 22°21′50″ at 1900 Jan 0.5, moving with precession like Lahiri ⇒ ≈ Lahiri − 5′48″)
//   • Placidus cusps, sidereal; houses run cusp to cusp (KP rule — not whole signs)
//   • star lord + sub lord of every cusp and planet (each nakshatra cut in Vimshottari proportions)
//   • significators of every house, four levels, strongest first:
//       1 planets in the star of the house's occupants · 2 the occupants
//       3 planets in the star of the house's owner      · 4 the owner
//   • what a cusp's SUB LORD promises: the houses its star lord occupies and owns, plus its own
//   • ruling planets for a moment: day lord, Moon's sign/star/sub lord, ascendant's sign/star/sub lord
import * as A from "astronomy-engine";
import { DASHA_ORDER, DASHA_YEARS, SIGNS, norm, lahiri, placidus, ascendantMc, tropicalLon, meanNode, type Chart, type PlanetName } from "@/lib/astro/chart";
import { SIGN_LORD } from "@/lib/astro/breakdown";

type Lord = (typeof DASHA_ORDER)[number];
const NAK = 360 / 27;
/** Lahiri − KP at the 1900 epoch, from our Lahiri formula (22.460511°) and Krishnamurti's 22.363889°. */
const KP_OFFSET = 0.096622;

export function kpAyanamsa(t: A.AstroTime): number {
  return lahiri(t) - KP_OFFSET;
}

export interface KpLords { star: Lord; sub: Lord }
/** Star lord + sub lord of a sidereal longitude. */
export function kpLords(sid: number): KpLords {
  const x = norm(sid);
  const n = Math.floor(x / NAK);
  const star = DASHA_ORDER[n % 9];
  let off = x - n * NAK;
  const i = DASHA_ORDER.indexOf(star);
  for (let k = 0; k < 9; k++) {
    const L = DASHA_ORDER[(i + k) % 9];
    const len = (NAK * DASHA_YEARS[L]) / 120;
    if (off < len) return { star, sub: L };
    off -= len;
  }
  return { star, sub: star };
}

export interface KpCusp { house: number; lon: number; sign: string; deg: number; lord: string; star: Lord; sub: Lord }
export interface KpPlanet { name: PlanetName; lon: number; sign: string; deg: number; house: number; retro: boolean; star: Lord; sub: Lord }
export interface KpChart {
  ayanamsa: number;
  cusps: KpCusp[];
  planets: KpPlanet[];
  /** house 1–12 → significators, strongest first, no repeats */
  significators: Record<number, string[]>;
  /** planet → the houses it signifies (any level) — used for dasha lords */
  signifies: Record<string, number[]>;
}

const KP_BODIES: PlanetName[] = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Rahu", "Ketu"];

/** House 1–12 of a sidereal longitude, cusp to cusp. */
export function kpHouse(lon: number, cuspLons: number[]): number {
  for (let i = 0; i < 12; i++) {
    const a = cuspLons[i], b = cuspLons[(i + 1) % 12];
    const span = norm(b - a), d = norm(lon - a);
    if (d < span) return i + 1;
  }
  return 1;
}

/** KP chart for a birth moment. null when the birth time is not known (KP needs the exact cusps). */
export function kpChart(chart: Chart, lat: number, lonEast: number): KpChart | null {
  if (!chart.timeKnown) return null;
  const t = A.MakeTime(new Date(chart.utc));
  const ay = kpAyanamsa(t);
  const trop = placidus(t, lat, lonEast);
  if (!trop) return null; // polar latitudes — Placidus has no answer
  const cuspLons = trop.map((c) => norm(c - ay));
  const cusps: KpCusp[] = cuspLons.map((lon, i) => {
    const s = Math.floor(lon / 30);
    return { house: i + 1, lon, sign: SIGNS[s], deg: lon % 30, lord: SIGN_LORD[s], ...kpLords(lon) };
  });
  // Rahu/Ketu: the Vedic (Lahiri) node moved onto the KP zodiac.
  const lahiriNow = chart.vedic.ayanamsa;
  const planets: KpPlanet[] = KP_BODIES.map((name) => {
    const w = chart.western.planets.find((p) => p.name === name);
    const v = chart.vedic.planets.find((p) => p.name === name)!;
    const lon = name === "Rahu" || name === "Ketu" ? norm(v.lon + lahiriNow - ay) : norm(w!.lon - ay);
    const s = Math.floor(lon / 30);
    return { name, lon, sign: SIGNS[s], deg: lon % 30, house: kpHouse(lon, cuspLons), retro: v.retro, ...kpLords(lon) };
  });

  const occupants = (h: number) => planets.filter((p) => p.house === h).map((p) => p.name as string);
  const inStarOf = (lords: string[]) => planets.filter((p) => lords.includes(p.star)).map((p) => p.name as string);
  const significators: Record<number, string[]> = {};
  for (let h = 1; h <= 12; h++) {
    const occ = occupants(h);
    const owner = cusps[h - 1].lord;
    const list = [...inStarOf(occ), ...occ, ...inStarOf([owner]), owner];
    significators[h] = [...new Set(list)];
  }
  const signifies: Record<string, number[]> = {};
  for (const p of KP_BODIES) signifies[p] = Object.entries(significators).filter(([, l]) => l.includes(p)).map(([h]) => Number(h));
  return { ayanamsa: ay, cusps, planets, significators, signifies };
}

/** What a cusp's sub lord promises: houses its star lord occupies + owns, then its own. */
export function subLordPromise(kp: KpChart, house: number): { sub: string; star: string; houses: number[] } {
  const sub = kp.cusps[house - 1].sub;
  const subP = kp.planets.find((p) => p.name === sub);
  const star = subP?.star ?? sub;
  const housesOf = (planet: string) => {
    const p = kp.planets.find((x) => x.name === planet);
    const owned = kp.cusps.filter((c) => c.lord === planet).map((c) => c.house);
    return [...(p ? [p.house] : []), ...owned];
  };
  return { sub, star, houses: [...new Set([...housesOf(star), ...housesOf(sub)])].sort((a, b) => a - b) };
}

export interface KpNow { name: PlanetName; lon: number; sign: string; deg: number; house: number; star: Lord; sub: Lord }

/** Where the 9 KP bodies are at a moment, on the KP zodiac, and which BIRTH house (cusp to cusp) each is passing. */
export function kpNow(kp: KpChart, when: Date): KpNow[] {
  const t = A.MakeTime(when);
  const ay = kpAyanamsa(t);
  const cl = kp.cusps.map((c) => c.lon);
  const B: Partial<Record<PlanetName, A.Body>> = { Sun: A.Body.Sun, Moon: A.Body.Moon, Mercury: A.Body.Mercury, Venus: A.Body.Venus, Mars: A.Body.Mars, Jupiter: A.Body.Jupiter, Saturn: A.Body.Saturn };
  const node = meanNode(t);
  return KP_BODIES.map((name) => {
    const lon = name === "Rahu" ? norm(node - ay) : name === "Ketu" ? norm(node + 180 - ay) : norm(tropicalLon(B[name]!, t) - ay);
    return { name, lon, sign: SIGNS[Math.floor(lon / 30)], deg: lon % 30, house: kpHouse(lon, cl), ...kpLords(lon) };
  });
}

const DAY_LORD = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"]; // Sunday = 0

/** Ruling planets at a moment, for a place (KP's "what the sky says as you ask"). */
export function rulingPlanets(when: Date, lat: number, lonEast: number, tz: string): {
  day: string; moonSign: string; moonStar: string; moonSub: string; ascSign: string; ascStar: string; ascSub: string;
} {
  const t = A.MakeTime(when);
  const ay = kpAyanamsa(t);
  const moon = norm(tropicalLon(A.Body.Moon, t) - ay);
  const asc = norm(ascendantMc(t, lat, lonEast).asc - ay);
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short" }).format(when);
  const day = DAY_LORD[["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekday)] ?? "Sun";
  const m = kpLords(moon), a = kpLords(asc);
  return {
    day, moonSign: SIGN_LORD[Math.floor(moon / 30)], moonStar: m.star, moonSub: m.sub,
    ascSign: SIGN_LORD[Math.floor(asc / 30)], ascStar: a.star, ascSub: a.sub,
  };
}

/** KP facts for the reading/answer writer (English facts; the writer answers in the person's language). */
export function kpFacts(kp: KpChart): string {
  const fmt = (lon: number) => `${SIGNS[Math.floor(lon / 30)]} ${Math.floor(lon % 30)}°${String(Math.floor((lon % 1) * 60)).padStart(2, "0")}′`;
  const lines: string[] = [];
  lines.push(`KP (Krishnamurti Paddhati): Placidus cusps, KP ayanamsa ${kp.ayanamsa.toFixed(2)}°, houses run cusp to cusp.`);
  lines.push(`CUSPS: ${kp.cusps.map((c) => `${c.house} ${fmt(c.lon)} star ${c.star} sub ${c.sub}`).join("; ")}.`);
  lines.push(`PLANETS: ${kp.planets.map((p) => `${p.name} ${fmt(p.lon)} house ${p.house} star ${p.star} sub ${p.sub}`).join("; ")}.`);
  lines.push(`SIGNIFICATORS (strongest first): ${Object.entries(kp.significators).map(([h, l]) => `house ${h}: ${l.join(", ")}`).join("; ")}.`);
  const promise = [2, 5, 7, 10, 11, 4, 9].map((h) => { const s = subLordPromise(kp, h); return `cusp ${h} sub lord ${s.sub} (star ${s.star}) → houses ${s.houses.join(",")}`; });
  lines.push(`CUSP SUB LORDS (KP's main test — a cusp gives its matters when its sub lord signifies them): ${promise.join("; ")}.`);
  return lines.join("\n");
}
