// #218 (owner, 29 Nov 2026: "write all 22 languages now"): the Teen Insight / tone-card lines from
// /api/analyze were only in en/hi/bn and fell back to HINDI — live, French / German / Tamil / Arabic /
// Spanish / Chinese and short English ("sad") all got Hindi. Every language now has every line, and
// the language is never guessed as Hindi.
import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { ANALYSIS_LANGS, ANALYSIS_LINES, analysisLang } from "@/lib/imotara/analysisLines";
import { CONSENT_COPY_BY_LANG } from "@/lib/legal/consentCopy";

const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/analyze/route.ts"), "utf8");

const SCRIPT: Record<string, RegExp> = {
  hi: /[ऀ-ॿ]/, mr: /[ऀ-ॿ]/, bn: /[ঀ-৿]/, pa: /[਀-੿]/, gu: /[઀-૿]/,
  or: /[଀-୿]/, ta: /[஀-௿]/, te: /[ఀ-౿]/, kn: /[ಀ-೿]/, ml: /[ഀ-ൿ]/,
  ur: /[؀-ۿ]/, ar: /[؀-ۿ]/, he: /[֐-׿]/, ja: /[぀-ヿ]/, zh: /[一-鿿]/,
  ru: /[Ѐ-ӿ]/,
};
const allLines = (l: (typeof ANALYSIS_LANGS)[number]) => {
  const x = ANALYSIS_LINES[l];
  return [...x.advice.coach, ...x.advice.supportive, ...x.reflection.coach, ...x.reflection.supportive, ...x.seeds.flat()];
};

describe("#218 every language has every line", () => {
  it("the same 22 languages as the welcome screen", () => {
    expect([...ANALYSIS_LANGS].sort()).toEqual(Object.keys(CONSENT_COPY_BY_LANG).sort());
  });
  it.each([...ANALYSIS_LANGS])("%s: 4 + 4 advice, 4 + 4 reflection, 4 seed pairs — all filled, none repeated", (l) => {
    const x = ANALYSIS_LINES[l];
    for (const set of [x.advice.coach, x.advice.supportive, x.reflection.coach, x.reflection.supportive]) {
      expect(set.length).toBe(4);
      expect(new Set(set).size).toBe(4);
    }
    expect(x.seeds.length).toBe(4);
    for (const line of allLines(l)) expect([l, line.trim().length > 5]).toEqual([l, true]);
  });
  it.each(Object.keys(SCRIPT))("%s lines are written in the %s script", (l) => {
    for (const line of allLines(l as (typeof ANALYSIS_LANGS)[number])) expect([l, SCRIPT[l].test(line)]).toEqual([l, true]);
  });
  it("Latin-script languages carry no other script", () => {
    for (const l of ["en", "de", "es", "fr", "pt", "id"] as const)
      for (const line of allLines(l)) expect([l, /[ऀ-෿֐-ۿ぀-鿿Ѐ-ӿ]/.test(line)]).toEqual([l, false]);
  });
  it("⛔ no 'AI', no product names, no raw markdown", () => {
    for (const l of ANALYSIS_LANGS) for (const line of allLines(l)) {
      expect([l, line, /\bAI\b|ChatGPT|Gemini|Claude|OpenAI|GPT|\*/.test(line)]).toEqual([l, line, false]);
    }
  });
  it("Japanese and Chinese use the full-width question mark, never ASCII ?", () => {
    for (const l of ["ja", "zh"] as const) for (const line of allLines(l)) expect([l, line.includes("?")]).toEqual([l, false]);
  });
  it("Bengali: 'the NEXT 10 minutes' (it said 'the previous 10 minutes' — আগের)", () => {
    expect(ANALYSIS_LINES.bn.reflection.supportive[3]).toContain("পরের ১০ মিনিট");
    expect(allLines("bn").join(" ")).not.toContain("আগের ১০ মিনিট");
  });
});

describe("#218 the language is chosen correctly — never Hindi by guess", () => {
  const CASES: Array<[string, string]> = [
    ["I am so lonely tonight", "en"], ["sad", "en"], ["I feel low", "en"], ["", "en"],
    ["Je me sens très seul ce soir", "fr"], ["Ich bin heute so traurig", "de"], ["Me siento muy solo", "es"],
    ["Hoje estou muito triste", "pt"], ["Aku sangat sedih hari ini", "id"],
    ["আজ খুব একা লাগছে", "bn"], ["आज बहुत अकेला लग रहा है", "hi"], ["இன்று மிகவும் தனிமையாக உணர்கிறேன்", "ta"],
    ["ఈ రోజు చాలా ఒంటరిగా అనిపిస్తోంది", "te"], ["ಇಂದು ತುಂಬಾ ಒಂಟಿ ಅನಿಸುತ್ತಿದೆ", "kn"], ["ഇന്ന് വല്ലാത്ത ഒറ്റപ്പെടൽ തോന്നുന്നു", "ml"],
    ["આજે બહુ એકલું લાગે છે", "gu"], ["ਅੱਜ ਬਹੁਤ ਇਕੱਲਾ ਮਹਿਸੂਸ ਹੋ ਰਿਹਾ ਹੈ", "pa"], ["ଆଜି ବହୁତ ଏକୁଟିଆ ଲାଗୁଛି", "or"],
    ["آج بہت اکیلا محسوس ہو رہا ہے", "ur"], ["أشعر بالوحدة الليلة", "ar"], ["אני מרגיש בודד היום", "he"],
    ["今日はすごく寂しい", "ja"], ["我今天很难过", "zh"], ["Мне сегодня очень грустно", "ru"],
    ["aaj khub eka lagche", "bn"], ["mujhe aaj bahut akela lag raha hai", "hi"],
  ];
  it.each(CASES)("%s ⇒ %s", (text, lang) => expect(analysisLang(text)).toBe(lang));
  it("the person's chosen language wins (Marathi can only come from here — same script as Hindi)", () => {
    expect(analysisLang("आज खूप एकटं वाटतंय", "mr")).toBe("mr");
    expect(analysisLang("I am sad", "ta")).toBe("ta");
    expect(analysisLang("I am sad", "auto")).toBe("en");
    expect(analysisLang("I am sad", "xx")).toBe("en");
  });
});

describe("#218 wired into /api/analyze", () => {
  it("uses the 22-language lines for advice, reflection and the seed card", () => {
    expect(ROUTE).toContain("adviceShort: analysisLinesFor.advice[toneKeyForLines]");
    expect(ROUTE).toContain("reflection: analysisLinesFor.reflection[toneKeyForLines]");
    expect(ROUTE).toContain("prompts: [...analysisLinesFor.seeds[");
    expect(ROUTE).toContain("analysisLang(lastUserText, (body as any)?.toneContext?.user?.preferredLang");
  });
  it("the old Hindi-by-default helper is gone", () => {
    expect(ROUTE).not.toMatch(/function detectLanguageBase\(/);
  });
  it("a caller that sends no role still gets its message read", () => {
    expect(ROUTE).toContain("inputs.some((x: any) => x?.role) ? \"\"");
  });
});
