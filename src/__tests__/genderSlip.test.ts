// Owner 25 Dec 2026 (#307 gender): pt/es/fr replies to a person whose gender is unknown — masculine "you" words are
// found and only those sentences are rewritten. ⇒ lib/imotara/genderSlip.ts + genderSlipRepair.ts
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { acceptGenderRepair, findGenderSlips, genderRepairApplies, genderRepairInstruction } from "@/lib/imotara/genderSlip";
import { userGenderLine } from "@/lib/imotara/replyRound2";

const ON = { IMOTARA_REPLY_GENDER_REPAIR: "on", IMOTARA_REPLY_QUALITY_LANGS: "pt,es,fr,he" };

describe("findGenderSlips — the real slips from the 25 Dec tests", () => {
  it.each([
    ["pt", "Você ficou chateado com ela ou mais magoado no geral."],
    ["pt", "Poxa, brigar com a mãe de novo deve estar te deixando meio mexido."],
    ["pt", "Isso de ela insistir pra você largar o emprego e voltar pra casa deve te deixar bem dividido."],
    ["pt", "Poxa, brigar com a mãe de novo deve estar te deixando meio cansado ou talvez até frustrado, né?"],
    ["es", "es normal que estés tan enfadado/a y que no tengas ganas."],
    ["fr", "Je comprends que tu sois énervé, c'est normal."],
    ["fr", "Et tu n’es pas obligé de lui répondre tout de suite."],
    ["fr", "Tu t’y attendais ou ça t’a vraiment surpris(e) ?"],
  ])("%s flags: %s", (lang, s) => {
    expect(findGenderSlips(`Oi. ${s} Estou aqui.`, lang)).toEqual([s]);
  });

  it.each([
    ["pt", "Sua mãe deve estar preocupada com você."],
    ["pt", "Seu pai ficou chateado com isso?"],
    ["pt", "Você está cansada de explicar, faz sentido."],
    ["es", "Veo que otra vez hubo pelea con tu mamá, y debe ser bien cansado estar en ese ciclo una y otra vez."],
    ["es", "Solo quería decirte que aquí estoy."],
    ["es", "Tu amigo está cansado también."],
    ["fr", "Ta mère doit être inquiète."],
    ["fr", "Ça doit être épuisant."],
    ["de", "Du bist müde."],
  ])("%s leaves alone: %s", (lang, s) => {
    expect(findGenderSlips(s, lang)).toEqual([]);
  });
});

describe("genderRepairApplies — only while the gender is unknown", () => {
  const base = { lang: "pt", crisis: false, userTexts: ["briguei com a minha mãe de novo"] };
  it("pt, unknown gender, switch on ⇒ yes", () => expect(genderRepairApplies(base, ON)).toBe(true));
  it("switch off ⇒ no", () => expect(genderRepairApplies(base, { ...ON, IMOTARA_REPLY_GENDER_REPAIR: "" })).toBe(false));
  it("crisis ⇒ no", () => expect(genderRepairApplies({ ...base, crisis: true }, ON)).toBe(false));
  it("app setting female/male ⇒ no", () => {
    expect(genderRepairApplies({ ...base, userGender: "female" }, ON)).toBe(false);
    expect(genderRepairApplies({ ...base, userGender: "male" }, ON)).toBe(false);
  });
  it("language not on the tested list ⇒ no", () => expect(genderRepairApplies(base, { ...ON, IMOTARA_REPLY_QUALITY_LANGS: "en,bn,hi" })).toBe(false));
  it("de / ru / he ⇒ no (not covered)", () => {
    for (const lang of ["de", "ru", "he", "en"]) expect(genderRepairApplies({ ...base, lang }, { ...ON, IMOTARA_REPLY_QUALITY_LANGS: "all" })).toBe(false);
  });
  it("her own words show it (tô cansada) ⇒ no — the reply already follows her", () => {
    const prev = process.env.IMOTARA_REPLY_QUALITY_LANGS;
    process.env.IMOTARA_REPLY_QUALITY_LANGS = "pt";
    try {
      expect(genderRepairApplies({ ...base, userTexts: [...base.userTexts, "tô cansada de explicar"] }, ON)).toBe(false);
    } finally { if (prev === undefined) delete process.env.IMOTARA_REPLY_QUALITY_LANGS; else process.env.IMOTARA_REPLY_QUALITY_LANGS = prev; }
  });
});

describe("acceptGenderRepair — only the listed sentences may change", () => {
  const orig = "Poxa, que dia. Você ficou chateado com ela ou mais magoado no geral? Estou aqui com você.";
  const s = findGenderSlips(orig, "pt");
  it("a neutral rewrite of that sentence ⇒ used", () => {
    expect(acceptGenderRepair(orig, "Poxa, que dia. Isso com ela te chateou ou te magoou mais no geral? Estou aqui com você.", s, "pt")).toBe(true);
  });
  it("another sentence changed ⇒ refused", () => {
    expect(acceptGenderRepair(orig, "Poxa, que dia difícil. Isso com ela te chateou ou te magoou mais no geral? Estou aqui com você.", s, "pt")).toBe(false);
  });
  it("still masculine, or a slash form, or the feminine ⇒ refused", () => {
    expect(acceptGenderRepair(orig, orig, s, "pt")).toBe(false);
    expect(acceptGenderRepair(orig, "Poxa, que dia. Você ficou chateado/a com ela ou mais magoado/a no geral? Estou aqui com você.", s, "pt")).toBe(false);
    expect(acceptGenderRepair(orig, "Poxa, que dia. Você ficou chateada com ela ou mais magoada no geral? Estou aqui com você.", s, "pt")).toBe(false);
  });
  it("much shorter / longer, or empty ⇒ refused", () => {
    expect(acceptGenderRepair(orig, "Poxa.", s, "pt")).toBe(false);
    expect(acceptGenderRepair(orig, orig + " E mais uma frase bem longa que não estava lá antes de jeito nenhum.", s, "pt")).toBe(false);
    expect(acceptGenderRepair(orig, "", s, "pt")).toBe(false);
  });
  it("the instruction lists the sentences and forbids slash and feminine forms", () => {
    const { system, user } = genderRepairInstruction(orig, s, "pt");
    expect(user).toContain(s[0]);
    expect(system).toMatch(/Never a slash, bracket or dot form/);
    expect(system).toMatch(/do not copy them/);
    expect(system).toMatch(/Keep it personal/);
    expect(system).toMatch(/never the feminine either/);
  });
});

describe("wiring", () => {
  const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
  const helper = fs.readFileSync(path.join(process.cwd(), "src/lib/imotara/genderSlipRepair.ts"), "utf8");
  it("both reply paths repair with the same context, after the script repair", () => {
    const calls = ROUTE.match(/repairGenderSlips\((finalStreamed|finalText), \{ lang: resolvedLang, crisis: isCrisisAdjacent, userGender: ug, userTexts: userTextsAll \}\)/g) ?? [];
    expect(calls).toHaveLength(2);
    expect(ROUTE.indexOf("repairGenderSlips(finalStreamed")).toBeGreaterThan(ROUTE.indexOf("repairScriptSlips(finalStreamed"));
    expect(ROUTE.indexOf("repairGenderSlips(finalText")).toBeGreaterThan(ROUTE.indexOf("repairScriptSlips(finalText"));
  });
  it("any failure keeps the reply; only OpenAI output; short timeout; counts only in logs", () => {
    expect(helper).toContain("return null; // any failure ⇒ the reply stays exactly as it was");
    expect(helper).toContain('r?.meta?.from === "openai"');
    expect(helper).toContain("abortMs: 4_000");
    expect(helper).toContain("noFallback: true");
    expect(helper).toContain("acceptGenderRepair(text, repaired, sentences, ctx.lang)");
    expect(helper).not.toMatch(/console\.\w+\([^)]*\$\{(text|repaired)/);
  });
});

describe("Hebrew: 'אני אוהבת' shows she is a woman", () => {
  it("counts as feminine", () => {
    const prev = process.env.IMOTARA_REPLY_QUALITY_LANGS;
    process.env.IMOTARA_REPLY_QUALITY_LANGS = "he";
    try {
      expect(userGenderLine("he", ["אני אוהבת את העבודה שלי"])).toMatch(/HERSELF/);
      expect(userGenderLine("he", ["אני אוהב את העבודה שלי"])).toMatch(/HIMSELF/);
    } finally { if (prev === undefined) delete process.env.IMOTARA_REPLY_QUALITY_LANGS; else process.env.IMOTARA_REPLY_QUALITY_LANGS = prev; }
  });
});

describe("examples are not the test sentences (a test must not grade a copied example)", () => {
  it("none of the 25 Dec slip sentences appear in the instruction", () => {
    const { system } = genderRepairInstruction("x", ["x"], "pt");
    for (const w of ["dividido", "mexido", "chateado com ela", "magoado"]) expect(system).not.toContain(w);
  });
  it("the dot form counts as a slip", () => expect(findGenderSlips("Ça t'a déçu·e ?", "fr")).toHaveLength(1));
});

describe("25 Dec recheck — three slips the first version let through", () => {
  it("found: a gap of words before the masculine word, 'haberte dejado', 'tu dois vraiment être'", () => {
    expect(findGenderSlips("Poxa, brigar com a mãe de novo deve estar te deixando meio pra baixo ou talvez até frustrado, né?", "pt")).toHaveLength(1);
    expect(findGenderSlips("Eso debe haberte dejado bastante tocado, ¿no?", "es")).toHaveLength(1);
    expect(findGenderSlips("Encore une dispute... tu dois vraiment être épuisé ou à bout.", "fr")).toHaveLength(1);
  });
  it("refused: a rewrite that still holds a masculine word of the listed sentence", () => {
    const o = "Poxa. Brigar com a mãe de novo deve estar te deixando meio cansado ou talvez até frustrado, né? Tô aqui.";
    const s = findGenderSlips(o, "pt");
    expect(acceptGenderRepair(o, "Poxa. Brigar com a mãe de novo deve estar te deixando meio pra baixo ou talvez até frustrado, né? Tô aqui.", s, "pt")).toBe(false);
    expect(acceptGenderRepair(o, "Poxa. Brigar com a mãe de novo deve estar sendo meio cansativo ou talvez até frustrante, né? Tô aqui.", s, "pt")).toBe(true);
  });
  it("a masculine word about someone else in an unlisted sentence may stay", () => {
    const o = "Seu pai ficou cansado depois de tudo. Você ficou chateado com isso tudo, né?";
    const s = findGenderSlips(o, "pt");
    expect(s).toEqual(["Você ficou chateado com isso tudo, né?"]);
    expect(acceptGenderRepair(o, "Seu pai ficou cansado depois de tudo. Isso tudo mexeu muito com você, né?", s, "pt")).toBe(true);
  });
});
