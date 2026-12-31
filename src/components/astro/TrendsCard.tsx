"use client";
import { monthYear } from "@/lib/astro/fullDate";
// #334 round 4 "Life trends" (owner 26 Dec 2026, approved mock-up Reports/334_Astrology_Round4_Mockup_26Dec2026):
// career · money · relationships · education · home, 12 months back and 12 ahead — line chart with turning
// points, this month as bars, the next 12 months as a donut, strongest months ahead, and the reasons for any
// month. Every number comes from /api/astro/trends (calculated from the chart — no model, no cost). Plain SVG,
// no chart library, nothing sent anywhere else.
import { useEffect, useMemo, useState } from "react";
import type { Trends, Reason, Area, TurningPoint } from "@/lib/astro/trends";
import type { Round4Strings } from "@/lib/astro/strings4";
import { term, num } from "@/lib/astro/names";
import { loveStrings } from "@/lib/astro/loveStrings";
import { healthStrings } from "@/lib/astro/healthStrings";

// #334 (owner 26 Dec 2026): every line a clearly different colour, checked in BOTH themes. Light (deeper
// shades, ≥3.3:1 on white) is the base; dark (the site default) gets brighter shades, ≥4.7:1 on the dark card.
// Smallest colour gap between any two lines ≈39 ΔE (dark) · 44 (light); health = teal (owner 26 Dec). Literal class names (Tailwind rule).
const TREND_COLOURS =
  "[--tr-career:#7c3aed] [--tr-money:#16a34a] [--tr-relationships:#db2777] [--tr-love:#dc2626] [--tr-education:#0284c7] [--tr-home:#a16207] [--tr-health:#0d9488] " +
  "dark:[--tr-career:#a78bfa] dark:[--tr-money:#4ade80] dark:[--tr-relationships:#f472b6] dark:[--tr-love:#ef4444] dark:[--tr-education:#38bdf8] dark:[--tr-home:#facc15] dark:[--tr-health:#2dd4bf]";
const AREAS: { key: Area; color: string }[] = [
  { key: "career", color: "var(--tr-career)" }, { key: "money", color: "var(--tr-money)" },
  { key: "relationships", color: "var(--tr-relationships)" }, { key: "love", color: "var(--tr-love)" },
  { key: "education", color: "var(--tr-education)" }, { key: "home", color: "var(--tr-home)" },
  { key: "health", color: "var(--tr-health)" },
];
/** Area name in the person's language ("love" was added 26 Dec and lives in loveStrings). */
export function areaName(a: Area, t: Round4Strings, lang: string): string {
  return a === "love" ? loveStrings(lang).love : a === "health" ? healthStrings(lang).health : t.areas[a];
}

type HeadersFn = () => Promise<Record<string, string>>;

export function monthText(ym: string, lang: string): string {
  try { return new Intl.DateTimeFormat(lang, { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(`${ym}-15T00:00:00Z`)); }
  catch { return ym; }
}

export function reasonText(r: Reason, t: Round4Strings, lang: string): string {
  const H = (h: number) => t.houseN(num(h, lang));
  const Hs = (hs: number[]) => hs.map(H).join(", ");
  switch (r.k) {
    case "dasha": return t.rDasha(t.levels[r.level], term(r.lord, lang), Hs(r.houses));
    case "varga": return r.hora ? t.rHora(term(r.lord, lang), term(r.hora, lang)) : t.rVarga(term(r.lord, lang), r.house ? H(r.house) : "—", r.varga);
    case "transit": return `${t.rTransit(term(r.planet, lang), H(r.house), t.from[r.from])}${r.points !== undefined ? ` · ${t.rPoints(num(r.points, lang)).replace("8", num(8, lang))}` : ""}`;
    case "aspect": return t.rAspect(term(r.planet, lang), t.aspectKinds[r.kind], term(r.natal, lang), H(r.rules));
    case "prog": return t.rProg(term(r.planet, lang), H(r.house));
    case "kpDasha": return t.rKpDasha(t.levels[r.level], term(r.lord, lang), Hs(r.houses));
    case "kpPromise": return t.rKpPromise(num(r.cusp, lang), term(r.sub, lang), Hs(r.houses));
    case "karaka": return loveStrings(lang).rKaraka(term(r.planet, lang), t.levels[r.level]);
    case "vital": return healthStrings(lang).rVital(term(r.planet, lang), t.levels[r.level]);
  }
}

export function turningText(x: TurningPoint, t: Round4Strings, lang: string): string {
  if (x.kind === "antar") return t.tAntar(term(x.planet, lang), term(x.to, lang));
  if (x.kind === "sign") return t.tSign(term(x.planet, lang), term(x.to, lang), x.house ? t.houseN(num(x.house, lang)) : "");
  return t.tHouse(term(x.planet, lang), t.houseN(num(x.house ?? 0, lang)));
}

export default function TrendsCard({ system, lang, t, headers, onTalk, person = null }: {
  system: "western" | "vedic" | "kp"; lang: string; t: Round4Strings; headers: HeadersFn; onTalk: (question: string) => void;
  /** saved people (31 Dec 2026): null = "Me" */
  person?: string | null;
}) {
  const [data, setData] = useState<Trends | null>(null);
  const [rough, setRough] = useState(false);
  const [state, setState] = useState<"loading" | "ok" | "needsTime" | "failed">("loading");
  const [hidden, setHidden] = useState<Set<Area>>(new Set());
  const [sel, setSel] = useState<number | null>(null);
  const [showBasis, setShowBasis] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      setState("loading"); setSel(null);
      try {
        const res = await fetch(`/api/astro/trends?system=${system}${person ? `&person=${encodeURIComponent(person)}` : ""}`, { headers: await headers() });
        const j = await res.json().catch(() => ({}));
        if (!live) return;
        if (res.status === 409) { setState("needsTime"); setData(null); return; }
        if (!res.ok || !j.trends) { setState("failed"); return; }
        setData(j.trends); setRough(Boolean(j.roughTime)); setState("ok");
      } catch { if (live) setState("failed"); }
    })();
    return () => { live = false; };
  }, [system, headers]);

  const shown = AREAS.filter((a) => !hidden.has(a.key));
  const now = data ? data.months[data.todayIndex] : null;
  const ahead = useMemo(() => (data ? data.months.slice(data.todayIndex + 1) : []), [data]);
  const share = useMemo(() => {
    const tot = Object.fromEntries(AREAS.map((a) => [a.key, ahead.reduce((n, m) => n + m.scores[a.key], 0)])) as Record<Area, number>;
    const sum = Object.values(tot).reduce((a, b) => a + b, 0) || 1;
    return AREAS.map((a) => ({ ...a, f: tot[a.key] / sum }));
  }, [ahead]);

  if (state === "loading") return <div className="imotara-glass-soft rounded-2xl p-4 text-sm text-zinc-400" data-testid="stars-trends">{t.loadingTrends}</div>;
  if (state === "needsTime") return <div className="imotara-glass-soft rounded-2xl p-4 text-sm text-zinc-300" data-testid="stars-trends">ⓘ {t.kpNeedsTime}</div>;
  if (state === "failed" || !data || !now) return null;

  // ── line chart geometry ──
  const W = 760, H = 270, PL = 34, PR = 24, PT = 18, PB = 40;
  const n = data.months.length;
  const X = (i: number) => PL + (i * (W - PL - PR)) / (n - 1);
  const Y = (v: number) => PT + ((100 - v) * (H - PT - PB)) / 100;
  const ti = data.todayIndex;
  const marks = data.turning
    .map((x) => ({ x, i: data.months.findIndex((m) => m.month === x.month) }))
    .filter((m) => m.i > 0);

  // the month to talk about: the one tapped, else the strongest month ahead of the strongest area
  const best = (area: Area) => [...ahead].sort((a, b) => b.scores[area] - a.scores[area])[0];
  const topArea = [...share].sort((a, b) => b.f - a.f)[0].key;
  const talkIdx = sel ?? data.months.indexOf(best(topArea));
  const talkMonth = data.months[talkIdx];
  const talkArea = sel !== null ? (shown.length ? [...shown].sort((a, b) => talkMonth.scores[b.key] - talkMonth.scores[a.key])[0].key : topArea) : topArea;
  const mLabel = (i: number) => monthText(data.months[i].month, lang);
  // Owner 31 Dec 2026: months written in words use the full name ("March 2027"); the chart axis stays short.
  const mFull = (i: number) => monthYear(data.months[i].month, lang);

  // donut
  const R = 78, r0 = 46, cx = 90, cy = 90;
  const starts = share.map((_, i) => share.slice(0, i).reduce((n, x) => n + x.f, 0));
  const arcs = share.map((s, i) => {
    const a0 = -Math.PI / 2 + starts[i] * 2 * Math.PI, a1 = a0 + s.f * 2 * Math.PI;
    const large = s.f > 0.5 ? 1 : 0;
    const p = (a: number, rr: number) => `${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`;
    return { ...s, d: `M${p(a0, R)} A${R},${R} 0 ${large} 1 ${p(a1, R)} L${p(a1, r0)} A${r0},${r0} 0 ${large} 0 ${p(a0, r0)} Z` };
  });

  const card = "rounded-2xl border border-zinc-500/25 bg-black/10 p-3";
  return (
    <div className={`${TREND_COLOURS} imotara-glass-soft rounded-2xl p-4`} data-testid="stars-trends">
      <h2 className="text-base font-semibold text-zinc-50">📈 {t.trendsTitle}</h2>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {AREAS.map((a) => {
          const off = hidden.has(a.key);
          return (
            <button key={a.key} type="button" aria-pressed={!off}
              onClick={() => setHidden((h) => { const s = new Set(h); if (s.has(a.key)) s.delete(a.key); else s.add(a.key); return s; })}
              className={`rounded-full border px-2.5 py-0.5 text-xs ${off ? "opacity-40" : ""}`} style={{ borderColor: a.color, color: a.color }}>
              ● {areaName(a.key, t, lang)}
            </button>
          );
        })}
        <span className="text-[11px] text-zinc-500">{t.tapHint}</span>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={t.trendsTitle} data-testid="trends-line">
        {[25, 50, 75].map((g) => (
          <g key={g}><line x1={PL} x2={W - PR} y1={Y(g)} y2={Y(g)} stroke="currentColor" className="text-zinc-500/20" />
            <text x={PL - 6} y={Y(g) + 4} fontSize="10" textAnchor="end" className="fill-zinc-500">{num(g, lang)}</text></g>
        ))}
        <rect x={PL} y={PT} width={X(ti) - PL} height={H - PT - PB} className="fill-white/[0.03]" />
        {data.months.map((m, i) => i % 3 === 0 && (
          <text key={m.month} x={X(i)} y={H - PB + 14} fontSize="10" textAnchor="middle" className="fill-zinc-400">{mLabel(i)}</text>
        ))}
        <text x={(PL + X(ti)) / 2} y={H - PB + 30} fontSize="10" textAnchor="middle" className="fill-zinc-500">{t.pastLabel}</text>
        <text x={(X(ti) + W - PR) / 2} y={H - PB + 30} fontSize="10" textAnchor="middle" className="fill-zinc-400">{t.aheadLabel}</text>
        {shown.map((a) => (
          <polyline key={a.key} fill="none" stroke={a.color} strokeWidth="2.4" strokeLinejoin="round"
            points={data.months.map((m, i) => `${X(i).toFixed(1)},${Y(m.scores[a.key]).toFixed(1)}`).join(" ")} />
        ))}
        <line x1={X(ti)} x2={X(ti)} y1={PT} y2={H - PB} stroke="currentColor" strokeDasharray="4 3" className="text-zinc-200" />
        <text x={X(ti) + 4} y={PT + 10} fontSize="10" className="fill-zinc-200">{t.today}</text>
        {sel !== null && <line x1={X(sel)} x2={X(sel)} y1={PT} y2={H - PB} stroke="#fbbf24" strokeWidth="1.5" />}
        {marks.map((m, k) => (
          <g key={`${m.x.month}-${m.x.planet}-${k}`}>
            <circle cx={X(m.i)} cy={H - PB - 7} r="8" fill="#fbbf24" />
            <text x={X(m.i)} y={H - PB - 3.5} fontSize="10" fontWeight="700" textAnchor="middle" fill="#000">{num(k + 1, lang)}</text>
          </g>
        ))}
        {data.months.map((m, i) => (
          <rect key={`hit-${m.month}`} x={X(i) - (W - PL - PR) / (n - 1) / 2} y={PT} width={(W - PL - PR) / (n - 1)} height={H - PT - PB}
            fill="transparent" style={{ cursor: "pointer" }} onClick={() => setSel(i)} data-testid={`trend-month-${i}`}>
            <title>{mFull(i)}</title>
          </rect>
        ))}
      </svg>
      {marks.length > 0 && (
        <p className="text-[11px] leading-5 text-zinc-400">
          {marks.map((m, k) => <span key={k} className="me-3 inline-block">{num(k + 1, lang)} {mFull(m.i)}: {turningText(m.x, t, lang)}</span>)}
        </p>
      )}

      {sel !== null && (
        <div className={`${card} mt-2`} data-testid="trend-reasons">
          <div className="mb-1 flex items-center justify-between">
            <b className="text-sm text-zinc-100">{t.reasonsFor(mFull(sel))}</b>
            <button type="button" onClick={() => setSel(null)} className="text-xs text-zinc-400 underline">{t.close}</button>
          </div>
          {shown.map((a) => {
            const rs = data.months[sel].reasons[a.key];
            return (
              <div key={a.key} className="mb-1.5 text-xs leading-5">
                <span className="font-semibold" style={{ color: a.color }}>{areaName(a.key, t, lang)} · {num(data.months[sel].scores[a.key], lang)}</span>
                {rs.length === 0 ? <span className="ms-2 text-zinc-500">{t.noReasons}</span> : (
                  <ul className="ms-4 list-disc text-zinc-300">
                    {rs.map((r, j) => <li key={j}><span className={r.v > 0 ? "text-emerald-400" : "text-amber-400"}>{r.v > 0 ? "▲" : "▼"} {r.v > 0 ? t.lifts : t.weighs}</span> — {reasonText(r, t, lang)}</li>)}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div className={card}>
          <b className="text-sm text-zinc-100">📊 {t.thisMonth(mFull(ti))}</b>
          <div className="mt-2 space-y-2" data-testid="trends-bars">
            {AREAS.map((a) => (
              <div key={a.key} className="flex items-center gap-2 text-xs">
                <span className="w-28 shrink-0 text-zinc-300">{areaName(a.key, t, lang)}</span>
                <div className="h-4 flex-1 rounded bg-white/5"><div className="h-4 rounded" style={{ width: `${now.scores[a.key]}%`, background: a.color }} /></div>
                <span className="w-7 text-end text-zinc-200">{num(now.scores[a.key], lang)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className={card}>
          <b className="text-sm text-zinc-100">🍩 {t.shareTitle}</b>
          <div className="mt-2 flex items-center gap-3">
            <svg viewBox="0 0 180 180" className="w-36 shrink-0" role="img" aria-label={t.shareTitle} data-testid="trends-donut">
              {arcs.map((a) => <path key={a.key} d={a.d} fill={a.color} />)}
            </svg>
            <ul className="space-y-1 text-xs text-zinc-300">
              {share.map((s) => <li key={s.key}><span style={{ color: s.color }}>■</span> {areaName(s.key, t, lang)} {num(Math.round(s.f * 100), lang)}%</li>)}
            </ul>
          </div>
          <p className="mt-2 text-xs font-semibold text-zinc-200">{t.strongest}</p>
          <ul className="text-xs leading-5 text-zinc-300">
            {AREAS.map((a) => {
              const top = [...ahead].sort((x, y) => y.scores[a.key] - x.scores[a.key]).slice(0, 2);
              return <li key={a.key}><span style={{ color: a.color }}>{areaName(a.key, t, lang)}</span>: {top.map((m) => monthYear(m.month, lang)).join(" · ")}</li>;
            })}
          </ul>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" data-testid="trends-talk" onClick={() => onTalk(t.talkQuestion(mFull(talkIdx), areaName(talkArea, t, lang)))}
          className="rounded-full bg-gradient-to-r from-violet-500 to-teal-400 px-4 py-2 text-sm font-semibold text-white hover:opacity-95">
          💬 {t.talkAbout(mFull(talkIdx))}
        </button>
        <button type="button" onClick={() => setShowBasis((v) => !v)} aria-expanded={showBasis} className="text-xs text-zinc-400 underline">🧮 {t.builtFrom}</button>
      </div>
      {showBasis && (
        <ul className={`${card} mt-2 list-disc ps-6 text-xs leading-5 text-zinc-300`} data-testid="trends-basis">
          {data.basis.map((b) => <li key={b}>{t.basis[b as keyof Round4Strings["basis"]] ?? b}</li>)}
        </ul>
      )}
      {rough && <p className="mt-2 text-[11px] text-zinc-500">ⓘ {t.roughTimeNote}</p>}
      <p className="mt-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-[11px] leading-5 text-amber-800 dark:text-amber-200">ⓘ {healthStrings(lang).note}</p>
    </div>
  );
}
