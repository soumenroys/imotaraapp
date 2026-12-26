// #334 round 4 (owner 26 Dec 2026: "compare every sub-chart, not just the main chart"): divisional charts
// (Parashara) and Ashtakavarga, CALCULATED. Used by the life-trend lines and shown in the calculation.
//   D2 hora (money) · D4 chaturthamsa (home, property) · D9 navamsa (relationships, overall strength)
//   D10 dashamsa (career) · D24 chaturvimshamsa (education)
// Odd signs = Aries, Gemini, … (index 0, 2, 4 …).
import { norm } from "@/lib/astro/chart";

export type Varga = "D1" | "D2" | "D4" | "D9" | "D10" | "D24";

/** Sign 0–11 of a sidereal longitude in a divisional chart. */
export function vargaSign(sid: number, v: Varga): number {
  const x = norm(sid);
  const s = Math.floor(x / 30), d = x % 30;
  const odd = s % 2 === 0;
  switch (v) {
    case "D1": return s;
    case "D2": return odd ? (d < 15 ? 4 : 3) : (d < 15 ? 3 : 4); // Leo = Sun's hora, Cancer = Moon's
    case "D4": return (s + 3 * Math.floor(d / 7.5)) % 12;
    case "D9": return Math.floor(x / (30 / 9)) % 12;
    case "D10": return (s + (odd ? 0 : 8) + Math.floor(d / 3)) % 12;
    case "D24": return ((odd ? 4 : 3) + Math.floor(d / 1.25)) % 12;
  }
}

/**
 * Ashtakavarga (Parashara). For each of the 7 planets: from which places (the 7 planets + lagna) it gets a
 * point, counted as houses from that contributor. Known totals: Sun 48 · Moon 49 · Mars 39 · Mercury 54 ·
 * Jupiter 56 · Venus 52 · Saturn 39 — together 337 (the test holds these).
 */
type Contributor = "Sun" | "Moon" | "Mars" | "Mercury" | "Jupiter" | "Venus" | "Saturn" | "Lagna";
export const AV_PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"] as const;
export type AvPlanet = (typeof AV_PLANETS)[number];
export const AV_TABLE: Record<AvPlanet, Record<Contributor, number[]>> = {
  Sun: { Sun: [1, 2, 4, 7, 8, 9, 10, 11], Moon: [3, 6, 10, 11], Mars: [1, 2, 4, 7, 8, 9, 10, 11], Mercury: [3, 5, 6, 9, 10, 11, 12], Jupiter: [5, 6, 9, 11], Venus: [6, 7, 12], Saturn: [1, 2, 4, 7, 8, 9, 10, 11], Lagna: [3, 4, 6, 10, 11, 12] },
  Moon: { Sun: [3, 6, 7, 8, 10, 11], Moon: [1, 3, 6, 7, 10, 11], Mars: [2, 3, 5, 6, 9, 10, 11], Mercury: [1, 3, 4, 5, 7, 8, 10, 11], Jupiter: [1, 4, 7, 8, 10, 11, 12], Venus: [3, 4, 5, 7, 9, 10, 11], Saturn: [3, 5, 6, 11], Lagna: [3, 6, 10, 11] },
  Mars: { Sun: [3, 5, 6, 10, 11], Moon: [3, 6, 11], Mars: [1, 2, 4, 7, 8, 10, 11], Mercury: [3, 5, 6, 11], Jupiter: [6, 10, 11, 12], Venus: [6, 8, 11, 12], Saturn: [1, 4, 7, 8, 9, 10, 11], Lagna: [1, 3, 6, 10, 11] },
  Mercury: { Sun: [5, 6, 9, 11, 12], Moon: [2, 4, 6, 8, 10, 11], Mars: [1, 2, 4, 7, 8, 9, 10, 11], Mercury: [1, 3, 5, 6, 9, 10, 11, 12], Jupiter: [6, 8, 11, 12], Venus: [1, 2, 3, 4, 5, 8, 9, 11], Saturn: [1, 2, 4, 7, 8, 9, 10, 11], Lagna: [1, 2, 4, 6, 8, 10, 11] },
  Jupiter: { Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11], Moon: [2, 5, 7, 9, 11], Mars: [1, 2, 4, 7, 8, 10, 11], Mercury: [1, 2, 4, 5, 6, 9, 10, 11], Jupiter: [1, 2, 3, 4, 7, 8, 10, 11], Venus: [2, 5, 6, 9, 10, 11], Saturn: [3, 5, 6, 12], Lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11] },
  Venus: { Sun: [8, 11, 12], Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12], Mars: [3, 5, 6, 9, 11, 12], Mercury: [3, 5, 6, 9, 11], Jupiter: [5, 8, 9, 10, 11], Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11], Saturn: [3, 4, 5, 8, 9, 10, 11], Lagna: [1, 2, 3, 4, 5, 8, 9, 11] },
  Saturn: { Sun: [1, 2, 4, 7, 8, 10, 11], Moon: [3, 6, 11], Mars: [3, 5, 6, 10, 11, 12], Mercury: [6, 8, 9, 10, 11, 12], Jupiter: [5, 6, 11, 12], Venus: [6, 11, 12], Saturn: [3, 5, 6, 11], Lagna: [1, 3, 4, 6, 10, 11] },
};

export interface Ashtakavarga {
  /** planet → points 0–8 in each sign 0–11 */
  bav: Record<AvPlanet, number[]>;
  /** total points in each sign 0–11 (sum 337) */
  sav: number[];
}

/** Birth signs (sidereal, 0–11) of the 7 planets + lagna → Ashtakavarga. */
export function ashtakavarga(signs: Record<Contributor, number>): Ashtakavarga {
  const bav = {} as Record<AvPlanet, number[]>;
  for (const p of AV_PLANETS) {
    const row = Array(12).fill(0);
    for (const [from, houses] of Object.entries(AV_TABLE[p]) as [Contributor, number[]][]) {
      for (const h of houses) row[(signs[from] + h - 1) % 12]++;
    }
    bav[p] = row;
  }
  const sav = Array.from({ length: 12 }, (_, s) => AV_PLANETS.reduce((n, p) => n + bav[p][s], 0));
  return { bav, sav };
}
