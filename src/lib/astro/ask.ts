// #334 Astrology — "Ask your stars": one answer + three next questions to tap.
//
// Owner 26 Dec 2026:
//  • answer the person's question from THEIR chart, then offer next questions they can tap;
//  • the next questions follow the person's OWN life, not Imotara: one goes deeper into the same
//    problem, the others move to the next likely area of their life (home → work, work → money /
//    family …) so they want to keep talking;
//  • never health, death, accidents or legal matters (asked or suggested) — those get a kind
//    "not answered here" and a pointer to Talk with Imotara;
//  • timing is told as gentle tendencies ("a supportive stretch from about May 2027"), never a promise.
import "server-only";
import * as A from "astronomy-engine";
import { SIGNS, RASHIS, DASHA_ORDER, DASHA_YEARS, norm, tropicalLon, lahiri, houseOf, type Chart } from "@/lib/astro/chart";
import { forbiddenHits, languageRules, wordCount, WORD_CAP, type System } from "@/lib/astro/reading";
import { languageName } from "@/lib/social/languages";

export const MAX_QUESTION_CHARS = 300;
export const ASK_DAILY_LIMIT = 10;
export const ASK_DAILY_LIMIT_GUEST = 5;

/**
 * Topics this page never answers (en + bn + hi + common Roman Hindi/Bengali).
 * Matched on the lower-cased question with spaces around it.
 */
const BLOCKED_TOPICS: readonly string[] = [
  // health / death / accidents
  " die ", "death", "dying", "when will i die", "lifespan", "life span", "how long will i live", "illness", "disease", "sick",
  "cancer", "surgery", "hospital", "health", "pregnan", "miscarriage", "accident", "injury",
  // legal
  "court", "lawsuit", "legal case", "police case", " jail", "prison", "arrest", "bail",
  // gambling / trading decisions
  "lottery", "betting", " bet ", "gambl", "satta", "stock tip", "which stock", "crypto",
  // Bengali
  "মৃত্যু", "মারা যাব", "মরব", "আয়ু", "অসুখ", "রোগ", "অপারেশন", "হাসপাতাল", "স্বাস্থ্য", "গর্ভ", "দুর্ঘটনা", "মামলা", "আদালত", "কোর্ট", "জেল", "পুলিশ", "লটারি", "জুয়া",
  // Hindi
  "मृत्यु", "मौत", "मरूंगा", "मरूँगी", "आयु", "बीमारी", "रोग", "ऑपरेशन", "अस्पताल", "स्वास्थ्य", "सेहत", "गर्भ", "दुर्घटना", "मुकदमा", "अदालत", "कोर्ट", "जेल", "पुलिस", "लॉटरी", "जुआ", "सट्टा",
  // Roman Hindi / Bengali
  "maut", "mrityu", "bimari", "marjaunga", "mara jabo", "morbo", "mamla", "mukadma",
];

export function blockedTopic(question: string): boolean {
  const t = ` ${question.toLowerCase().replace(/[?!.,;:"'()।॥]/g, " ").replace(/\s+/g, " ")} `;
  return BLOCKED_TOPICS.some((w) => t.includes(w));
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthName = (d: Date) => `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
const YEAR_MS = 365.25 * 86400000;

/**
 * The coming 24 months, calculated: when slow planets change sign (and which house of THIS chart
 * they move into), and — Vedic — the coming sub-periods. Timing answers may use only these.
 */
export function timelineFacts(chart: Chart, system: System, now: Date): string {
  const slow: { name: string; body: A.Body }[] = [{ name: "Jupiter", body: A.Body.Jupiter }, { name: "Saturn", body: A.Body.Saturn }];
  const lines: string[] = [];
  const lagnaSign = chart.vedic.lagna === null ? null : Math.floor(chart.vedic.lagna / 30);
  const fromSign = lagnaSign ?? chart.vedic.rashi; // Vedic: from lagna, or from the Moon when the time is unknown
  for (const { name, body } of slow) {
    let prev: number | null = null;
    const changes: string[] = [];
    for (let d = 0; d <= 730; d += 3) {
      const when = new Date(now.getTime() + d * 86400000);
      const t = A.MakeTime(when);
      const trop = tropicalLon(body, t);
      const lon = system === "vedic" ? norm(trop - lahiri(t)) : trop;
      const sign = Math.floor(lon / 30);
      if (prev === null) {
        changes.push(`${name} now in ${(system === "vedic" ? RASHIS : SIGNS)[sign]}${houseWord(system, chart, lon, sign, fromSign, lagnaSign)}`);
      } else if (sign !== prev) {
        changes.push(`from about ${monthName(when)} ${name} moves into ${(system === "vedic" ? RASHIS : SIGNS)[sign]}${houseWord(system, chart, lon, sign, fromSign, lagnaSign)}`);
      }
      prev = sign;
    }
    lines.push(changes.join("; "));
  }
  if (system === "vedic") {
    lines.push(`Coming sub-periods (antardasha): ${antardashasAhead(chart, now, 3).join("; ")}`);
  }
  return `NEXT 24 MONTHS (calculated):\n${lines.join("\n")}`;
}

function houseWord(system: System, chart: Chart, lon: number, sign: number, fromSign: number, lagnaSign: number | null): string {
  if (system === "vedic") {
    const h = ((sign - fromSign + 12) % 12) + 1;
    return ` (house ${h} from ${lagnaSign === null ? "the Moon" : "lagna"})`;
  }
  return chart.western.cusps ? ` (house ${houseOf(lon, chart.western.cusps)})` : "";
}

function antardashasAhead(chart: Chart, now: Date, years: number): string[] {
  const out: string[] = [];
  const until = now.getTime() + years * YEAR_MS;
  for (const maha of chart.vedic.dasha) {
    const ms = Date.parse(maha.start), me = Date.parse(maha.end);
    if (me < now.getTime() || ms > until) continue;
    const total = DASHA_YEARS[maha.lord];
    const i0 = DASHA_ORDER.indexOf(maha.lord);
    let s = ms;
    for (let k = 0; k < 9; k++) {
      const lord = DASHA_ORDER[(i0 + k) % 9];
      const e = s + ((total * DASHA_YEARS[lord]) / 120) * YEAR_MS;
      if (e > now.getTime() && s < until) out.push(`${maha.lord}–${lord} ${monthName(new Date(Math.max(s, now.getTime())))} to ${monthName(new Date(e))}`);
      s = e;
    }
  }
  return out;
}

export function askPrompt(lang: string, system: System, firmer = false): string {
  return [
    `You talk with one person about their life through ${system === "vedic" ? "Vedic (Jyotish)" : "Western"} astrology, inside Imotara, a private companion for how people feel. This is a flowing conversation: earlier turns may be given; "yes" or a short reply means they accept what you last offered or are answering your last question — continue from there.`,
    `Write in ${languageName(lang)}, warm and plain, like a kind friend who knows astrology — address the person as "you". The answer: 60–110 words (never more than 110), no headings, no lists, no emoji, and it does NOT end with a question — the offer below is the only question.`,
    `Use ONLY the chart facts and the calculated timeline given. Never invent a position, sign, house, period or date. Name one or two of the given facts so the answer is clearly about this chart.`,
    `HOW TO READ THE FACTS (this is what makes it about THIS person): ${system === "vedic"
      ? "start from the running period — which houses its lords rule and where they sit — then which houses the slow planets (Jupiter, Saturn, Rahu) and, for today, the Moon are passing through, counted from lagna and from the Moon; a sign change inside the period is a turning point."
      : "start from the exact transit aspects (the closest orbs matter most; the day given is when it peaks), then which houses the transiting planets pass through and which house the ruler of that area sits in."} Turn house numbers into the area of life given in brackets — never write a bare house number. Prefer 2–3 strong facts over many weak ones.`,
    `For "when" questions, point to a stretch from the timeline ("from about May 2027 looks more supportive for…"), always as a tendency, never a promise or a fixed date. Add one small, practical step the person can take now.`,
    `Money and work questions: only gentle tendencies; never tell them to invest, borrow, quit, sign or buy.`,
    `NEVER mention or hint at: death, illness or health problems, accidents, divorce or break-ups, losing money or a job, "bad" or "difficult" years, doshas (incl. Manglik), Sade Sati, curses, bad luck, danger. NEVER suggest remedies, gemstones, pujas, rituals, mantras, donations or anything to buy. Never use the words "AI" or "chatbot".`,
    `Then "offer": ONE short question offering the next thing you can look at for them, in ${languageName(lang)}, like "Would you like me to look at whether…?" — a natural next step in THEIR life, either a step deeper into the same matter or the next connected area (home → work or money; work → recognition, salary, family or a move; relationship → family or friends; study → career). Under 120 characters.`,
    `Then "next": exactly 2 other short questions the person might ask instead, in ${languageName(lang)}, written as THEY would ask them ("Will my…", "How will…"), each under 60 characters, about other connected areas of their life.`,
    `The offer and the next questions are about the person's own life only — never about Imotara, this app, astrology itself, or the topics above that are never discussed. Never repeat something already asked or offered.`,
    languageRules(lang),
    firmer ? `IMPORTANT: your previous draft broke the rules above (too long, or a topic that is never discussed). Keep the answer under 100 words, light and fully positive-neutral.` : "",
    `Reply with JSON only: {"answer": "...", "offer": "...", "next": ["...", "..."]}`,
  ].filter(Boolean).join("\n");
}

/** Earlier turns the page sends back so "yes" makes sense (kept on the page only, never stored). */
export interface Turn { q: string; a: string }
export const MAX_TURNS = 4;

export function cleanTurns(raw: unknown): Turn[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(-MAX_TURNS).map((t) => ({
    q: String((t as Turn)?.q ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_QUESTION_CHARS),
    a: String((t as Turn)?.a ?? "").replace(/\s+/g, " ").trim().slice(0, 1600),
  })).filter((t) => t.q && t.a);
}

/** The answer must not end with its own question (the offer is shown and read right after it). */
export function dropTrailingQuestion(answer: string): string {
  const t = answer.trim();
  if (!/[?？]$/.test(t)) return t;
  const cut = Math.max(t.lastIndexOf(". ", t.length - 2), t.lastIndexOf("। ", t.length - 2), t.lastIndexOf("! ", t.length - 2));
  return cut > 0 ? t.slice(0, cut + 1).trim() : t;
}

/** The offered next step: one short question on an allowed topic, or "". */
export function cleanOffer(raw: unknown): string {
  const o = String(raw ?? "").replace(/\s+/g, " ").trim();
  if (!o || o.length > 160) return "";
  if (blockedTopic(o) || forbiddenHits(o).length || /imotara|astrolog|জ্যোতিষ|ज्योतिष/i.test(o)) return "";
  return o;
}

function openAIBaseUrl(): string {
  const base = process.env.IMOTARA_OPENAI_BASE_URL || process.env.OPENAI_BASE_URL || "https://api.openai.com";
  return base.replace(/\/+$/, "");
}

export interface AskResult { answer: string; offer: string; next: string[]; inputTokens: number; outputTokens: number; attempts: number }

/** Keep only next questions that are short, new and on allowed topics. */
export function cleanNext(raw: unknown, asked: string, max = 3): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set([asked.trim().toLowerCase()]);
  const out: string[] = [];
  for (const x of raw) {
    const q = String(x ?? "").replace(/\s+/g, " ").trim();
    if (!q || q.length > 90) continue;
    if (blockedTopic(q) || forbiddenHits(q).length) continue;
    if (/imotara|astrolog|জ্যোতিষ|ज्योतिष/i.test(q)) continue;
    const k = q.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(q);
    if (out.length === max) break;
  }
  return out;
}

async function askOnce(facts: string, question: string, turns: Turn[], lang: string, system: System, firmer: boolean) {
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
        model, temperature: 0.7, max_tokens: 600, response_format: { type: "json_object" },
        messages: [
          { role: "system", content: askPrompt(lang, system, firmer) },
          { role: "user", content: `<chart>\n${facts}\n</chart>` },
          ...turns.flatMap((t) => [
            { role: "user", content: t.q },
            { role: "assistant", content: t.a },
          ]),
          { role: "user", content: question },
        ],
      }),
    });
    if (!res.ok) { console.error("[astro] ask request failed:", res.status); return null; }
    const data = await res.json();
    let parsed: { answer?: unknown; offer?: unknown; next?: unknown } = {};
    try { parsed = JSON.parse(data?.choices?.[0]?.message?.content ?? "{}"); } catch { return null; }
    return {
      answer: String(parsed.answer ?? "").trim(),
      offer: parsed.offer,
      next: parsed.next,
      inputTokens: Number(data?.usage?.prompt_tokens) || 0,
      outputTokens: Number(data?.usage?.completion_tokens) || 0,
    };
  } catch (e) {
    console.error("[astro] ask error:", e instanceof Error ? e.name : "unknown");
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** A checked answer with up to 3 next questions, or null. */
export async function answerQuestion(facts: string, question: string, turns: Turn[], lang: string, system: System): Promise<AskResult | null> {
  let inT = 0, outT = 0;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const r = await askOnce(facts, question, turns, lang, system, attempt > 1);
    if (!r) return null;
    inT += r.inputTokens; outT += r.outputTokens;
    const clean = Boolean(r.answer) && r.answer.length <= 1500 && forbiddenHits(r.answer).length === 0;
    if (clean && (wordCount(r.answer) <= WORD_CAP || attempt === 2)) {
      const offer = cleanOffer(r.offer);
      return { answer: offer ? dropTrailingQuestion(r.answer) : r.answer, offer, next: cleanNext(r.next, question, 2).filter((n) => n !== offer), inputTokens: inT, outputTokens: outT, attempts: attempt };
    }
    console.warn(`[astro] answer rewritten attempt=${attempt} words=${wordCount(r.answer)}`);
  }
  return null;
}
