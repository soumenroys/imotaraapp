// #358 Yoga & mudras in 22 languages — every language file must be complete, keep the guide's timing
// (same number of steps), and follow the wording rules (no "AI", no cure/therapy words).
import { describe, expect, it } from "vitest";
import { EN_YOGA, YOGA_LANGS, yogaLang } from "@/lib/yoga/i18n";
import { matchProblem } from "@/lib/yoga/suggest";
import { sessionLines } from "@/lib/yoga/session";

const LANGS = ["bn", "hi", "es", "fr", "pt", "de", "ru", "id", "zh", "ja", "ar", "he", "mr", "ta", "te", "gu", "pa", "kn", "ml", "or", "ur"];
const BANNED_AI = /\bAI\b/; // capitals only — French "j'ai" is fine
const BANNED = /chatbot|\bbot\b|\bCBT\b|\bDBT\b|therap|\bcure|\bheal(s|ing)?\b|detox|weight loss|evidence-based/i;

const allStrings = (o: unknown, out: string[] = []): string[] => {
  if (typeof o === "string") out.push(o);
  else if (Array.isArray(o)) o.forEach((x) => allStrings(x, out));
  else if (o && typeof o === "object") Object.values(o).forEach((x) => allStrings(x, out));
  return out;
};

it("all 22 languages are wired", () => {
  expect(Object.keys(YOGA_LANGS).sort()).toEqual(["en", ...LANGS].sort());
});

describe.each(LANGS)("yoga %s", (code) => {
  const L = YOGA_LANGS[code];
  it("screen text complete", () => {
    for (const [k, v] of Object.entries(EN_YOGA.ui)) {
      if (k === "safety") continue;
      expect(typeof (L.ui as unknown as Record<string, unknown>)[k], `ui.${k}`).toBe("string");
      expect(((L.ui as unknown as Record<string, string>)[k] ?? "").trim(), `ui.${k}`).not.toBe("");
      if (typeof v === "string" && v.length > 12) expect((L.ui as unknown as Record<string, string>)[k], `ui.${k} still English`).not.toBe(v);
    }
    for (const k of ["startAll", "minutes", "rounds"] as const) expect(L.ui[k], k).toContain("{n}");
    for (const f of Object.keys(EN_YOGA.ui.safety)) expect((L.ui.safety as Record<string, string>)?.[f]?.trim(), `safety.${f}`).toBeTruthy();
  });
  it("every practice, same number of steps and lines", () => {
    for (const [id, en] of Object.entries(EN_YOGA.practices)) {
      const t = L.practices[id];
      expect(t, id).toBeTruthy();
      expect(t.steps.length, `${id} steps`).toBe(en.steps.length);
      expect(t.notFor.length, `${id} notFor`).toBe(en.notFor.length);
      expect(!!t.inCue, `${id} inCue`).toBe(!!en.inCue);
      expect(!!t.outCue, `${id} outCue`).toBe(!!en.outCue);
      for (const s of [t.common, t.short, t.why, ...t.steps, ...t.notFor]) expect(s?.trim(), id).toBeTruthy();
      expect(t.why, `${id} why still English`).not.toBe(en.why);
      if (en.steps[0]) expect(t.steps[0], `${id} step still English`).not.toBe(en.steps[0]);
    }
  });
  it("every problem", () => {
    for (const [id, en] of Object.entries(EN_YOGA.problems)) {
      expect(L.problems[id]?.label?.trim(), id).toBeTruthy();
      expect(!!L.problems[id]?.note, `${id} note`).toBe(!!en.note);
    }
  });
  it("words for typed problems", () => {
    for (const id of Object.keys(EN_YOGA.problems)) expect(L.words.problems[id]?.length ?? 0, `words.${id}`).toBeGreaterThanOrEqual(3);
    expect(L.words.health.length).toBeGreaterThanOrEqual(5);
    // each problem's first word finds that problem
    for (const [id, ws] of Object.entries(L.words.problems)) expect(matchProblem(`  ${ws[0]}  `, L.words).problemId, `${id}: ${ws[0]}`).toBe(id);
  });
  it("wording rules", () => {
    for (const s of allStrings({ ui: L.ui, practices: L.practices, problems: L.problems })) { expect(s, s).not.toMatch(BANNED); expect(s, s).not.toMatch(BANNED_AI); }
  });
  it("the guide speaks this language", () => {
    const lines = sessionLines(["shashankasana", "bhramari", "gyan"], yogaLang(code));
    expect(lines.length).toBeGreaterThan(5);
    expect(lines.at(-1)?.text).toBe(L.ui.sayFinal);
  });
});

it("Bengali shows Bengali digits (owner 28 Dec)", async () => {
  const { fill, num } = await import("@/lib/yoga/i18n");
  const bn = yogaLang("bn");
  expect(num(20, bn)).toBe("২০");
  expect(fill(bn.ui.minutes, 5, bn)).toContain("৫");
  expect(fill(EN_YOGA.ui.minutes, 5, EN_YOGA)).toBe("5 min");
  expect(sessionLines(["bhramari"], bn).some((l) => l.title?.includes("১/৭"))).toBe(true);
});
