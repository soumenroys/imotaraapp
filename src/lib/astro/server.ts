// #334 Astrology — server helpers: the switch and the caller.
import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseAdmin, getSupabaseUserServerClient } from "@/lib/supabaseServer";
import { buildChart, dashaAt, type Chart } from "@/lib/astro/chart";
import { localToUtc } from "@/lib/astro/time";
import { isInternalAccount } from "@/lib/analytics/internalVisitor";
import { TIME_WINDOWS, isTimeWindow, risingRanges, type RisingRange, type TimeWindow } from "@/lib/astro/rectify";
import * as A from "astronomy-engine";
import { lahiri } from "@/lib/astro/chart";
import { factsFor, baseSystem, type System } from "@/lib/astro/reading";
import { deepFacts, type Period } from "@/lib/astro/deepFacts";
import { timelineFacts } from "@/lib/astro/ask";
import { kpChart, kpFacts, type KpChart } from "@/lib/astro/kp";
import { trendsFor, AREAS, type Trends } from "@/lib/astro/trends";

import { astrologyMode, astroAllowedFor } from "@/lib/astro/mode";
export { astrologyMode, astroAllowedFor, type AstroMode } from "@/lib/astro/mode";

/** Not off (fully on, or internal accounts only). Each caller still passes astroGate / the page check. */
export function astrologyOn(): boolean {
  return astrologyMode() !== "off";
}

/**
 * Bearer token first (app), then a website guest's token (x-imotara-guest-token, guests only —
 * same rule as /api/tts), then the cookie session (web). Guests are real (anonymous) accounts and
 * may use it; their data goes with them.
 */
export interface AstroCaller { id: string; isGuest: boolean; isInternal: boolean }
export async function astroCallerUser(req: NextRequest): Promise<AstroCaller | null> {
  const admin = getSupabaseAdmin();
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (bearer) {
    const { data } = await admin.auth.getUser(bearer);
    if (data?.user?.id) return { id: data.user.id, isGuest: Boolean(data.user.is_anonymous), isInternal: isInternalAccount(data.user) };
  }
  const supabase = await getSupabaseUserServerClient();
  const { data } = await supabase.auth.getUser();
  if (data?.user?.id) return { id: data.user.id, isGuest: Boolean(data.user.is_anonymous), isInternal: isInternalAccount(data.user) };
  const guest = (req.headers.get("x-imotara-guest-token") ?? "").trim();
  if (guest) {
    const { data: g } = await admin.auth.getUser(guest);
    if (g?.user?.id && g.user.is_anonymous) return { id: g.user.id, isGuest: true, isInternal: false };
  }
  return null;
}

/**
 * Every astro route starts here: off ⇒ 404; internal mode and not an internal account ⇒ 404
 * (looks exactly like off — the feature's existence is not revealed). Else the caller (may be null).
 */
export async function astroGate(req: NextRequest): Promise<{ ok: true; caller: AstroCaller | null } | { ok: false; res: NextResponse }> {
  const notFound = () => ({ ok: false as const, res: NextResponse.json({ error: "not found" }, { status: 404 }) });
  if (!astrologyOn()) return notFound();
  const caller = await astroCallerUser(req);
  if (!astroAllowedFor(Boolean(caller?.isInternal))) return notFound();
  return { ok: true, caller };
}

/** For the page (server component): the cookie user, then the same rule. */
export async function astroPageAllowed(): Promise<boolean> {
  const m = astrologyMode();
  if (m === "on") return true;
  if (m === "off") return false;
  const supabase = await getSupabaseUserServerClient();
  const { data } = await supabase.auth.getUser();
  return isInternalAccount(data?.user);
}


export interface AstroProfileRow {
  user_id: string; birth_date: string; birth_time: string | null; time_known: boolean;
  place_name: string; country: string | null; lat: number; lon: number; tz: string;
  /** Round 3 (26 Dec): own language for Your stars (null = same as Imotara). */
  lang?: string | null;
  /** exact · rough (a part of the day, middle used) · unknown · estimated (from life moments). null = old row. */
  time_mode?: "exact" | "rough" | "unknown" | "estimated" | null;
  time_window?: TimeWindow | null;
}

export type TimeMode = "exact" | "rough" | "unknown" | "estimated";
export function timeModeOf(p: AstroProfileRow): TimeMode {
  return p.time_mode ?? (p.time_known ? "exact" : "unknown");
}

/** Rough / estimated time ⇒ the possible rising signs in the window (shown on the page and told to the writer). */
export function timeInfo(p: AstroProfileRow): { mode: TimeMode; window: TimeWindow | null; ranges: { vedic: RisingRange[]; western: RisingRange[] } | null } {
  const mode = timeModeOf(p);
  const w = p.time_window && isTimeWindow(p.time_window) ? p.time_window : null;
  if (!w || (mode !== "rough" && mode !== "estimated")) return { mode, window: w, ranges: null };
  return { mode, window: w, ranges: { vedic: risingRanges(p.birth_date, w, p.lat, p.lon, p.tz, "vedic"), western: risingRanges(p.birth_date, w, p.lat, p.lon, p.tz, "western") } };
}

/** One line for the reading / answer writer when the birth time is not exact (never build on the exact lagna degree). */
export function timeNote(p: AstroProfileRow, system: "western" | "vedic"): string {
  const info = timeInfo(p);
  if (!info.ranges || !info.window) return "";
  const [a, b] = TIME_WINDOWS[info.window];
  const signs = info.ranges[system].map((r) => r.sign).join(", ");
  return info.mode === "estimated"
    ? `BIRTH TIME: estimated from life events (between ${a}:00 and ${b}:00), not recorded. Possible rising signs in that window: ${signs}. Lean on the running period, the slow planets and the Moon; do not build on the exact rising degree.`
    : `BIRTH TIME: only roughly known (between ${a}:00 and ${b}:00; the middle is used). Possible rising signs: ${signs}. Lean on the running period, the slow planets and the Moon; do not build on the exact rising degree, and say gently that the houses are a best guess if you mention them.`;
}

/** The chart for saved details; an unknown time is calculated at local noon with houses left out. */
export function chartFor(p: AstroProfileRow): Chart | null {
  const time = p.time_known && p.birth_time ? p.birth_time.slice(0, 5) : "12:00";
  const utc = localToUtc(p.birth_date, time, p.tz);
  return utc ? buildChart(utc, p.lat, p.lon, p.time_known) : null;
}

/** What the page shows: the chart + the dasha running now (so the browser needs no astronomy code). */
export function chartPayload(p: AstroProfileRow): { chart: Chart | null; dashaNow: { maha: string; antar: string; until: string } | null; timeInfo: ReturnType<typeof timeInfo> } {
  const chart = chartFor(p);
  const d = chart ? dashaAt(chart.vedic.dasha, new Date()) : null;
  return { chart, dashaNow: d ? { maha: d.maha.lord, antar: d.antar.lord, until: d.antar.end } : null, timeInfo: timeInfo(p) };
}


/** KP chart for saved details (null when the birth time is not known — KP needs exact cusps). */
export function kpFor(p: AstroProfileRow, chart: Chart): KpChart | null {
  return kpChart(chart, p.lat, p.lon);
}

const monthLabel = (ym: string) => new Date(`${ym}-15T00:00:00Z`).toLocaleString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

/** The calculated life trends as compact facts, so answers about "when" match the charts on the page. */
export function trendFacts(t: Trends): string {
  const ahead = t.months.slice(t.todayIndex);
  const rows = AREAS.map((a) => `${a}: ${ahead.map((m) => `${monthLabel(m.month)} ${m.scores[a]}`).join(", ")}`);
  const peaks = AREAS.map((a) => {
    const best = [...ahead].sort((x, y) => y.scores[a] - x.scores[a])[0];
    const why = best.reasons[a].slice(0, 2).map((r) => JSON.stringify(r)).join(" ");
    return `${a} strongest ${monthLabel(best.month)} because ${why}`;
  });
  const turns = t.turning.filter((x) => x.month >= ahead[0].month).map((x) => `${monthLabel(x.month)}: ${x.kind === "antar" ? `${x.planet}–${x.to} sub-period begins` : `${x.planet} into ${x.to}${x.house ? ` (house ${x.house})` : ""}`}`);
  return [
    `LIFE TRENDS (calculated for this system from the birth chart, divisional charts, dasha, transits and Ashtakavarga; 0–100 compared with this person's own range — tendencies only, the page shows these as charts):`,
    ...rows, ...peaks, turns.length ? `TURNING POINTS: ${turns.join("; ")}` : "",
  ].filter(Boolean).join("\n");
}

/** Every fact the writer gets for one system — Western, Vedic, or KP (Vedic base + KP's own facts). */
export function systemFacts(p: AstroProfileRow, chart: Chart, system: System, now: Date, period: Period, withTimeline: boolean): string {
  const base = baseSystem(system);
  const kp = system === "kp" ? kpFor(p, chart) : null;
  const trends = trendsFor(chart, system, now, kp);
  return [
    factsFor(chart, base, now, lahiri(A.MakeTime(now))),
    deepFacts(chart, base, now, period),
    kp ? kpFacts(kp) : "",
    withTimeline ? timelineFacts(chart, system, now) : "",
    withTimeline && trends ? trendFacts(trends) : "",
    timeNote(p, base),
  ].filter(Boolean).join("\n");
}
