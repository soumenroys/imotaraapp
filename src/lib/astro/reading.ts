// #334 Astrology — the READING. The cloud model only puts the calculated facts into warm words.
//
// ⛔ Owner 26 Dec 2026 safeguards, enforced twice (prompt + a word check on the result):
//    never death, illness, accidents, divorce, "bad years"; no doshas, curses, Sade Sati scares;
//    no paid remedies (gemstones, pujas, rituals); no money/health/legal advice; never "AI".
//    A reading that trips the check is written once more with a firmer note, then refused.
import "server-only";
import { SIGNS, RASHIS, NAKSHATRAS, dashaAt, tropicalPositions, norm, type Chart } from "@/lib/astro/chart";
import { languageName } from "@/lib/social/languages";

export type Period = "today" | "week" | "month";
export type System = "western" | "vedic";

/** Words a reading must never contain (lower-cased match; en + bn + hi, the reviewed languages). */
export const FORBIDDEN: readonly string[] = [
  // English
  "death", "die ", "dying", "illness", "disease", "cancer", "accident", "divorce", "curse", "dosha", "dosh ",
  "manglik", "mangal dosh", "sade sati", "sadesati", "gemstone", "remedy", "remedies", "puja", "ritual",
  "misfortune", "bad luck", "tragedy", "danger", "doom", "bad year", "ai ", "artificial intelligence", "chatbot",
  // Bengali
  "মৃত্যু", "মরণ", "অসুখ", "রোগ", "দুর্ঘটনা", "বিবাহবিচ্ছেদ", "ডিভোর্স", "দোষ", "অভিশাপ", "রত্ন", "মাঙ্গলিক", "সাড়েসাতি", "শনির দশা খারাপ", "দুর্ভাগ্য", "বিপদ",
  // Hindi
  "मृत्यु", "मौत", "बीमारी", "रोग", "दुर्घटना", "तलाक", "दोष", "श्राप", "शाप", "रत्न", "उपाय", "मांगलिक", "साढ़ेसाती", "साढ़े साती", "दुर्भाग्य", "खतरा", "ख़तरा",
];

export function forbiddenHits(text: string): string[] {
  const t = ` ${text.toLowerCase()} `;
  return FORBIDDEN.filter((w) => t.includes(w));
}

/** Stable key for a period, in the person's own time zone. */
export function periodKey(period: Period, now: Date, tz: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(now).map((x) => [x.type, x.value]),
  );
  if (period === "today") return `${p.year}-${p.month}-${p.day}`;
  if (period === "month") return `${p.year}-${p.month}`;
  // ISO week
  const d = new Date(Date.UTC(+p.year, +p.month - 1, +p.day));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const wk = Math.ceil(((d.getTime() - y0.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(wk).padStart(2, "0")}`;
}

const fmt = (lon: number, names: readonly string[]) => `${names[Math.floor(norm(lon) / 30)]} ${Math.floor(norm(lon) % 30)}°`;

/** The facts the writer may use — every one calculated, none guessed. */
export function factsFor(chart: Chart, system: System, now: Date, ayanamsaNow: number): string {
  const sky = tropicalPositions(now).filter((p) => ["Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"].includes(p.name));
  if (system === "western") {
    const w = chart.western;
    const natal = w.planets.filter((p) => !["Rahu", "Ketu"].includes(p.name))
      .map((p) => `${p.name} ${fmt(p.lon, SIGNS)}${p.house ? ` (house ${p.house})` : ""}${p.retro ? " retrograde" : ""}`).join("; ");
    const asc = w.ascendant === null ? "unknown (birth time not given — do not mention rising sign or houses)" : fmt(w.ascendant, SIGNS);
    const aspects = w.aspects.slice(0, 6).map((a) => `${a.a} ${a.kind} ${a.b}`).join("; ");
    const transits = sky.map((p) => `${p.name} now in ${fmt(p.lon, SIGNS)}`).join("; ");
    return `WESTERN (tropical) birth chart. Rising: ${asc}. Planets: ${natal}. Closest aspects: ${aspects}.\nTHE SKY NOW: ${transits}.`;
  }
  const v = chart.vedic;
  const natal = v.planets.map((p) => `${p.name} in ${RASHIS[p.sign]}${p.house ? ` (house ${p.house} from lagna)` : ""}`).join("; ");
  const lagna = v.lagna === null ? "unknown (birth time not given — do not mention lagna or houses)" : RASHIS[Math.floor(v.lagna / 30)];
  const d = dashaAt(v.dasha, now);
  const dasha = d ? `${d.maha.lord} mahadasha, ${d.antar.lord} antardasha (until ${d.antar.end.slice(0, 7)})` : "unknown";
  const transits = sky.map((p) => `${p.name} now in ${RASHIS[Math.floor(norm(p.lon - ayanamsaNow) / 30)]}`).join("; ");
  return `VEDIC (sidereal, Lahiri) birth chart. Lagna: ${lagna}. Moon rashi: ${RASHIS[v.rashi]}. Nakshatra: ${NAKSHATRAS[v.nakshatra]} pada ${v.pada}. Planets: ${natal}. Running period: ${dasha}.\nTHE SKY NOW (gochar, sidereal): ${transits}.`;
}

const PERIOD_WORDS: Record<Period, string> = { today: "today", week: "this week", month: "this month" };

export function readingPrompt(lang: string, period: Period, system: System, firmer = false): string {
  return [
    `You write a short ${system === "vedic" ? "Vedic (Jyotish)" : "Western"} astrology reading for ${PERIOD_WORDS[period]}, inside Imotara, a private companion for how people feel.`,
    `Write in ${languageName(lang)}, warm and plain, like a kind friend who knows astrology — address the person as "you". 70–110 words (never more than 110), one or two short paragraphs, no headings, no lists, no emoji.`,
    `Use ONLY the chart facts given. Never invent a position, sign, house, aspect or period. You may name one or two of the given facts so the reading is clearly about this chart.`,
    `Frame everything as gentle tendencies and invitations to reflect ("a good time to…", "you may feel…"), never as certain events or fate.`,
    `NEVER mention or hint at: death, illness or health problems, accidents, divorce or break-ups, losing money, "bad" or "difficult" years, doshas (incl. Manglik), Sade Sati, curses, bad luck, danger.`,
    `NEVER suggest remedies, gemstones, pujas, rituals, mantras or anything to buy. Never give medical, money, legal or relationship decisions advice. Never use the words "AI" or "chatbot".`,
    `End with one small, kind, practical suggestion for ${PERIOD_WORDS[period]}.`,
    firmer ? `IMPORTANT: your previous draft broke the rules above. Keep it light and fully positive-neutral.` : "",
    `Reply with JSON only: {"reading": "..."}`,
  ].filter(Boolean).join("\n");
}

function openAIBaseUrl(): string {
  const base = process.env.IMOTARA_OPENAI_BASE_URL || process.env.OPENAI_BASE_URL || "https://api.openai.com";
  return base.replace(/\/+$/, "");
}

export interface ReadingResult { text: string; model: string; inputTokens: number; outputTokens: number; attempts: number }

async function askOnce(facts: string, lang: string, period: Period, system: System, firmer: boolean) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.IMOTARA_ASTRO_MODEL || "gpt-4.1";
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30_000);
  try {
    const res = await fetch(`${openAIBaseUrl()}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      signal: ctrl.signal,
      body: JSON.stringify({
        model, temperature: 0.7, max_tokens: 500, response_format: { type: "json_object" },
        messages: [
          { role: "system", content: readingPrompt(lang, period, system, firmer) },
          { role: "user", content: `<chart>\n${facts}\n</chart>` },
        ],
      }),
    });
    if (!res.ok) { console.error("[astro] reading request failed:", res.status); return null; }
    const data = await res.json();
    let text = "";
    try { text = String(JSON.parse(data?.choices?.[0]?.message?.content ?? "{}").reading ?? "").trim(); } catch { return null; }
    return { text, model, inputTokens: Number(data?.usage?.prompt_tokens) || 0, outputTokens: Number(data?.usage?.completion_tokens) || 0 };
  } catch (e) {
    console.error("[astro] reading error:", e instanceof Error ? e.name : "unknown");
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** A checked reading, or null (the page then says "couldn't write a reading right now"). */
export async function writeReading(facts: string, lang: string, period: Period, system: System): Promise<ReadingResult | null> {
  let inT = 0, outT = 0;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const r = await askOnce(facts, lang, period, system, attempt > 1);
    if (!r) return null;
    inT += r.inputTokens; outT += r.outputTokens;
    if (r.text && r.text.length <= 1500 && forbiddenHits(r.text).length === 0) {
      return { text: r.text, model: r.model, inputTokens: inT, outputTokens: outT, attempts: attempt };
    }
    console.warn(`[astro] reading refused by word check attempt=${attempt} hits=${forbiddenHits(r.text).length}`);
  }
  return null;
}
