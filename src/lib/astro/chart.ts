// #334 Astrology (owner 26 Dec 2026): the CHART IS CALCULATED HERE, never by the language model.
//
// 🔴 Why: asked to "make a birth chart", a language model guesses planet positions from memory
// and is often off by degrees — enough to change the rising sign, the nakshatra and the dasha.
// So every number a reading talks about comes from this file (astronomy-engine, MIT), and the
// model only puts the given facts into warm words (reading.ts).
//
// Western: tropical zodiac, apparent positions of date, Placidus houses (equal houses above
// 66° latitude, where Placidus breaks down). Vedic: sidereal = tropical − Lahiri ayanamsa,
// whole-sign houses from the lagna, mean Rahu/Ketu, Vimshottari dasha from the Moon's nakshatra.
import * as A from "astronomy-engine";

export const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"] as const;
export const RASHIS = ["Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya", "Tula", "Vrischika", "Dhanu", "Makara", "Kumbha", "Meena"] as const;
export const NAKSHATRAS = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha",
  "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati",
] as const;

/** Vimshottari order from Ashwini, and each lord's years (120 in all). */
export const DASHA_ORDER = ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"] as const;
export const DASHA_YEARS: Record<(typeof DASHA_ORDER)[number], number> = {
  Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17,
};
const YEAR_MS = 365.25 * 86400000;

export type PlanetName =
  | "Sun" | "Moon" | "Mercury" | "Venus" | "Mars" | "Jupiter" | "Saturn" | "Uranus" | "Neptune" | "Pluto" | "Rahu" | "Ketu";

export interface PlanetPos {
  name: PlanetName;
  lon: number;        // 0–360, degrees
  sign: number;       // 0–11
  deg: number;        // degree within the sign, 0–30
  retro: boolean;
  house: number | null; // 1–12, null when the birth time is unknown
}

export interface Aspect { a: PlanetName; b: PlanetName; kind: "conjunction" | "sextile" | "square" | "trine" | "opposition"; orb: number }

export interface Chart {
  utc: string;
  timeKnown: boolean;
  western: {
    planets: PlanetPos[];
    ascendant: number | null;
    mc: number | null;
    cusps: number[] | null; // 12 house cusps (longitudes)
    houseSystem: "placidus" | "equal" | null;
    aspects: Aspect[];
  };
  vedic: {
    ayanamsa: number;
    planets: PlanetPos[];
    lagna: number | null;        // sidereal ascendant longitude
    rashi: number;               // Moon sign 0–11
    nakshatra: number;           // 0–26
    pada: number;                // 1–4
    dasha: DashaPeriod[];        // mahadashas from birth, 120 years
  };
}

export interface DashaPeriod { lord: (typeof DASHA_ORDER)[number]; start: string; end: string }

export const norm = (x: number) => ((x % 360) + 360) % 360;
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

const BODIES: { name: PlanetName; body: A.Body }[] = [
  { name: "Sun", body: A.Body.Sun }, { name: "Moon", body: A.Body.Moon }, { name: "Mercury", body: A.Body.Mercury },
  { name: "Venus", body: A.Body.Venus }, { name: "Mars", body: A.Body.Mars }, { name: "Jupiter", body: A.Body.Jupiter },
  { name: "Saturn", body: A.Body.Saturn }, { name: "Uranus", body: A.Body.Uranus }, { name: "Neptune", body: A.Body.Neptune },
  { name: "Pluto", body: A.Body.Pluto },
];

/** Apparent geocentric ecliptic longitude of date (true equinox), degrees. */
export function tropicalLon(body: A.Body, t: A.AstroTime): number {
  const rot = A.Rotation_EQJ_ECT(t);
  return norm(A.SphereFromVector(A.RotateVector(rot, A.GeoVector(body, t, true))).lon);
}

/** Mean lunar node (Rahu), tropical, Meeus 47.7. */
export function meanNode(t: A.AstroTime): number {
  const T = t.tt / 36525;
  return norm(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T + (T * T * T) / 467441 - (T * T * T * T) / 60616000);
}

/**
 * Lahiri (Chitrapaksha) ayanamsa: 23.857092° at J2000 (Swiss Ephemeris SE_SIDM_LAHIRI value),
 * moved with the general precession in longitude (IAU 2006, Capitaine et al.).
 */
export function lahiri(t: A.AstroTime): number {
  const T = t.tt / 36525;
  return 23.857092 + (5028.796195 * T + 1.1054348 * T * T) / 3600;
}

function trueObliquity(t: A.AstroTime): number {
  return A.e_tilt(t).tobl;
}

/** Right ascension of the meridian, degrees, for an east longitude. */
function ramc(t: A.AstroTime, lonEast: number): number {
  return norm(A.SiderealTime(t) * 15 + lonEast);
}

export function ascendantMc(t: A.AstroTime, lat: number, lonEast: number): { asc: number; mc: number } {
  const e = rad(trueObliquity(t));
  const r = rad(ramc(t, lonEast));
  const asc = norm(deg(Math.atan2(Math.cos(r), -(Math.sin(r) * Math.cos(e) + Math.tan(rad(lat)) * Math.sin(e)))));
  const mc = norm(deg(Math.atan2(Math.sin(r), Math.cos(r) * Math.cos(e))));
  return { asc, mc };
}

/** Ecliptic longitude of the point on the ecliptic with right ascension `ra` (degrees). */
const lonFromRa = (ra: number, e: number) => norm(deg(Math.atan2(Math.sin(rad(ra)), Math.cos(rad(ra)) * Math.cos(e))));

/** Placidus cusps 1–12; null where the semi-arc is undefined (polar latitudes). */
export function placidus(t: A.AstroTime, lat: number, lonEast: number): number[] | null {
  if (Math.abs(lat) > 66) return null;
  const e = rad(trueObliquity(t));
  const R = ramc(t, lonEast);
  const phi = rad(lat);
  const { asc, mc } = ascendantMc(t, lat, lonEast);
  const cusp = (startGuess: number, raOf: (dsa: number) => number): number | null => {
    let lam = startGuess;
    for (let i = 0; i < 30; i++) {
      const dec = Math.asin(Math.sin(e) * Math.sin(rad(lam)));
      const x = -Math.tan(phi) * Math.tan(dec);
      if (Math.abs(x) > 1) return null;
      const dsa = deg(Math.acos(x));
      const next = lonFromRa(norm(raOf(dsa)), e);
      if (Math.abs(norm(next - lam + 180) - 180) < 1e-7) return next;
      lam = next;
    }
    return lam;
  };
  const c11 = cusp(norm(mc + 30), (d) => R + d / 3);
  const c12 = cusp(norm(mc + 60), (d) => R + (2 * d) / 3);
  const c2 = cusp(norm(asc + 30), (d) => R + 180 - (2 * (180 - d)) / 3);
  const c3 = cusp(norm(asc + 60), (d) => R + 180 - (180 - d) / 3);
  if ([c11, c12, c2, c3].some((c) => c === null)) return null;
  const c = [asc, c2!, c3!, norm(mc + 180), norm(c11! + 180), norm(c12! + 180), norm(asc + 180), norm(c2! + 180), norm(c3! + 180), mc, c11!, c12!];
  return c;
}

/** House (1–12) a longitude falls in, given 12 cusps in order. */
export function houseOf(lon: number, cusps: number[]): number {
  for (let i = 0; i < 12; i++) {
    const a = cusps[i], b = cusps[(i + 1) % 12];
    const span = norm(b - a), off = norm(lon - a);
    if (off < span) return i + 1;
  }
  return 12;
}

const ASPECTS: { kind: Aspect["kind"]; angle: number; orb: number }[] = [
  { kind: "conjunction", angle: 0, orb: 7 }, { kind: "sextile", angle: 60, orb: 5 }, { kind: "square", angle: 90, orb: 6 },
  { kind: "trine", angle: 120, orb: 6 }, { kind: "opposition", angle: 180, orb: 7 },
];

export function aspectsOf(planets: PlanetPos[]): Aspect[] {
  const out: Aspect[] = [];
  const list = planets.filter((p) => p.name !== "Rahu" && p.name !== "Ketu");
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const d = Math.abs(norm(list[i].lon - list[j].lon + 180) - 180);
    for (const a of ASPECTS) {
      const lum = ["Sun", "Moon"].includes(list[i].name) || ["Sun", "Moon"].includes(list[j].name);
      const orb = a.orb + (lum ? 1 : 0);
      if (Math.abs(d - a.angle) <= orb) out.push({ a: list[i].name, b: list[j].name, kind: a.kind, orb: +Math.abs(d - a.angle).toFixed(2) });
    }
  }
  return out.sort((x, y) => x.orb - y.orb);
}

export function vimshottari(moonSidereal: number, birth: Date): DashaPeriod[] {
  const span = 360 / 27;
  const idx = Math.floor(moonSidereal / span);
  const frac = (moonSidereal - idx * span) / span;
  const first = idx % 9;
  const out: DashaPeriod[] = [];
  let start = birth.getTime() - frac * DASHA_YEARS[DASHA_ORDER[first]] * YEAR_MS;
  for (let k = 0; k < 10; k++) {
    const lord = DASHA_ORDER[(first + k) % 9];
    const end = start + DASHA_YEARS[lord] * YEAR_MS;
    out.push({ lord, start: new Date(start).toISOString(), end: new Date(end).toISOString() });
    start = end;
  }
  return out;
}

/** Mahadasha + antardasha running at `when`. */
export function dashaAt(periods: DashaPeriod[], when: Date): { maha: DashaPeriod; antar: DashaPeriod } | null {
  const w = when.getTime();
  const maha = periods.find((p) => Date.parse(p.start) <= w && w < Date.parse(p.end));
  if (!maha) return null;
  const total = DASHA_YEARS[maha.lord];
  const i0 = DASHA_ORDER.indexOf(maha.lord);
  let s = Date.parse(maha.start);
  for (let k = 0; k < 9; k++) {
    const lord = DASHA_ORDER[(i0 + k) % 9];
    const e = s + ((total * DASHA_YEARS[lord]) / 120) * YEAR_MS;
    if (w < e) return { maha, antar: { lord, start: new Date(s).toISOString(), end: new Date(e).toISOString() } };
    s = e;
  }
  return null;
}

const pos = (name: PlanetName, lon: number, retro: boolean): PlanetPos => ({
  name, lon: +lon.toFixed(4), sign: Math.floor(lon / 30), deg: +(lon % 30).toFixed(2), retro, house: null,
});

/** Tropical longitudes of every body at a moment (used for the chart and for today's transits). */
export function tropicalPositions(date: Date): PlanetPos[] {
  const t = A.MakeTime(date);
  const t2 = A.MakeTime(new Date(date.getTime() + 86400000));
  const out = BODIES.map(({ name, body }) => {
    const l1 = tropicalLon(body, t), l2 = tropicalLon(body, t2);
    const retro = name !== "Sun" && name !== "Moon" && norm(l2 - l1 + 180) - 180 < 0;
    return pos(name, l1, retro);
  });
  const rahu = meanNode(t);
  out.push(pos("Rahu", rahu, true), pos("Ketu", norm(rahu + 180), true));
  return out;
}

/**
 * The whole chart. `utc` is the birth moment in UTC; when the birth time is unknown, pass noon
 * local time and timeKnown=false: the rising sign, houses and lagna are then left out (they
 * change every two hours, so showing them would be a guess).
 */
export function buildChart(utc: Date, lat: number, lonEast: number, timeKnown: boolean): Chart {
  const t = A.MakeTime(utc);
  const trop = tropicalPositions(utc);
  const ay = lahiri(t);

  let ascendant: number | null = null, mc: number | null = null, cusps: number[] | null = null;
  let houseSystem: Chart["western"]["houseSystem"] = null;
  if (timeKnown) {
    const am = ascendantMc(t, lat, lonEast);
    ascendant = +am.asc.toFixed(4); mc = +am.mc.toFixed(4);
    cusps = placidus(t, lat, lonEast);
    houseSystem = "placidus";
    if (!cusps) { cusps = Array.from({ length: 12 }, (_, i) => norm(am.asc + 30 * i)); houseSystem = "equal"; }
    cusps = cusps.map((c) => +c.toFixed(4));
  }
  const westPlanets = trop.map((p) => ({ ...p, house: cusps ? houseOf(p.lon, cusps) : null }));

  const lagna = ascendant === null ? null : +norm(ascendant - ay).toFixed(4);
  const lagnaSign = lagna === null ? null : Math.floor(lagna / 30);
  const vedPlanets = trop
    .filter((p) => !["Uranus", "Neptune", "Pluto"].includes(p.name))
    .map((p) => {
      const l = norm(p.lon - ay);
      const q = pos(p.name, l, p.retro);
      q.house = lagnaSign === null ? null : ((q.sign - lagnaSign + 12) % 12) + 1;
      return q;
    });
  const moon = vedPlanets.find((p) => p.name === "Moon")!.lon;
  const span = 360 / 27;
  const nak = Math.floor(moon / span);

  return {
    utc: utc.toISOString(),
    timeKnown,
    western: { planets: westPlanets, ascendant, mc, cusps, houseSystem, aspects: aspectsOf(westPlanets) },
    vedic: {
      ayanamsa: +ay.toFixed(4),
      planets: vedPlanets,
      lagna,
      rashi: Math.floor(moon / 30),
      nakshatra: nak,
      pada: Math.floor((moon - nak * span) / (span / 4)) + 1,
      dasha: vimshottari(moon, utc),
    },
  };
}
