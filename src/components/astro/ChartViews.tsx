// #334 "Your stars" — the two chart drawings (owner-approved mock-up, 26 Dec 2026).
// Pure drawing from the calculated chart; no astronomy here, so nothing heavy reaches the browser.
import type { Chart, PlanetPos } from "@/lib/astro/chart";
import { MARKS, MARK_SYMBOL, planetMarks, type Mark } from "@/lib/astro/dignity";
import { chartLegend } from "@/lib/astro/chartLegend";
import { num, planetName } from "@/lib/astro/names";
import { signName } from "@/lib/astro/signNames";

const GL: Record<string, string> = { Sun: "☉", Moon: "☽", Mercury: "☿", Venus: "♀", Mars: "♂", Jupiter: "♃", Saturn: "♄", Uranus: "♅", Neptune: "♆", Pluto: "♇", Rahu: "☊", Ketu: "☋" };
export const SIGN_GLYPHS = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"].map((s) => s + "\uFE0E");
const VA: Record<string, string> = { Sun: "Su", Moon: "Mo", Mars: "Ma", Mercury: "Me", Jupiter: "Ju", Venus: "Ve", Saturn: "Sa", Rahu: "Ra", Ketu: "Ke" };
// #334 round 4 (owner: local languages): the short forms panjikas / kundlis print in that script.
const DEVA = { Sun: "सू", Moon: "चं", Mars: "मं", Mercury: "बु", Jupiter: "गु", Venus: "शु", Saturn: "श", Rahu: "रा", Ketu: "के" };
const VA_LANG: Record<string, Record<string, string>> = {
  bn: { Sun: "র", Moon: "চ", Mars: "ম", Mercury: "বু", Jupiter: "বৃ", Venus: "শু", Saturn: "শ", Rahu: "রা", Ketu: "কে" },
  hi: DEVA, mr: DEVA,
  // owner 26 Dec (approved mock-up): the same for 10 more scripts.
  gu: { Sun: "સૂ", Moon: "ચં", Mars: "મં", Mercury: "બુ", Jupiter: "ગુ", Venus: "શુ", Saturn: "શ", Rahu: "રા", Ketu: "કે" },
  pa: { Sun: "ਸੂ", Moon: "ਚੰ", Mars: "ਮੰ", Mercury: "ਬੁ", Jupiter: "ਗੁ", Venus: "ਸ਼ੁ", Saturn: "ਸ਼", Rahu: "ਰਾ", Ketu: "ਕੇ" },
  or: { Sun: "ସୂ", Moon: "ଚ", Mars: "ମ", Mercury: "ବୁ", Jupiter: "ବୃ", Venus: "ଶୁ", Saturn: "ଶ", Rahu: "ରା", Ketu: "କେ" },
  ta: { Sun: "சூரி", Moon: "சந்", Mars: "செவ்", Mercury: "புத", Jupiter: "குரு", Venus: "சுக்", Saturn: "சனி", Rahu: "ராகு", Ketu: "கேது" },
  te: { Sun: "ర", Moon: "చం", Mars: "కు", Mercury: "బు", Jupiter: "గు", Venus: "శు", Saturn: "శ", Rahu: "రా", Ketu: "కే" },
  kn: { Sun: "ರ", Moon: "ಚಂ", Mars: "ಕು", Mercury: "ಬು", Jupiter: "ಗು", Venus: "ಶು", Saturn: "ಶ", Rahu: "ರಾ", Ketu: "ಕೇ" },
  ml: { Sun: "ര", Moon: "ച", Mars: "കു", Mercury: "ബു", Jupiter: "ഗു", Venus: "ശു", Saturn: "മ", Rahu: "സ", Ketu: "ശി" }, // traditional Kerala letters
  zh: { Sun: "日", Moon: "月", Mars: "火", Mercury: "水", Jupiter: "木", Venus: "金", Saturn: "土", Rahu: "罗", Ketu: "计" },
  ja: { Sun: "日", Moon: "月", Mars: "火", Mercury: "水", Jupiter: "木", Venus: "金", Saturn: "土", Rahu: "羅", Ketu: "計" },
  ru: { Sun: "Сол", Moon: "Лун", Mars: "Мар", Mercury: "Мер", Jupiter: "Юп", Venus: "Вен", Saturn: "Сат", Rahu: "Рах", Ketu: "Кет" },
};
/** The short forms a chart in `lang` uses (Su/Mo/… for languages that don't draw charts in their own script). */
export function vedicShort(lang: string): Record<string, string> {
  return VA_LANG[lang] ?? VA;
}
export const VEDIC_SHORT_LANGS = Object.keys(VA_LANG);
const norm = (x: number) => ((x % 360) + 360) % 360;

/** Planets closer than 7° are stacked inward (up to 3 rings) so their symbols don't overlap. */
function stackRings(sortedLons: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < sortedLons.length; i++) {
    out.push(i > 0 && sortedLons[i] - sortedLons[i - 1] < 7 ? (out[i - 1] + 1) % 3 : 0);
  }
  return out;
}

export function WesternWheel({ chart, label }: { chart: Chart; label: string }) {
  const w = chart.western;
  const asc = w.ascendant ?? 0; // unknown time: 0° Aries on the left
  const P = (L: number, r: number): [number, number] => {
    const th = ((180 + (L - asc)) * Math.PI) / 180;
    return [150 + r * Math.cos(th), 150 - r * Math.sin(th)];
  };
  const planets = [...w.planets].sort((a, b) => a.lon - b.lon);
  const placed = stackRings(planets.map((p) => p.lon)).map((ring, i) => ({ p: planets[i], xy: P(planets[i].lon, 104 - ring * 13) }));
  const aspects = w.aspects.filter((a) => ["trine", "square", "opposition"].includes(a.kind)).slice(0, 6);
  return (
    <svg viewBox="0 0 300 300" width="100%" style={{ maxWidth: 320 }} role="img" aria-label={label}>
      <circle cx="150" cy="150" r="146" fill="rgba(99,102,241,.07)" stroke="rgba(148,163,184,.45)" />
      <circle cx="150" cy="150" r="118" fill="none" stroke="rgba(148,163,184,.35)" />
      <circle cx="150" cy="150" r="58" className="fill-white/60 dark:fill-black/40" stroke="rgba(148,163,184,.35)" />
      {SIGN_GLYPHS.map((g, i) => {
        const [x1, y1] = P(i * 30, 118), [x2, y2] = P(i * 30, 146), [tx, ty] = P(i * 30 + 15, 132);
        return (
          <g key={i}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(148,163,184,.35)" />
            <text x={tx} y={ty} className="fill-indigo-600 dark:fill-indigo-300" fontSize="13" textAnchor="middle" dominantBaseline="central">{g}</text>
          </g>
        );
      })}
      {w.cusps?.map((cu, i) => {
        const [x1, y1] = P(cu, 58), [x2, y2] = P(cu, 118);
        const axis = i === 0 || i === 9;
        const mid = norm(cu + norm(w.cusps![(i + 1) % 12] - cu) / 2);
        const [hx, hy] = P(mid, 66);
        return (
          <g key={`c${i}`}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={axis ? "#10b981" : "rgba(148,163,184,.22)"} strokeWidth={axis ? 1.6 : 1} />
            <text x={hx} y={hy} fill="rgba(113,113,122,.85)" fontSize="7" textAnchor="middle" dominantBaseline="central">{i + 1}</text>
          </g>
        );
      })}
      {aspects.map((a, i) => {
        const pa = w.planets.find((p) => p.name === a.a), pb = w.planets.find((p) => p.name === a.b);
        if (!pa || !pb) return null;
        const [x1, y1] = P(pa.lon, 56), [x2, y2] = P(pb.lon, 56);
        return <line key={`a${i}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke={a.kind === "trine" ? "rgba(52,211,153,.5)" : "rgba(248,113,113,.4)"} strokeWidth=".8" />;
      })}
      {placed.map(({ p, xy }) => (
        <text key={p.name} x={xy[0]} y={xy[1]} className={p.name === "Sun" ? "fill-amber-600 dark:fill-amber-400" : p.name === "Moon" ? "fill-slate-600 dark:fill-slate-200" : "fill-indigo-800 dark:fill-indigo-200"} fontSize="12" textAnchor="middle" dominantBaseline="central">
          <title>{p.name}</title>{GL[p.name]}
        </text>
      ))}
      {w.ascendant !== null && (() => { const [ax, ay] = P(asc, 150); return <text x={ax - 2} y={ay} className="fill-emerald-600 dark:fill-emerald-400" fontSize="8" textAnchor="end" dominantBaseline="central">ASC</text>; })()}
    </svg>
  );
}

const VEDIC_ORDER = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];
// Each planet in its own colour (readable on light and dark pages).
const PCOL: Record<string, string> = {
  Sun: "fill-amber-500", Moon: "fill-slate-500 dark:fill-slate-300", Mars: "fill-red-500", Mercury: "fill-green-600 dark:fill-green-400",
  Jupiter: "fill-yellow-600 dark:fill-yellow-400", Venus: "fill-pink-500 dark:fill-pink-400", Saturn: "fill-blue-600 dark:fill-blue-400",
  Rahu: "fill-violet-600 dark:fill-violet-400", Ketu: "fill-purple-600 dark:fill-purple-400",
};
const PCOL_TEXT: Record<string, string> = {
  Sun: "text-amber-500", Moon: "text-slate-500 dark:text-slate-300", Mars: "text-red-500", Mercury: "text-green-600 dark:text-green-400",
  Jupiter: "text-yellow-600 dark:text-yellow-400", Venus: "text-pink-500 dark:text-pink-400", Saturn: "text-blue-600 dark:text-blue-400",
  Rahu: "text-violet-600 dark:text-violet-400", Ketu: "text-purple-600 dark:text-purple-400",
};
const MFILL: Record<Mark, string> = { retro: "fill-amber-500", exalt: "fill-emerald-500", debil: "fill-red-500", own: "fill-sky-500", comb: "fill-orange-500" };
const MTEXT: Record<Mark, string> = { retro: "text-amber-500", exalt: "text-emerald-500", debil: "text-red-500", own: "text-sky-500", comb: "text-orange-500" };
// Box centres (houses 1–12) and where each box's sign number sits (its corner, out of the planets' way).
const BOX: [number, number][] = [[150, 82], [75, 38], [36, 78], [82, 150], [36, 222], [75, 262], [150, 218], [225, 262], [264, 222], [218, 150], [264, 78], [225, 38]];
const SIGN_AT: [number, number][] = [[150, 131], [75, 15], [13, 78], [129, 153], [13, 228], [75, 293], [150, 177], [225, 293], [289, 228], [173, 153], [289, 78], [225, 15]];

/** North Indian chart. Unknown birth time ⇒ a Moon chart (houses counted from the Moon's sign).
 *  owner 26 Dec (approved mock-up): planet symbol in its colour + short name in the page's script only,
 *  marks (retrograde, exalted, debilitated, own sign, combust) and a legend in the page language. */
export function NorthIndianChart({ chart, label, firstLabel, lang = "en", planets, legend = true }: {
  chart: Chart; label: string; firstLabel: string; lang?: string;
  /** Other planets to draw in this person's houses (Today's sky); default: the birth chart's. */
  planets?: PlanetPos[]; legend?: boolean;
}) {
  const short = vedicShort(lang);
  const lg = chartLegend(lang);
  const v = chart.vedic;
  const shown = planets ?? v.planets;
  const first = v.lagna !== null ? Math.floor(v.lagna / 30) : v.rashi;
  const sunLon = shown.find((p) => p.name === "Sun")?.lon ?? null;
  return (
    <figure className="w-full" style={{ maxWidth: 360 }}>
      <svg viewBox="0 0 300 300" width="100%" role="img" aria-label={label} className="mx-auto block">
        <rect x="2" y="2" width="296" height="296" rx="10" fill="rgba(99,102,241,.08)" stroke="rgba(148,163,184,.45)" />
        <polygon points="150,2 226,76 150,150 74,76" className="fill-emerald-500/10" />
        <line x1="2" y1="2" x2="298" y2="298" stroke="rgba(148,163,184,.35)" />
        <line x1="298" y1="2" x2="2" y2="298" stroke="rgba(148,163,184,.35)" />
        <polygon points="150,2 298,150 150,298 2,150" fill="none" stroke="rgba(148,163,184,.35)" />
        {BOX.map(([x, y], i) => {
          const h = i + 1;
          const sign = ((first + h - 1) % 12) + 1;
          const here = shown.filter((p) => ((p.sign - first + 12) % 12) + 1 === h);
          const step = here.length > 3 ? 11 : 15;
          const fs = here.length > 3 ? 10 : 12;
          const top = y - ((here.length - 1) * step) / 2;
          const [sx, sy] = SIGN_AT[i];
          return (
            <g key={h}>
              <text x={sx} y={sy + 3} className="fill-indigo-500/80 dark:fill-indigo-300/75" fontSize="9" textAnchor="middle">{num(sign, lang)}</text>
              {here.map((p, j) => (
                <text key={p.name} x={x} y={top + j * step + 4} textAnchor="middle" fontSize={fs}>
                  <title>{planetName(p.name, lang)}</title>
                  <tspan className={PCOL[p.name]} fontSize={fs + 1}>{GL[p.name]}{"\uFE0E"}</tspan>
                  <tspan dx="2" fontWeight={600} className={h === 1 ? "fill-emerald-700 dark:fill-emerald-300" : "fill-indigo-950 dark:fill-indigo-50"}>{short[p.name]}</tspan>
                  {planetMarks(p, sunLon).map((m) => <tspan key={m} dx="1.5" fontSize={fs - 3} className={MFILL[m]}>{MARK_SYMBOL[m]}</tspan>)}
                </text>
              ))}
              {h === 1 && <text x={x} y={y - 32} className="fill-emerald-600 dark:fill-emerald-400" fontSize="9" fontWeight={600} textAnchor="middle">{firstLabel}</text>}
            </g>
          );
        })}
      </svg>
      {legend && <figcaption className="mt-2 grid gap-1.5 text-xs text-zinc-600 dark:text-zinc-300" data-testid="vedic-legend">
        <div>
          <span className="block text-[11px] text-zinc-500">{lg.planets}</span>
          {VEDIC_ORDER.map((p) => (
            <span key={p} className="me-3 inline-block whitespace-nowrap">
              <b className={`text-sm ${PCOL_TEXT[p]}`}>{GL[p]}{"\uFE0E"}</b> {short[p]} = {planetName(p, lang)}
            </span>
          ))}
        </div>
        <div>
          <span className="block text-[11px] text-zinc-500">{lg.marks}</span>
          {MARKS.map((m) => (
            <span key={m} className="me-3 inline-block whitespace-nowrap"><b className={MTEXT[m]}>{MARK_SYMBOL[m]}</b> {lg.mark[m]}</span>
          ))}
        </div>
        <div className="text-[11px] text-zinc-500">{lg.signNo} ({num(1, lang)} {signName(0, lang)} … {num(12, lang)} {signName(11, lang)})</div>
      </figcaption>}
    </figure>
  );
}
