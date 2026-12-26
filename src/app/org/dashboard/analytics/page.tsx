"use client";
// src/app/org/dashboard/analytics/page.tsx
// #311 (owner 22 + 26 Dec 2026): every kind of organisation sees the same anonymous WEEKLY view — the whole
// organisation and each team, 10+ people, a week needs 5+ people, never one person, never words.
// Individual trends (with consent) stay schools/NGOs only — separate endpoint, below.

import { useEffect, useState } from "react";

interface Week { week: string; score: number | null; shown: boolean }
interface Theme { emotion: string; share: number; polarity: number }
interface Wellbeing {
  available: boolean; reason?: "fewer_than_10"; minMembers: number; minWeekContributors: number;
  weeks: Week[]; score: number | null; themes: Theme[];
}
interface Team extends Wellbeing { id: string; name: string }
interface AnalyticsData {
  orgName: string; days: number;
  summary: { totalEvents: number; activeDays: number };
  weekly: { week: string; interactions: number; activeDays: number }[];
  wellbeing: Wellbeing; teams: Team[]; teamTenureDays: number;
}

interface MemberTrend {
  userId: string; email: string; conversations: number;
  polarity: number | null;
  topEmotions: { emotion: string; count: number; polarity: number }[];
}
interface MemberTrendsData {
  available: boolean;
  reason?: "below_threshold" | "no_consent";
  minMembers: number;
  activeMembers: number;
  consentingMembers?: number;
  optedOut?: number;
  members: MemberTrend[];
  message?: string;
}

// One colour per canonical label in src/lib/emotion/analyticsEmotion.ts.
// ⚠️ afraid / grateful / hopeful / calm / neutral were missing — including all
// three POSITIVE states — so they rendered colourless in the chart. Positives
// only became reachable from text on 2026-10-05; this map had not caught up.
const EMOTION_COLORS: Record<string, string> = {
  // negative
  anxious: "bg-amber-400", sad: "bg-sky-400", stressed: "bg-rose-400",
  angry: "bg-red-500", lonely: "bg-violet-400", hopeless: "bg-zinc-400",
  confused: "bg-indigo-400", afraid: "bg-orange-400",
  // positive
  joy: "bg-emerald-400", grateful: "bg-teal-400", hopeful: "bg-lime-400",
  calm: "bg-cyan-400",
  // neither
  neutral: "bg-zinc-500",
};

function StatCard({ label, value, unit }: { label: string; value: number | string; unit?: string }) {
  return (
    <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-4 text-center">
      <p className="text-2xl font-bold text-indigo-300">{value}<span className="ml-1 text-sm font-normal text-zinc-500">{unit}</span></p>
      <p className="mt-0.5 text-xs text-zinc-400">{label}</p>
    </div>
  );
}

const fmtScore = (v: number | null) => (v === null ? "—" : (v > 0 ? "+" : "") + v.toFixed(2));
const fmtWeek = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const toneOf = (v: number) => (v > 0.15 ? "bg-emerald-400" : v < -0.15 ? "bg-rose-400" : "bg-amber-400");

/** One bar per week: height = score (−1…+1); a hidden week (fewer than 5 people) is a faint stub. */
function Spark({ weeks, tall = false }: { weeks: Week[]; tall?: boolean }) {
  return (
    <div className={`flex flex-1 items-end gap-0.5 ${tall ? "h-28" : "h-6"}`}>
      {weeks.map((w) => (
        <div
          key={w.week}
          className="flex-1"
          title={w.shown && w.score !== null ? `Week of ${fmtWeek(w.week)}: ${fmtScore(w.score)}` : `Week of ${fmtWeek(w.week)}: fewer than 5 people — not shown`}
        >
          {w.shown && w.score !== null ? (
            <div className={`w-full rounded-t ${toneOf(w.score)}`} style={{ height: `${Math.max(6, Math.round(((w.score + 1) / 2) * 100))}%`, minHeight: 2 }} />
          ) : (
            <div className="w-full rounded-t bg-white/10" style={{ height: 2 }} />
          )}
        </div>
      ))}
    </div>
  );
}

function WellbeingCard({ title, w }: { title: string; w: Wellbeing }) {
  return (
    <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium text-zinc-300">{title}</p>
        {w.available && <span className="text-xs text-zinc-400">score {fmtScore(w.score)} (−1 heavy … +1 light)</span>}
      </div>
      {!w.available ? (
        <p className="py-6 text-center text-sm text-zinc-500">
          Shown once {w.minMembers} or more people are active members — this protects them.
        </p>
      ) : w.weeks.length === 0 ? (
        <p className="py-6 text-center text-sm text-zinc-500">No activity in this period.</p>
      ) : (
        <>
          <Spark weeks={w.weeks} tall />
          <p className="mt-2 text-[11px] text-zinc-600">
            One bar per week. A faint bar = fewer than {w.minWeekContributors} people that week, so it is not shown.
          </p>
        </>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  const [data, setData]     = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState("");
  const [days, setDays]     = useState(90);
  // Per-member trends live behind a SEPARATE endpoint on purpose — see the
  // note at the top of api/org/dashboard/member-trends. Consent OFF removes
  // someone from this list, never from the aggregate above.
  const [members, setMembers] = useState<MemberTrendsData | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/org/dashboard/analytics?days=${days}`, { credentials: "same-origin" })
      .then((r) => {
        if (!r.ok)            throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));

    // Failure here must never blank the aggregate — it is an additional view,
    // not a prerequisite for the page.
    fetch(`/api/org/dashboard/member-trends?days=${days}`, { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setMembers)
      .catch(() => setMembers(null));
  }, [days]);


  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-zinc-100">Analytics</h1>
        <div className="flex gap-1 rounded-xl border border-white/8 bg-white/5 p-1">
          {[30, 90, 180].map((d) => (
            <button key={d} onClick={() => setDays(d)}
              className={`rounded-lg px-3 py-1 text-xs transition ${days === d ? "bg-white/10 font-medium text-zinc-100" : "text-zinc-500 hover:text-zinc-300"}`}>
              {d}d
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-zinc-600">
        Weekly totals only. A group is shown once it has 10 or more people, and a week only when 5 or more different
        people used Imotara that week. No one&apos;s own mood and no conversation is ever shown.
      </p>

      {loading && <div className="space-y-3">{[1,2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-white/5" />)}</div>}
      {error   && <p className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</p>}

      {data && !loading && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatCard label="Interactions" value={data.summary.totalEvents} />
            <StatCard label="Active days" value={data.summary.activeDays} unit={`/ ${data.days}`} />
            <StatCard label="Wellbeing score" value={fmtScore(data.wellbeing.score)} unit="−1…+1" />
          </div>

          <WellbeingCard title={`Wellbeing — ${data.orgName ?? "whole organisation"}`} w={data.wellbeing} />

          {data.wellbeing.available && data.wellbeing.themes.length > 0 && (
            <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-4">
              <p className="mb-3 text-sm font-medium text-zinc-300">Main feelings (whole organisation)</p>
              <div className="space-y-2">
                {data.wellbeing.themes.map((e) => (
                  <div key={e.emotion} className="flex items-center gap-3">
                    <span className="w-20 shrink-0 text-xs capitalize text-zinc-400">{e.emotion}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/8">
                      <div className={`h-full rounded-full ${EMOTION_COLORS[e.emotion] ?? "bg-zinc-400"}`} style={{ width: `${e.share}%` }} />
                    </div>
                    <span className="w-8 text-right text-[11px] text-zinc-500">{e.share}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-4">
            <p className="mb-1 text-sm font-medium text-zinc-300">Teams</p>
            <p className="mb-3 text-[11px] text-zinc-600">
              A team is shown once it has 10 or more people who have been in it for {data.teamTenureDays} days or more.
            </p>
            {data.teams.length === 0 ? (
              <p className="py-4 text-center text-sm text-zinc-500">No teams yet. Create teams on the Teams page to see each one here.</p>
            ) : (
              <div className="space-y-2">
                {data.teams.map((t) => (
                  <div key={t.id} className="flex items-center gap-3 rounded-xl border border-white/6 bg-white/3 px-3 py-2">
                    <span className="w-40 shrink-0 truncate text-xs text-zinc-300" title={t.name}>{t.name}</span>
                    {t.available ? (
                      <>
                        <Spark weeks={t.weeks} />
                        <span className="w-16 shrink-0 text-right text-xs text-zinc-200">{fmtScore(t.score)}</span>
                      </>
                    ) : (
                      <span className="flex-1 text-[11px] text-zinc-500">Not shown: fewer than 10 people — this protects them.</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {data.weekly.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-white/8 bg-white/4">
              <p className="border-b border-white/8 px-5 py-3 text-sm font-medium text-zinc-300">Use by week</p>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/8 text-zinc-500">
                    <th className="px-5 py-2 text-left font-medium">Week of</th>
                    <th className="px-5 py-2 text-right font-medium">Interactions</th>
                    <th className="px-5 py-2 text-right font-medium">Active days</th>
                  </tr>
                </thead>
                <tbody>
                  {data.weekly.slice().reverse().slice(0, 13).map((w) => (
                    <tr key={w.week} className="border-b border-white/5">
                      <td className="px-5 py-2 text-zinc-400">{fmtWeek(w.week)}</td>
                      <td className="px-5 py-2 text-right text-zinc-200">{w.interactions}</td>
                      <td className="px-5 py-2 text-right text-zinc-400">{w.activeDays} / 7</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* ── Individual trends — consent-gated, threshold-gated ─────────────
              🔑 A SEPARATE query from the aggregate above, deliberately. A
              member who switched consent off disappears from THIS list and
              stays in the aggregate. If the two were ever merged behind one
              filter, every opt-out would shrink the organisation's totals and
              be visible by arithmetic. */}
          {members && (
            <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-4">
              <p className="mb-1 text-sm font-medium text-zinc-300">Individual trends</p>

              {!members.available && members.reason === "below_threshold" ? (
                <p className="py-6 text-center text-sm text-zinc-500">
                  {members.message ??
                    `Individual trends appear once this organisation has ${members.minMembers} or more active members.`}
                </p>
              ) : members.members.length === 0 ? (
                <p className="py-6 text-center text-sm text-zinc-500">
                  {members.message ?? "No member has consented to individual reporting."}
                </p>
              ) : (
                <>
                  {/* Stated plainly, so this never reads as "everyone". */}
                  <p className="mb-3 text-[11px] text-zinc-500">
                    Showing <strong className="text-zinc-400">{members.consentingMembers}</strong> of{" "}
                    <strong className="text-zinc-400">{members.activeMembers}</strong> members who chose to share their
                    individual trends.
                    {!!members.optedOut && members.optedOut > 0 && (
                      <> The other {members.optedOut} are counted in the aggregate above, but not shown here.</>
                    )}
                    {" "}Conversation contents are never shown.
                  </p>

                  <div className="space-y-2">
                    {members.members.map((m) => {
                      // -1..+1 → 0..100 for the bar. null = nothing to average.
                      const pct = m.polarity === null ? null : Math.round(((m.polarity + 1) / 2) * 100);
                      const tone =
                        m.polarity === null ? "bg-zinc-600"
                        : m.polarity > 0.15 ? "bg-emerald-400"
                        : m.polarity < -0.15 ? "bg-rose-400"
                        : "bg-amber-400";
                      return (
                        <div key={m.userId} className="flex items-center gap-3 rounded-xl border border-white/6 bg-white/3 px-3 py-2">
                          <span className="w-44 shrink-0 truncate text-xs text-zinc-300" title={m.email}>{m.email}</span>
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/8">
                            {pct !== null && <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />}
                          </div>
                          <span className="w-24 shrink-0 text-right text-[11px] text-zinc-500">
                            {m.conversations === 0 ? "no activity" : `${m.conversations} chats`}
                          </span>
                          <span className="hidden w-28 shrink-0 truncate text-right text-[11px] capitalize text-zinc-500 sm:block">
                            {m.topEmotions[0]?.emotion ?? "—"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

        </>
      )}
    </div>
  );
}
