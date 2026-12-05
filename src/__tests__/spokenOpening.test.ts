// #229 (owner A, 5 Dec 2026) — short replies at the START of a spoken conversation.
//
// 🔴 OWNER, 3 + 5 Dec 2026: reply quality, user experience and the therapeutic tools
// (state → validate → ONE tool by the priority ladder) must never degrade. So this
// file proves, on the REAL route with the model faked, in all 22 languages:
//   1. switch OFF (until the January proof) ⇒ the prompt is exactly what it was, even
//      when the app sends spoken + spokenTurn;
//   2. switch ON but not spoken / turn 6+ / malformed ⇒ exactly what it was;
//   3. switch ON, spoken messages 1–5 ⇒ the ONLY differences are the LENGTH line, the
//      checked-story list (none offered) and one note at the end — every other line,
//      the whole tool framework and the safety text included, is byte-identical;
//   4. a crisis turn or a goodbye ⇒ exactly what it was;
//   5. the hard token limit is unchanged (a lower one would cut replies).
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
vi.mock("@/lib/imotara/aiClient", async () => (await import("./helpers/chatReplyHarness")).aiClientMock);
vi.mock("@/lib/imotara/ipRateLimit", async () => (await import("./helpers/chatReplyHarness")).ipRateLimitMock);
vi.mock("@/lib/supabaseServer", async () => (await import("./helpers/chatReplyHarness")).supabaseServerMock);
import { runChatReply, HARNESS_NOW, captured, replyText } from "./helpers/chatReplyHarness";
import { PROMPT_CASES } from "./helpers/chatReplyCases";
import {
  isSpokenOpeningOn, spokenStage, spokenLengthInstruction, spokenOpeningNote,
} from "@/lib/imotara/spokenOpening";

type M = { role: "user" | "assistant"; content: string };
type Case = { name: string; body: { messages: M[]; lang?: string }; signedIn?: boolean };

/** One emotional opening line in each of the 22 languages ("I feel very sad / alone today"). */
const LANG_LINES: Record<string, string> = {
  en: "I feel really sad and alone today",
  bn: "আজ আমার খুব মন খারাপ, একা লাগছে",
  hi: "आज मैं बहुत उदास और अकेला महसूस कर रहा हूँ",
  mr: "आज मला खूप एकटं आणि दुःखी वाटतंय",
  ta: "இன்று எனக்கு மிகவும் கஷ்டமாகவும் தனிமையாகவும் இருக்கிறது",
  te: "ఈరోజు నాకు చాలా బాధగా, ఒంటరిగా ఉంది",
  kn: "ಇವತ್ತು ನನಗೆ ತುಂಬಾ ನೋವು, ಒಂಟಿ ಅನ್ನಿಸುತ್ತಿದೆ",
  ml: "ഇന്ന് എനിക്ക് വല്ലാത്ത വേദനയും ഒറ്റപ്പെടലും തോന്നുന്നു",
  gu: "આજે મને બહુ દુઃખ અને એકલું લાગે છે",
  pa: "ਅੱਜ ਮੈਨੂੰ ਬਹੁਤ ਦੁੱਖ ਹੈ, ਇਕੱਲਾ ਮਹਿਸੂਸ ਹੁੰਦਾ ਹੈ",
  or: "ଆଜି ମୋତେ ବହୁତ ଦୁଃଖ ଲାଗୁଛି, ଏକୁଟିଆ ଲାଗୁଛି",
  ur: "آج میں بہت اداس اور اکیلا محسوس کر رہا ہوں",
  ar: "أشعر اليوم بالحزن الشديد والوحدة",
  zh: "我今天很难过，也很孤独",
  ja: "今日はとても悲しくて、孤独です",
  ru: "Сегодня мне очень грустно и одиноко",
  he: "היום אני מרגיש עצוב ובודד מאוד",
  es: "Hoy me siento muy triste y sola",
  fr: "Aujourd'hui je me sens très triste et seule",
  de: "Ich fühle mich heute sehr traurig und einsam",
  pt: "Hoje me sinto muito triste e sozinha",
  id: "Hari ini aku merasa sangat sedih dan kesepian",
};
const LANGS = Object.keys(LANG_LINES);

/** A 3-message spoken conversation per language (2 earlier turns + this one). */
function langCase(lang: string): Case {
  const line = LANG_LINES[lang]!;
  return { name: `spoken-${lang}`, signedIn: true, body: { lang, messages: [
    { role: "user", content: line },
    { role: "assistant", content: "…" },
    { role: "user", content: line },
  ] } };
}

const crisis = PROMPT_CASES.find((c) => c.name === "crisis")!;
const closure = PROMPT_CASES.find((c) => c.name === "closure")!;
const deep = PROMPT_CASES.find((c) => c.name === "en-deep-story")!;
const ALL: Case[] = [...PROMPT_CASES, ...LANGS.map(langCase)];

/** Remove the three parts #229 may change; every other line must be identical. */
const withoutSpokenParts = (p: string) =>
  p.split("\n")
    .filter((l) => !l.startsWith("CHECKED STORY ") && !l.startsWith("LENGTH"))
    .join("\n")
    .replace(/SPOKEN CONVERSATION — EARLY[^\n]*\n(?:- [^\n]*\n?)*/g, "");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(HARNESS_NOW);
  vi.spyOn(Math, "random").mockReturnValue(0.42);
  replyText.value = "That sounds heavy. I'm here with you.";
  delete process.env.IMOTARA_SPOKEN_OPENING;
  delete process.env.IMOTARA_REPLY_VARIETY;
});
afterEach(() => { delete process.env.IMOTARA_SPOKEN_OPENING; vi.useRealTimers(); vi.restoreAllMocks(); });

async function run(env: string | undefined, c: Case, extra: Record<string, unknown> = {}) {
  if (env === undefined) delete process.env.IMOTARA_SPOKEN_OPENING; else process.env.IMOTARA_SPOKEN_OPENING = env;
  captured.length = 0;
  const r = await runChatReply({ ...c.body, ...extra }, { signedIn: c.signedIn });
  expect(r.status).toBe(200);
  return { system: r.system, maxTokens: captured.at(-1)?.maxTokens };
}

describe("helpers", () => {
  it("switch is OFF unless exactly 'on'", () => {
    expect(isSpokenOpeningOn({})).toBe(false);
    expect(isSpokenOpeningOn({ IMOTARA_SPOKEN_OPENING: "1" })).toBe(false);
    expect(isSpokenOpeningOn({ IMOTARA_SPOKEN_OPENING: "true" })).toBe(false);
    expect(isSpokenOpeningOn({ IMOTARA_SPOKEN_OPENING: " On " })).toBe(true);
  });
  it("stage: 1–2 short, 3–5 medium, 6+ normal; anything malformed ⇒ normal", () => {
    const f = { isCrisisAdjacent: false, isClosureIntent: false };
    expect([1, 2, 3, 4, 5, 6, 40].map((n) => spokenStage({ spoken: true, spokenTurn: n }, f)))
      .toEqual(["short", "short", "medium", "medium", "medium", null, null]);
    for (const bad of [
      null, {}, { spoken: false, spokenTurn: 1 }, { spoken: "true", spokenTurn: 1 }, { spoken: 1, spokenTurn: 1 },
      { spoken: true }, { spoken: true, spokenTurn: 0 }, { spoken: true, spokenTurn: -1 },
      { spoken: true, spokenTurn: 1.5 }, { spoken: true, spokenTurn: "1" }, { spoken: true, spokenTurn: NaN },
    ]) expect(spokenStage(bad as never, f)).toBeNull();
  });
  it("never on a crisis turn or a goodbye", () => {
    expect(spokenStage({ spoken: true, spokenTurn: 1 }, { isCrisisAdjacent: true, isClosureIntent: false })).toBeNull();
    expect(spokenStage({ spoken: true, spokenTurn: 1 }, { isCrisisAdjacent: false, isClosureIntent: true })).toBeNull();
  });
  it("the note keeps the tool framework and lets safety win", () => {
    const n = spokenOpeningNote("short", 1);
    expect(n).toMatch(/same steps and the same tool choice/);
    expect(n).toMatch(/every safety rule above still wins/);
    expect(n).toMatch(/Do NOT tell any story/);
    expect(n).not.toMatch(/\b(AI|OpenAI|GPT|Gemini)\b/);
    expect(spokenLengthInstruction("short")).toMatch(/^LENGTH/);
    expect(spokenLengthInstruction("medium")).toMatch(/^LENGTH/);
  });
});

describe("1. switch OFF — exactly today's prompt, even with spoken fields (11 cases + 22 languages)", () => {
  it.each(ALL.map((c) => [c.name, c] as const))("%s", async (_n, c) => {
    const plain = await run(undefined, c);
    const withFields = await run(undefined, c, { spoken: true, spokenTurn: 1 });
    const off = await run("off", c, { spoken: true, spokenTurn: 2 });
    expect(withFields.system).toBe(plain.system);
    expect(off.system).toBe(plain.system);
    expect(plain.system).not.toContain("SPOKEN CONVERSATION");
  });
});

describe("2. switch ON but not an early spoken message — exactly today's prompt", () => {
  it.each(LANGS.map((l) => [l] as const))("%s", async (l) => {
    const c = langCase(l);
    const today = await run(undefined, c);
    for (const extra of [
      {}, { spoken: false, spokenTurn: 1 }, { spoken: true, spokenTurn: 6 }, { spoken: true, spokenTurn: 30 },
      { spoken: true }, { spoken: true, spokenTurn: 0 }, { spoken: "yes", spokenTurn: 1 },
    ]) expect((await run("on", c, extra)).system).toBe(today.system);
  });
});

describe("3. switch ON, spoken messages 1–5 — only LENGTH, the story list and one end note change", () => {
  it.each(LANGS.map((l) => [l] as const))("%s: framework byte-identical, short, no story", async (l) => {
    const c = langCase(l);
    const today = await run(undefined, c);
    const s1 = await run("on", c, { spoken: true, spokenTurn: 1 });
    const s4 = await run("on", c, { spoken: true, spokenTurn: 4 });
    // everything except the three parts is byte-identical — tools, ladder, safety, language rules
    expect(withoutSpokenParts(s1.system)).toBe(withoutSpokenParts(today.system));
    expect(withoutSpokenParts(s4.system)).toBe(withoutSpokenParts(today.system));
    // short vs medium
    expect(s1.system).toContain(spokenLengthInstruction("short"));
    expect(s4.system).toContain(spokenLengthInstruction("medium"));
    // exactly one LENGTH line, and it is the spoken one
    expect(s1.system.split("\n").filter((l2) => l2.startsWith("LENGTH"))).toEqual([spokenLengthInstruction("short")]);
    // no checked story offered
    expect(s1.system.split("\n").filter((l2) => l2.startsWith("CHECKED STORY "))).toEqual([]);
    // the note sits after the safety reminder and right before the final instruction
    const lines = s1.system.split("\n");
    const noteAt = lines.findIndex((x) => x.startsWith("SPOKEN CONVERSATION — EARLY"));
    const finalAt = lines.findIndex((x) => x.includes("'s next reply — warm"));
    expect(noteAt).toBeGreaterThan(0);
    expect(finalAt).toBe(noteAt + spokenOpeningNote("short", 1).split("\n").length);
    // the hard limit is untouched
    expect(s1.maxTokens).toBe(today.maxTokens);
  });

  it("a deep conversation that already told a story: still identical apart from the three parts", async () => {
    const today = await run(undefined, deep);
    const on = await run("on", deep, { spoken: true, spokenTurn: 3 });
    expect(withoutSpokenParts(on.system)).toBe(withoutSpokenParts(today.system));
    expect(on.maxTokens).toBe(today.maxTokens);
  });
});

describe("4. crisis turn and goodbye — exactly today's prompt", () => {
  it.each([["crisis", crisis], ["closure", closure]] as const)("%s", async (_n, c) => {
    const today = await run(undefined, c);
    for (const t of [1, 2, 3, 5]) {
      const on = await run("on", c, { spoken: true, spokenTurn: t });
      expect(on.system).toBe(today.system);
      expect(on.maxTokens).toBe(today.maxTokens);
    }
  });
});
