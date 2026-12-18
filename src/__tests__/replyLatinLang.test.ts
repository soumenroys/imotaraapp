// 18 Dec 2026 — the 22-language test: on Auto, typed Spanish / French / Portuguese / Indonesian were
// answered in ENGLISH (the page sent lang "en"). The reply language must follow what they wrote,
// and English writers must keep English.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { detectReplyLatinLang } from "@/lib/lang/replyLatinLang";
import { earlySpeechBlocker } from "@/lib/azure-tts/earlySpeech";

const SAME = {
  es: [
    "Me quedo hasta tarde todos los días y aun así siento que voy atrasado.",
    "Estoy muy cansada y no sé qué hacer con mi vida.",
    "Hoy no tengo ganas de nada, pero quiero hablar.",
  ],
  fr: [
    "Je reste tard tous les jours et je me sens quand même en retard.",
    "Je suis très fatiguée et je ne sais pas quoi faire.",
    "C'est dur en ce moment, j'ai l'impression que personne ne m'écoute.",
  ],
  pt: [
    "Fico até tarde todo dia e ainda assim sinto que estou atrasado.",
    "Estou muito cansada e não sei o que fazer.",
    "Hoje eu não quero falar com ninguém.",
  ],
  id: [
    "Tiap hari pulang malam tapi tetap merasa ketinggalan.",
    "Aku capek banget dan tidak tahu harus bagaimana.",
    "Saya merasa sendiri dan sedih hari ini.",
  ],
  de: [
    "Ich bleibe jeden Tag lange und fühle mich trotzdem hinterher.",
    "Ich bin so müde und weiß nicht mehr weiter.",
    "Heute ist mir alles zu viel, aber ich will reden.",
  ],
} as const;

const ENGLISH = [
  "I stay late every day and still feel behind.",
  "I want to die",
  "I feel like nada today, just tired.",
  "My boss said que sera sera and I lost it.",
  "Ana is my friend and she is sad",
  "ok",
  "hello",
  "I'm so tired of everything, nobody gets it.",
];

describe("the reply language of a Latin-script message", () => {
  for (const [lang, lines] of Object.entries(SAME)) {
    it(`${lang} is recognised`, () => {
      for (const t of lines) expect(detectReplyLatinLang(t), t).toBe(lang);
    });
  }

  it("works with the iPhone's curly apostrophe", () => {
    expect(detectReplyLatinLang("C’est dur en ce moment, j’ai l’impression que personne ne m’écoute.")).toBe("fr");
  });

  it("English and short or unclear messages stay null (the page keeps English)", () => {
    for (const t of ENGLISH) expect(detectReplyLatinLang(t), t).toBeNull();
  });

  it("never answers for a non-Latin script (script detection decides those)", () => {
    expect(detectReplyLatinLang("আমি আজ খুব ক্লান্ত")).toBeNull();
    expect(detectReplyLatinLang("Сегодня я устал")).toBeNull();
  });

  it("the web reply path uses it after the script and romanised checks", () => {
    const src = fs.readFileSync(path.join(__dirname, "../lib/imotara/respondRemote.ts"), "utf8");
    const i = src.indexOf("function detectLangFromMessage(");
    const body = src.slice(i, i + 900);
    expect(body).toMatch(/detectReplyLatinLang\(text\) \?\? "en"/);
    expect(body.indexOf("detectLangFromRomanHints(text)")).toBeLessThan(body.indexOf("detectReplyLatinLang(text)"));
  });

  it("the read-aloud voice follows it too (not the English voice)", () => {
    const src = fs.readFileSync(path.join(__dirname, "../app/chat/page.tsx"), "utf8");
    const i = src.indexOf("function resolveTTSLang(");
    const body = src.slice(i, i + 2000);
    expect(body.indexOf("detectReplyLatinLang(text)")).toBeGreaterThan(-1);
    expect(body.indexOf("detectReplyLatinLang(text)")).toBeLessThan(body.indexOf("// 3. Fall back"));
  });
});

describe("early reading of a Latin reply on Auto", () => {
  it("a Spanish reply to a Spanish message may start while it arrives", () => {
    expect(earlySpeechBlocker("Entiendo, eso cansa mucho.", "es", "en", "es")).toBeNull();
  });
  it("still waits when the person's message was in another language", () => {
    expect(earlySpeechBlocker("Entiendo, eso cansa mucho.", "es", "en", "en")).toBe("romanized-or-other");
    expect(earlySpeechBlocker("Entiendo, eso cansa mucho.", "es", "en", undefined)).toBe("romanized-or-other");
  });
  it("romanised Indian replies still wait (they need the whole reply first)", () => {
    expect(earlySpeechBlocker("ami bujhte parchi", "bn", "en", "bn")).toBe("romanized-or-other");
  });
  it("English is unchanged", () => {
    expect(earlySpeechBlocker("I hear you.", "en", "en", "en")).toBeNull();
  });
});
