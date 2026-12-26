// #334 (owner 26 Dec 2026, approved mock-up "Vedic chart, new look"): marks on the planets of the
// Vedic chart — retrograde, exalted, debilitated, own sign, combust. Classical Parashari rules, calculated
// from the chart (no model, no cost). Signs are 0–11 (Aries = 0), sidereal.
import type { PlanetPos } from "./chart";

export type Mark = "retro" | "exalt" | "debil" | "own" | "comb";
export const MARKS: Mark[] = ["retro", "exalt", "debil", "own", "comb"];
export const MARK_SYMBOL: Record<Mark, string> = { retro: "↺", exalt: "▲", debil: "▼", own: "⌂", comb: "✹" };

/** Exaltation sign of each classical planet (debilitation is the opposite sign). Nodes: no mark (schools differ). */
const EXALT: Record<string, number> = { Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6 };
const OWN: Record<string, number[]> = { Sun: [4], Moon: [3], Mars: [0, 7], Mercury: [2, 5], Jupiter: [8, 11], Venus: [1, 6], Saturn: [9, 10] };
/** Combustion distances from the Sun, degrees (Surya Siddhanta; smaller when Mercury / Venus move backwards). */
const COMBUST: Record<string, number> = { Moon: 12, Mars: 17, Mercury: 14, Jupiter: 11, Venus: 10, Saturn: 15 };
const COMBUST_RETRO: Record<string, number> = { Mercury: 12, Venus: 8 };

const gap = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

/** The marks for one planet, in legend order. Rahu/Ketu always move backwards, so they get none. */
export function planetMarks(p: Pick<PlanetPos, "name" | "sign" | "lon" | "retro">, sunLon: number | null): Mark[] {
  if (p.name === "Rahu" || p.name === "Ketu") return [];
  const out: Mark[] = [];
  if (p.retro && p.name !== "Sun" && p.name !== "Moon") out.push("retro");
  const ex = EXALT[p.name];
  if (ex !== undefined && p.sign === ex) out.push("exalt");
  else if (ex !== undefined && p.sign === (ex + 6) % 12) out.push("debil");
  else if (OWN[p.name]?.includes(p.sign)) out.push("own");
  const orb = (p.retro && COMBUST_RETRO[p.name]) || COMBUST[p.name];
  if (orb !== undefined && sunLon !== null && gap(p.lon, sunLon) < orb) out.push("comb");
  return out;
}
