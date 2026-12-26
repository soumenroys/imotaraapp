// #311 (owner 22 + 26 Dec 2026): the privacy rules for an organisation's wellbeing view — whole
// organisation and each team, for EVERY kind of organisation (company, school, NGO, government…).
//
//   • shown only when 10+ people can be counted (org: active members · team: in the team 28+ days)
//   • WEEKLY only, never daily · a week is shown only when 5+ different people contributed that week
//   • exact score −1 (heavy) … +1 (light) (owner 26 Dec: exact score, not bands)
//   • never a person, never words: the database hands back weekly label COUNTS only
//     (docs/sql/org_v311_wellbeing_weekly.sql)
import { EMOTION_POLARITY, normaliseAnalyticsEmotion, type AnalyticsEmotion } from "@/lib/emotion/analyticsEmotion";

export const WELLBEING_MIN_MEMBERS = 10;
export const WELLBEING_MIN_WEEK_CONTRIBUTORS = 5;
export const TEAM_MIN_TENURE_DAYS = 28;

/** One row of org_wellbeing_weekly(): how many replies in that week carried that label. */
export type WeeklyRow = { week_start: string; emotion: string | null; n: number | string; week_contributors: number | string };

export type WellbeingWeek = { week: string; score: number | null; shown: boolean };
export type WellbeingTheme = { emotion: AnalyticsEmotion; share: number; polarity: number };
export type WellbeingView = {
  available: boolean;
  reason?: "fewer_than_10";
  minMembers: number;
  minWeekContributors: number;
  weeks: WellbeingWeek[];
  /** Average over the shown weeks only; null when no week could be shown. */
  score: number | null;
  themes: WellbeingTheme[];
};

const round2 = (x: number) => Math.round(x * 100) / 100;

export function buildWellbeing(rows: readonly WeeklyRow[] | null | undefined, eligibleMembers: number): WellbeingView {
  const base = { minMembers: WELLBEING_MIN_MEMBERS, minWeekContributors: WELLBEING_MIN_WEEK_CONTRIBUTORS };
  if (!(eligibleMembers >= WELLBEING_MIN_MEMBERS)) {
    return { ...base, available: false, reason: "fewer_than_10", weeks: [], score: null, themes: [] };
  }

  // week → contributors + canonical label counts
  const byWeek = new Map<string, { contributors: number; counts: Map<AnalyticsEmotion, number> }>();
  for (const r of rows ?? []) {
    const week = String(r.week_start ?? "").slice(0, 10);
    if (!week) continue;
    const w = byWeek.get(week) ?? { contributors: Number(r.week_contributors) || 0, counts: new Map() };
    w.contributors = Math.max(w.contributors, Number(r.week_contributors) || 0);
    const label = normaliseAnalyticsEmotion(r.emotion);
    const n = Number(r.n) || 0;
    if (label && n > 0) w.counts.set(label, (w.counts.get(label) ?? 0) + n);
    byWeek.set(week, w);
  }

  const weeks: WellbeingWeek[] = [];
  const shownTotals = new Map<AnalyticsEmotion, number>();
  for (const week of [...byWeek.keys()].sort()) {
    const w = byWeek.get(week)!;
    const shown = w.contributors >= WELLBEING_MIN_WEEK_CONTRIBUTORS;
    const total = [...w.counts.values()].reduce((s, v) => s + v, 0);
    if (!shown || total === 0) { weeks.push({ week, score: null, shown: false }); continue; }
    let sum = 0;
    for (const [label, n] of w.counts) { sum += EMOTION_POLARITY[label] * n; shownTotals.set(label, (shownTotals.get(label) ?? 0) + n); }
    weeks.push({ week, score: round2(sum / total), shown: true });
  }

  const all = [...shownTotals.values()].reduce((s, v) => s + v, 0);
  const score = all === 0 ? null
    : round2([...shownTotals].reduce((s, [label, n]) => s + EMOTION_POLARITY[label] * n, 0) / all);
  const themes = [...shownTotals]
    .sort(([, a], [, b]) => b - a)
    .map(([emotion, n]) => ({ emotion, share: Math.round((n / all) * 100), polarity: EMOTION_POLARITY[emotion] }))
    .filter((t) => t.share > 0)
    .slice(0, 8);

  return { ...base, available: true, weeks, score, themes };
}

/** Daily usage rows folded into weeks (Monday start) — the dashboard never shows a single day. */
export function usageByWeek(daily: readonly { statDate: string; activeUsers: number; totalEvents: number }[]): { week: string; interactions: number; activeDays: number }[] {
  const m = new Map<string, { interactions: number; activeDays: number }>();
  for (const d of daily) {
    const t = new Date(`${String(d.statDate).slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(t.getTime())) continue;
    const dow = (t.getUTCDay() + 6) % 7; // Monday = 0
    t.setUTCDate(t.getUTCDate() - dow);
    const week = t.toISOString().slice(0, 10);
    const w = m.get(week) ?? { interactions: 0, activeDays: 0 };
    w.interactions += Number(d.totalEvents) || 0;
    if ((Number(d.activeUsers) || 0) > 0) w.activeDays += 1;
    m.set(week, w);
  }
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([week, v]) => ({ week, ...v }));
}
