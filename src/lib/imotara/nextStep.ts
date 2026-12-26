// #335 (owner 26 Dec 2026, 2 approved mock-ups): normal Imotara chat offers ONE next step under the newest
// reply — a short offer about the person's own life ("✓ Yes") + 2 next questions — and may point to
// Your stars or Connect (owner's idea: the three parts promote each other), with his limits:
//   • the reply itself is written exactly as before (this is a SEPARATE small step after it);
//   • never with a crisis / strong-distress turn (checked in code before anything is paid);
//   • a cross-link only for people who can already see that part, at most one per conversation, and
//     never Your stars to someone grieving or in a health scare. The button words are fixed and
//     translated; the model only says WHEN one fits.
// Switch: IMOTARA_NEXT_STEP = "on" (everyone) · "internal" (flagged internal accounts) · anything else = off.
import "server-only";
import { languageName } from "@/lib/social/languages";

export type NextStepMode = "off" | "internal" | "on";
export function nextStepMode(): NextStepMode {
  const v = (process.env.IMOTARA_NEXT_STEP ?? "").trim();
  return v === "on" ? "on" : v === "internal" ? "internal" : "off";
}
export function nextStepAllowedFor(isInternal: boolean): boolean {
  const m = nextStepMode();
  return m === "on" || (m === "internal" && isInternal);
}

export type CrossLink = "stars" | "connect";
export interface NextStep { offer: string; next: string[]; link: CrossLink | null }
export const EMPTY_STEP: NextStep = { offer: "", next: [], link: null };

export const MAX_TURN_CHARS = 1200;
const NOT_ABOUT_ANYCASE = /imotara|chatbot|\bbot\b|openai|\bgpt|upgrade|subscription|premium|plus plan|\bcredits?\b|https?:|www\./i;
const NOT_ABOUT = { test: (s: string) => NOT_ABOUT_ANYCASE.test(s) || /\bAI\b/.test(s) }; // "AI" case-sensitive: French "j\'ai" is fine
/** Grief or a health scare: never suggest Your stars (owner's limit). */
const GRIEF_OR_HEALTH = /\b(died|passed away|funeral|grief|grieving|cancer|diagnos|hospital|surgery|tumou?r)\b|মারা গে|মৃত্যু|হাসপাতাল|ক্যান্সার|मर गय|मृत्यु|अस्पताल|कैंसर/i;

/** Script each language is written in (22-language test 26 Dec: the small model slipped into English / Roman
 *  letters for or, he, mr, ur, pa, ml) — named in the prompt AND checked in code; a line in the wrong script is dropped. */
const SCRIPT: Record<string, { name: string; re: RegExp }> = {
  hi: { name: "Devanagari", re: /[\u0900-\u097F]/ }, mr: { name: "Devanagari", re: /[\u0900-\u097F]/ },
  bn: { name: "Bengali", re: /[\u0980-\u09FF]/ }, gu: { name: "Gujarati", re: /[\u0A80-\u0AFF]/ },
  pa: { name: "Gurmukhi", re: /[\u0A00-\u0A7F]/ }, or: { name: "Odia", re: /[\u0B00-\u0B7F]/ },
  ta: { name: "Tamil", re: /[\u0B80-\u0BFF]/ }, te: { name: "Telugu", re: /[\u0C00-\u0C7F]/ },
  kn: { name: "Kannada", re: /[\u0C80-\u0CFF]/ }, ml: { name: "Malayalam", re: /[\u0D00-\u0D7F]/ },
  ur: { name: "Urdu (Arabic letters)", re: /[\u0600-\u06FF]/ }, ar: { name: "Arabic", re: /[\u0600-\u06FF]/ },
  he: { name: "Hebrew", re: /[\u0590-\u05FF]/ }, ru: { name: "Cyrillic", re: /[\u0400-\u04FF]/ },
  zh: { name: "Chinese characters", re: /[\u4E00-\u9FFF]/ }, ja: { name: "Japanese", re: /[\u3040-\u30FF\u4E00-\u9FFF]/ },
};
/** True when the line is written in the language's own script (Latin-script languages always pass). */
export function inOwnScript(lang: string, s: string): boolean {
  const sc = SCRIPT[lang];
  return !sc || sc.re.test(s);
}
/** The companion's reply already ends by asking them something ⇒ no extra offer (22-lang test: the prompt rule alone failed 44/44). */
export function replyEndsWithQuestion(reply: string): boolean {
  return /[?？؟]\s*["'”’»)]*$/.test(reply.trim());
}

export function nextStepPrompt(lang: string, links: { stars: boolean; connect: boolean }): string {
  const linkRule = links.stars || links.connect
    ? `Then "link": ${[links.stars ? `"stars" ONLY when the person is wondering about timing, the future, their career, love or a decision ahead (an astrology page they can open)` : "", links.connect ? `"connect" ONLY when they say they have nobody to talk to, feel alone, or keep carrying the same weight and might like a real person to talk with (peer support)` : ""].filter(Boolean).join("; or ")}; otherwise null. Most turns: null.`
    : `Then "link": null.`;
  return [
    `You help a caring companion keep a conversation going gently. You get the person's last message and the companion's reply. Do NOT rewrite the reply.`,
    `Write in ${languageName(lang)} only${SCRIPT[lang] ? `, in ${SCRIPT[lang].name} script` : ""} — never English${SCRIPT[lang] ? ", never Roman/Latin letters" : ""} — using the same way of addressing the person that the reply uses (e.g. তুমি/আপনি, tu/vous, du/Sie). No emoji.`,
    `Follow the person: everything below is about what they talk about in THIS last message — if they changed topic, follow the new topic and never bring back an earlier one (or anything in <already_offered>).`,
    `"offer": ONE short question offering the next helpful thing to do together about the person's OWN life — a small step deeper into what they shared or the next connected part of their life (like "Would you like to work out one sentence you could say to your manager?"). Under 120 characters. If the reply already ends by asking them something, or the person is saying goodbye, or nothing fits, give "".`,
    `"next": exactly 2 other short things the person might want to ask next, written as THEY would say them ("Why do I…", "How can I…"), each under 60 characters, about their own life.`,
    linkRule,
    `Never about the companion itself, apps, plans, payments, or technology; never medical, legal or money advice; never repeat something already offered (given below).`,
    `Reply with JSON only: {"offer": "...", "next": ["...", "..."], "link": "stars" | "connect" | null}`,
  ].join("\n");
}

/** Keep only short, new, on-topic lines; anything doubtful is dropped (the reply still stands alone). */
export function cleanStep(raw: { offer?: unknown; next?: unknown; link?: unknown }, links: { stars: boolean; connect: boolean }, prior: string[], userText: string, lang = "en", reply = ""): NextStep {
  const seen = new Set(prior.map((p) => p.trim().toLowerCase()));
  const ok = (s: string, max: number) => s && s.length <= max && !NOT_ABOUT.test(s) && !seen.has(s.toLowerCase()) && inOwnScript(lang, s);
  const offer = String(raw.offer ?? "").replace(/\s+/g, " ").trim();
  const next: string[] = [];
  if (Array.isArray(raw.next)) {
    for (const x of raw.next) {
      const q = String(x ?? "").replace(/\s+/g, " ").trim();
      if (ok(q, 90) && !next.some((n) => n.toLowerCase() === q.toLowerCase()) && q.toLowerCase() !== offer.toLowerCase()) next.push(q);
      if (next.length === 2) break;
    }
  }
  let link: CrossLink | null = raw.link === "stars" || raw.link === "connect" ? raw.link : null;
  if (link && !links[link]) link = null;
  if (link === "stars" && GRIEF_OR_HEALTH.test(userText)) link = null;
  return { offer: ok(offer, 160) && !replyEndsWithQuestion(reply) ? offer : "", next, link };
}

function openAIBaseUrl(): string {
  const base = process.env.IMOTARA_OPENAI_BASE_URL || process.env.OPENAI_BASE_URL || "https://api.openai.com";
  return base.replace(/\/+$/, "");
}

/** One small call. Any failure ⇒ no next step (the chat is unchanged). */
export async function writeNextStep(input: { lang: string; userText: string; reply: string; prior: string[]; links: { stars: boolean; connect: boolean } }): Promise<NextStep> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return EMPTY_STEP;
  const model = process.env.IMOTARA_NEXT_STEP_MODEL || "gpt-4.1-mini";
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12_000);
  try {
    const res = await fetch(`${openAIBaseUrl()}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      signal: ctrl.signal,
      body: JSON.stringify({
        model, temperature: 0.6, max_tokens: 220, response_format: { type: "json_object" },
        messages: [
          { role: "system", content: nextStepPrompt(input.lang, input.links) },
          { role: "user", content: `<person>\n${input.userText.slice(0, MAX_TURN_CHARS)}\n</person>\n<reply>\n${input.reply.slice(0, MAX_TURN_CHARS)}\n</reply>${input.prior.length ? `\n<already_offered>\n${input.prior.slice(-6).join("\n")}\n</already_offered>` : ""}` },
        ],
      }),
    });
    if (!res.ok) return EMPTY_STEP;
    const j = await res.json();
    const u = j?.usage;
    if (u) console.info(`[chat-next] tokens in=${u.prompt_tokens} out=${u.completion_tokens}`);
    let parsed: { offer?: unknown; next?: unknown; link?: unknown } = {};
    try { parsed = JSON.parse(String(j?.choices?.[0]?.message?.content ?? "{}")); } catch { return EMPTY_STEP; }
    return cleanStep(parsed, input.links, input.prior, input.userText, input.lang, input.reply);
  } catch {
    return EMPTY_STEP;
  } finally {
    clearTimeout(timer);
  }
}
