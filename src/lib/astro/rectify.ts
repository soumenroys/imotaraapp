// #334 round 3 (owner 26 Dec 2026, approved mock-up): a rough birth time ("morning", "evening" …) and
// "Help me narrow the time" — the person picks 2–5 big moments of their life (marriage, Class 10 exam,
// first job …) with month + year, and the code finds the birth time inside the window that fits them best.
//
// How it scores (calculated, no model, no cost): for every candidate time (4-minute steps) the rising
// sign (lagna) decides which houses each planet rules. For each life moment we look at the Vimshottari
// period running on that date (its two lords: do they rule or sit in the houses that moment belongs to?)
// and where Jupiter and Saturn were on that date (in or aspecting those houses?). The time whose chart
// explains the most moments wins. It is an ESTIMATE — the page says so; a recorded time is always better.
import * as A from "astronomy-engine";
import { ascendantMc, lahiri, norm, tropicalLon, tropicalPositions, vimshottari, dashaAt, SIGNS } from "@/lib/astro/chart";
import { SIGN_LORD } from "@/lib/astro/breakdown";
import { localToUtc } from "@/lib/astro/time";

export const TIME_WINDOWS = {
  latenight: [0, 4], early: [4, 8], morning: [8, 12], afternoon: [12, 16], evening: [16, 20], night: [20, 24],
} as const;
export type TimeWindow = keyof typeof TIME_WINDOWS;
export const isTimeWindow = (w: unknown): w is TimeWindow => typeof w === "string" && w in TIME_WINDOWS;

const hhmm = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** The middle of a window ("morning" → "10:00"), used until the person narrows it. */
export function windowMid(w: TimeWindow): string {
  const [a, b] = TIME_WINDOWS[w];
  return hhmm(((a + b) / 2) * 60);
}

/** Birth-moment candidates every `step` minutes inside the window, local clock at the birthplace. */
function candidates(date: string, w: TimeWindow | "all", tz: string, step: number): { time: string; utc: Date }[] {
  const [a, b] = w === "all" ? [0, 24] : TIME_WINDOWS[w];
  const out: { time: string; utc: Date }[] = [];
  for (let m = a * 60; m < b * 60; m += step) {
    const time = hhmm(m);
    const utc = localToUtc(date, time, tz);
    if (utc) out.push({ time, utc });
  }
  return out;
}

function siderealAsc(utc: Date, lat: number, lon: number): number {
  const t = A.MakeTime(utc);
  return norm(ascendantMc(t, lat, lon).asc - lahiri(t));
}
function tropicalAsc(utc: Date, lat: number, lon: number): number {
  return ascendantMc(A.MakeTime(utc), lat, lon).asc;
}

export interface RisingRange { sign: string; from: string; to: string }

/** Which rising signs are possible inside the window, with their clock ranges (shown on the page). */
export function risingRanges(date: string, w: TimeWindow | "all", lat: number, lon: number, tz: string, system: "western" | "vedic"): RisingRange[] {
  const out: RisingRange[] = [];
  const list = candidates(date, w, tz, 4);
  for (const c of list) {
    const asc = system === "vedic" ? siderealAsc(c.utc, lat, lon) : tropicalAsc(c.utc, lat, lon);
    const sign = SIGNS[Math.floor(asc / 30)];
    const last = out[out.length - 1];
    if (last && last.sign === sign) last.to = c.time;
    else out.push({ sign, from: c.time, to: c.time });
  }
  for (let i = 0; i < out.length - 1; i++) out[i].to = out[i + 1].from;
  const [, b] = w === "all" ? [0, 24] : TIME_WINDOWS[w];
  if (out.length) out[out.length - 1].to = hhmm(b * 60 === 1440 ? 1439 : b * 60);
  return out;
}

// ── life moments → the houses (counted from the lagna) they belong to ──
export const LIFE_EVENTS = {
  marriage: [7, 2, 11],
  class10: [4, 5, 2],
  class12: [4, 5, 9],
  graduation: [9, 4, 5, 11],
  firstJob: [10, 6, 2, 11],
  promotion: [10, 11, 6],
  child: [5, 9, 11],
  moved: [4, 3, 12],
  abroad: [12, 9, 3],
  fatherLoss: [9, 10, 3],
  motherLoss: [4, 5, 10],
  illness: [6, 8, 12, 1],
  home: [4, 11, 2],
  other: [1, 10, 4, 7],
} as const;
export type LifeEvent = keyof typeof LIFE_EVENTS;
export const isLifeEvent = (e: unknown): e is LifeEvent => typeof e === "string" && e in LIFE_EVENTS;

export interface Moment { type: LifeEvent; year: number; month: number | null }

/** Jupiter (5, 7, 9) and Saturn (3, 7, 10) aspect houses counted from where they stand; both also the house they are in. */
const ASPECTS: Record<string, number[]> = { Jupiter: [1, 5, 7, 9], Saturn: [1, 3, 7, 10] };
const FIT_SCORE = 2.5;

interface Sky { date: Date; jup: number; sat: number }

/** Dates checked for one moment: the 15th of the month, or four points across the year if the month is not known. */
function momentDates(m: Moment): Date[] {
  if (m.month) return [new Date(Date.UTC(m.year, m.month - 1, 15))];
  return [2, 5, 8, 11].map((mo) => new Date(Date.UTC(m.year, mo - 1, 15)));
}

function skyAt(d: Date): Sky {
  const t = A.MakeTime(d);
  const ay = lahiri(t);
  return { date: d, jup: Math.floor(norm(tropicalLon(A.Body.Jupiter, t) - ay) / 30), sat: Math.floor(norm(tropicalLon(A.Body.Saturn, t) - ay) / 30) };
}

export interface FitResult { time: string; sign: string; fits: number; total: number; score: number }

/**
 * Best-fitting birth time in the window for the given moments (and, if the person chose one in step 1,
 * only times with that rising sign). Returns the best and the next best with a DIFFERENT rising sign.
 */
export function rectify(
  p: { date: string; lat: number; lon: number; tz: string },
  w: TimeWindow | "all",
  moments: Moment[],
  rising?: string | null,
): { best: FitResult | null; next: FitResult | null } {
  const step = w === "all" ? 6 : 4;
  const list = candidates(p.date, w, p.tz, step);
  if (!list.length || moments.length === 0) return { best: null, next: null };
  // The planets' signs hardly move in a few hours (the Moon is handled per candidate for the periods).
  const mid = list[Math.floor(list.length / 2)].utc;
  const ay = lahiri(A.MakeTime(mid));
  const natal = tropicalPositions(mid).filter((x) => !["Uranus", "Neptune", "Pluto"].includes(x.name))
    .map((x) => ({ name: x.name as string, sign: Math.floor(norm(x.lon - ay) / 30) }));
  const skies = moments.map((m) => momentDates(m).map(skyAt));

  const scored = list.map((c) => {
    const t = A.MakeTime(c.utc);
    const cay = lahiri(t);
    const lagnaSign = Math.floor(norm(ascendantMc(t, p.lat, p.lon).asc - cay) / 30);
    const moonSid = norm(tropicalLon(A.Body.Moon, t) - cay);
    const dasha = vimshottari(moonSid, c.utc);
    const house = (sign: number) => ((sign - lagnaSign + 12) % 12) + 1;
    const rules = (planet: string) => SIGN_LORD.flatMap((l, s) => (l === planet ? [house(s)] : []));
    const sits = (planet: string) => { const n = natal.find((x) => x.name === planet); return n ? house(n.sign) : null; };
    let fits = 0, total = 0;
    moments.forEach((m, i) => {
      const want = new Set<number>(LIFE_EVENTS[m.type]);
      let best = 0;
      for (const sky of skies[i]) {
        let s = 0;
        const d = dashaAt(dasha, sky.date);
        if (d) {
          for (const [lord, wgt] of [[d.antar.lord, 1], [d.maha.lord, 0.7]] as const) {
            if (rules(lord).some((h) => want.has(h))) s += 2 * wgt;
            const at = sits(lord);
            if (at && want.has(at)) s += 1.5 * wgt;
          }
        }
        for (const [name, sign] of [["Jupiter", sky.jup], ["Saturn", sky.sat]] as const) {
          const from = house(sign);
          if (ASPECTS[name].some((k) => want.has(((from + k - 2) % 12) + 1))) s += 1;
        }
        best = Math.max(best, s);
      }
      total += best;
      if (best >= FIT_SCORE) fits++;
    });
    return { time: c.time, sign: SIGNS[lagnaSign], fits, total: moments.length, score: +total.toFixed(2) };
  });

  const pool = rising ? scored.filter((s) => s.sign === rising) : scored;
  if (!pool.length) return { best: null, next: null };
  const better = (a: FitResult, b: FitResult) => a.fits - b.fits || a.score - b.score;
  // Best = the middle of the longest run of equally best candidates (a stable answer, not an edge).
  const top = pool.reduce((m, s) => (better(s, m) > 0 ? s : m), pool[0]);
  const run = pool.filter((s) => s.sign === top.sign && s.fits === top.fits && s.score === top.score);
  const best = run[Math.floor(run.length / 2)];
  const others = scored.filter((s) => s.sign !== best.sign);
  const next = others.length ? others.reduce((m, s) => (better(s, m) > 0 ? s : m), others[0]) : null;
  return { best, next };
}
