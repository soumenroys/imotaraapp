// #334 point 4 (owner 26 Dec 2026: "make the prediction more accurate"): the reading gets the facts a
// careful astrologer would actually use — all CALCULATED, none guessed:
//   Vedic   — house lords and where they sit, navamsa (D9) signs, what the running dasha lords rule,
//             transits through houses counted from lagna AND from the Moon (gochar), sign changes and
//             the Moon's nakshatra across the period.
//   Western — house rulers and where they sit, transits through Placidus houses, exact transit-to-birth
//             aspects inside the period (with the day they are closest).
// The period is the real span: today = now; this week = the next 7 days; this month = the next 30 days.
import * as A from "astronomy-engine";
import { SIGNS, RASHIS, NAKSHATRAS, norm, lahiri, houseOf, tropicalPositions, dashaAt, type Chart, type PlanetPos } from "@/lib/astro/chart";
import { SIGN_LORD } from "@/lib/astro/breakdown";

export type Period = "today" | "week" | "month";
export type System = "western" | "vedic";

/** Short area-of-life label per house (fixed; the writer turns it into warm words). */
export const HOUSE_AREA = [
  "self, body, how you come across", "earnings, family, speech", "courage, effort, siblings, short trips",
  "home, mother, inner peace", "children, creativity, learning", "daily work, routines, service",
  "partner, marriage, business partners", "big changes, shared money", "luck, teachers, faith, long journeys",
  "career, reputation", "gains, friends, wishes", "rest, spending, letting go, abroad",
] as const;

const DAY = 86_400_000;
const MOVERS = ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Rahu"];
const ASPECTS: { kind: string; angle: number }[] = [
  { kind: "conjunct", angle: 0 }, { kind: "sextile", angle: 60 }, { kind: "square", angle: 90 },
  { kind: "trine", angle: 120 }, { kind: "opposite", angle: 180 },
];

export function periodDays(period: Period): number {
  return period === "today" ? 0 : period === "week" ? 7 : 30;
}

const sIdx = (lon: number) => Math.floor(norm(lon) / 30);
const dayLabel = (d: Date) => d.toISOString().slice(0, 10);
/** Navamsa (D9) sign of a sidereal longitude: each 3°20' counted on from Aries. */
export const navamsaSign = (sidLon: number) => Math.floor(norm(sidLon) / (30 / 9)) % 12;

function samples(now: Date, period: Period): Date[] {
  const days = periodDays(period);
  if (days === 0) return [now];
  return Array.from({ length: days + 1 }, (_, i) => new Date(now.getTime() + i * DAY));
}

/** Where each mover is at the start, and on which day it changes sign inside the period. */
function movement(now: Date, period: Period, toLon: (p: PlanetPos, d: Date) => number, names: readonly string[]) {
  const days = samples(now, period);
  const series = days.map((d) => ({ d, pos: tropicalPositions(d) }));
  return MOVERS.map((name) => {
    const lons = series.map(({ d, pos }) => toLon(pos.find((p) => p.name === name)!, d));
    const moves: { day: string; sign: number }[] = [];
    for (let i = 1; i < lons.length; i++) {
      if (sIdx(lons[i]) !== sIdx(lons[i - 1])) moves.push({ day: dayLabel(series[i].d), sign: sIdx(lons[i]) });
    }
    const changes = moves.map((m) => `${m.day} into ${names[m.sign]}`);
    const retro = series[0].pos.find((p) => p.name === name)!.retro;
    return { name, start: lons[0], moves, changes, retro };
  });
}

export function deepFacts(chart: Chart, system: System, now: Date, period: Period): string {
  const span = periodDays(period);
  const spanLine = span === 0 ? `PERIOD: today (${dayLabel(now)})` : `PERIOD: ${dayLabel(now)} to ${dayLabel(new Date(now.getTime() + span * DAY))}`;
  return system === "vedic" ? vedic(chart, now, period, spanLine) : western(chart, now, period, spanLine);
}

function vedic(chart: Chart, now: Date, period: Period, spanLine: string): string {
  const v = chart.vedic;
  const lagnaSign = v.lagna === null ? null : sIdx(v.lagna);
  const first = lagnaSign ?? v.rashi;
  const fromWord = lagnaSign === null ? "the Moon sign (birth time unknown)" : "lagna";
  const houseOfSign = (s: number, from = first) => ((s - from + 12) % 12) + 1;
  const lines: string[] = [spanLine];

  // House lords and where they sit (bhava-pati placement).
  const lordLines = Array.from({ length: 12 }, (_, i) => {
    const s = (first + i) % 12;
    const lord = SIGN_LORD[s];
    const lp = v.planets.find((p) => p.name === lord)!;
    return `${i + 1} ${RASHIS[s]} (${HOUSE_AREA[i]}): lord ${lord} sits in house ${houseOfSign(lp.sign)}`;
  });
  lines.push(`HOUSES from ${fromWord} (whole signs) and where each lord sits: ${lordLines.join("; ")}.`);

  // Birth planets: house, rulership, navamsa.
  const ruled = (name: string) => Array.from({ length: 12 }, (_, i) => i + 1).filter((h) => SIGN_LORD[(first + h - 1) % 12] === name);
  lines.push(`BIRTH PLANETS: ${v.planets.map((p) => {
    const r = ruled(p.name);
    return `${p.name} ${RASHIS[p.sign]} ${Math.floor(p.deg)}° house ${houseOfSign(p.sign)}${r.length ? ` rules ${r.join("+")}` : ""}${p.retro && p.name !== "Rahu" && p.name !== "Ketu" ? " retrograde" : ""}, navamsa ${RASHIS[navamsaSign(p.lon)]}`;
  }).join("; ")}.${v.lagna !== null ? ` Navamsa lagna: ${RASHIS[navamsaSign(v.lagna)]}.` : ""}`);

  // Running dasha: what the lords rule and where they sit.
  const d = dashaAt(v.dasha, now);
  if (d) {
    const desc = (lord: string) => {
      const p = v.planets.find((x) => x.name === lord)!;
      const r = ruled(lord);
      return `${lord} (sits in house ${houseOfSign(p.sign)}${r.length ? `, rules ${r.join("+")}` : ""})`;
    };
    lines.push(`RUNNING PERIOD: ${desc(d.maha.lord)} mahadasha, ${desc(d.antar.lord)} antardasha until ${d.antar.end.slice(0, 10)}.`);
  }

  // Transits (gochar), sidereal: house from lagna and from the Moon, sign changes in the period.
  const mv = movement(now, period, (p, dt) => norm(p.lon - lahiri(A.MakeTime(dt))), RASHIS);
  const tr = mv
    .filter((m) => period === "today" || m.name !== "Moon")
    .map((m) => {
      const s = sIdx(m.start);
      const fromMoon = lagnaSign === null ? "" : `, house ${houseOfSign(s, v.rashi)} from Moon`;
      return `${m.name} in ${RASHIS[s]} (house ${houseOfSign(s)}${fromMoon})${m.retro && m.name !== "Rahu" ? " retrograde" : ""}${m.changes.length ? `, moves ${m.changes.join(", ")}` : ""}`;
    });
  lines.push(`TRANSITS (sidereal): ${tr.join("; ")}.`);

  // The Moon across the period: nakshatra today; the houses it passes through for a week.
  const ay = lahiri(A.MakeTime(now));
  const moonNow = norm(tropicalPositions(now).find((p) => p.name === "Moon")!.lon - ay);
  if (period === "today") {
    lines.push(`MOON TODAY: ${RASHIS[sIdx(moonNow)]}, house ${houseOfSign(sIdx(moonNow))} from ${lagnaSign === null ? "the Moon sign" : "lagna"}, nakshatra ${NAKSHATRAS[Math.floor(moonNow / (360 / 27))]} (birth nakshatra ${NAKSHATRAS[v.nakshatra]}).`);
  } else if (period === "week") {
    const moon = mv.find((m) => m.name === "Moon")!;
    lines.push(`MOON THIS WEEK: starts in ${RASHIS[sIdx(moon.start)]} (house ${houseOfSign(sIdx(moon.start))})${moon.moves.length ? `, then ${moon.moves.map((m) => `${m.day} into ${RASHIS[m.sign]} (house ${houseOfSign(m.sign)})`).join(", ")}` : ""}.`);
  }
  return lines.join("\n");
}

function western(chart: Chart, now: Date, period: Period, spanLine: string): string {
  const w = chart.western;
  const cusps = w.cusps;
  const lines: string[] = [spanLine];

  if (cusps) {
    lines.push(`HOUSES (Placidus) and where each ruler sits: ${cusps.map((c, i) => {
      const lord = SIGN_LORD[sIdx(c)];
      const lp = w.planets.find((p) => p.name === lord)!;
      return `${i + 1} ${SIGNS[sIdx(c)]} (${HOUSE_AREA[i]}): ruler ${lord} in house ${lp.house}`;
    }).join("; ")}.`);
  } else {
    lines.push("HOUSES: birth time unknown — do not mention houses or the rising sign.");
  }
  lines.push(`BIRTH PLANETS: ${w.planets.map((p) => `${p.name} ${SIGNS[p.sign]} ${Math.floor(p.deg)}°${p.house ? ` house ${p.house}` : ""}${p.retro && p.name !== "Rahu" && p.name !== "Ketu" ? " retrograde" : ""}`).join("; ")}.`);

  const mv = movement(now, period, (p) => p.lon, SIGNS);
  lines.push(`TRANSITS: ${mv
    .filter((m) => m.name !== "Rahu" && (period === "today" || m.name !== "Moon"))
    .map((m) => `${m.name} in ${SIGNS[sIdx(m.start)]}${cusps ? ` (house ${houseOf(m.start, cusps)})` : ""}${m.retro ? " retrograde" : ""}${m.changes.length ? `, moves ${m.changes.join(", ")}` : ""}`)
    .join("; ")}.`);

  lines.push(`EXACT TRANSIT ASPECTS TO THE BIRTH CHART: ${transitAspects(chart, now, period).join("; ") || "none close in this period"}.`);
  return lines.join("\n");
}

/** Transiting planet → birth point aspects that come within orb in the period, with the closest day. */
export function transitAspects(chart: Chart, now: Date, period: Period): string[] {
  const w = chart.western;
  const targets: { name: string; lon: number }[] = w.planets
    .filter((p) => ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"].includes(p.name))
    .map((p) => ({ name: `birth ${p.name}`, lon: p.lon }));
  if (w.ascendant !== null) targets.push({ name: "the Ascendant", lon: w.ascendant });
  if (w.mc !== null) targets.push({ name: "the Midheaven", lon: w.mc });
  const movers = period === "today" ? ["Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"] : ["Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"];
  const orbMax = (name: string) => (name === "Moon" ? 4 : period === "today" ? 2 : 1);
  const best = new Map<string, { orb: number; day: Date; slow: number }>();
  for (const d of samples(now, period)) {
    const pos = tropicalPositions(d);
    for (const name of movers) {
      const p = pos.find((x) => x.name === name)!;
      for (const t of targets) {
        const sep = Math.abs(norm(p.lon - t.lon + 180) - 180);
        for (const a of ASPECTS) {
          const orb = Math.abs(sep - a.angle);
          if (orb > orbMax(name)) continue;
          const key = `${name} ${a.kind} ${t.name}`;
          const prev = best.get(key);
          if (!prev || orb < prev.orb) best.set(key, { orb, day: d, slow: movers.indexOf(name) });
        }
      }
    }
  }
  return [...best.entries()]
    .sort((x, y) => y[1].slow - x[1].slow || x[1].orb - y[1].orb)
    .slice(0, 8)
    .map(([k, v]) => `${k} (orb ${v.orb.toFixed(1)}°${period === "today" ? "" : `, closest ${dayLabel(v.day)}`})`);
}
