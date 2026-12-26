// #334 "Your stars" — the two chart drawings (owner-approved mock-up, 26 Dec 2026).
// Pure drawing from the calculated chart; no astronomy here, so nothing heavy reaches the browser.
import type { Chart } from "@/lib/astro/chart";

const GL: Record<string, string> = { Sun: "☉", Moon: "☽", Mercury: "☿", Venus: "♀", Mars: "♂", Jupiter: "♃", Saturn: "♄", Uranus: "♅", Neptune: "♆", Pluto: "♇", Rahu: "☊", Ketu: "☋" };
export const SIGN_GLYPHS = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"].map((s) => s + "\uFE0E");
const VA: Record<string, string> = { Sun: "Su", Moon: "Mo", Mars: "Ma", Mercury: "Me", Jupiter: "Ju", Venus: "Ve", Saturn: "Sa", Rahu: "Ra", Ketu: "Ke" };
// #334 round 4 (owner: local languages): the short forms panjikas / kundlis print in that script.
const DEVA = { Sun: "सू", Moon: "चं", Mars: "मं", Mercury: "बु", Jupiter: "गु", Venus: "शु", Saturn: "श", Rahu: "रा", Ketu: "के" };
const VA_LANG: Record<string, Record<string, string>> = {
  bn: { Sun: "র", Moon: "চ", Mars: "ম", Mercury: "বু", Jupiter: "বৃ", Venus: "শু", Saturn: "শ", Rahu: "রা", Ketu: "কে" },
  hi: DEVA, mr: DEVA,
};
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

/** North Indian chart. Unknown birth time ⇒ a Moon chart (houses counted from the Moon's sign). */
export function NorthIndianChart({ chart, label, firstLabel, lang = "en" }: { chart: Chart; label: string; firstLabel: string; lang?: string }) {
  const short = VA_LANG[lang] ?? VA;
  const v = chart.vedic;
  const first = v.lagna !== null ? Math.floor(v.lagna / 30) : v.rashi;
  const pos: [number, number][] = [[150, 80], [75, 35], [35, 75], [80, 150], [35, 225], [75, 265], [150, 220], [225, 265], [265, 225], [220, 150], [265, 75], [225, 35]];
  return (
    <svg viewBox="0 0 300 300" width="100%" style={{ maxWidth: 320 }} role="img" aria-label={label}>
      <rect x="2" y="2" width="296" height="296" fill="rgba(99,102,241,.07)" stroke="rgba(148,163,184,.45)" />
      <line x1="2" y1="2" x2="298" y2="298" stroke="rgba(148,163,184,.35)" />
      <line x1="298" y1="2" x2="2" y2="298" stroke="rgba(148,163,184,.35)" />
      <polygon points="150,2 298,150 150,298 2,150" fill="none" stroke="rgba(148,163,184,.35)" />
      {pos.map(([x, y], i) => {
        const h = i + 1;
        const sign = ((first + h - 1) % 12) + 1;
        const ps = v.planets
          .filter((p) => ((p.sign - first + 12) % 12) + 1 === h)
          .map((p) => short[p.name] + (p.retro && p.name !== "Rahu" && p.name !== "Ketu" ? "ᴿ" : ""));
        return (
          <g key={h}>
            <text x={x} y={y - 14} fill="rgba(113,113,122,.9)" fontSize="9" textAnchor="middle">{sign}</text>
            {ps.map((t, j) => (
              <text key={t} x={x} y={y + j * 12} className={h === 1 ? "fill-emerald-600 dark:fill-emerald-400" : "fill-indigo-800 dark:fill-indigo-200"} fontSize="11" textAnchor="middle">{t}</text>
            ))}
            {h === 1 && <text x={x} y={y + ps.length * 12 + 2} className="fill-emerald-600 dark:fill-emerald-400" fontSize="8" textAnchor="middle">{firstLabel}</text>}
          </g>
        );
      })}
    </svg>
  );
}
