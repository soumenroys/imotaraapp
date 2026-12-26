// #214 (owner, 29 Nov 2026): show that Imotara is not a general chatbot — ① welcome line,
// ② rotating tip, ④ one-time feeling hint (calm/happy only). Wording approved as written.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DIFFERENT,
  DIFFERENT_TIP_COUNT,
  getDifferentStrings,
  isCalmFeeling,
  parseDifferentTipState,
  pickDifferentTip,
  shouldShowFeelingHint,
} from "@/lib/imotara/imotaraDifferentStrings";
import { CONSENT_COPY_BY_LANG } from "@/lib/legal/consentCopy";
import { FUNNEL_STEPS } from "@/lib/analytics/visitTally";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const PAGE = read("src/app/chat/page.tsx");
const GATE = read("src/components/legal/ConsentGate.tsx");

describe("#214 the words", () => {
  it("the same 22 languages as the welcome screen, every field filled", () => {
    expect(Object.keys(DIFFERENT).sort()).toEqual(Object.keys(CONSENT_COPY_BY_LANG).sort());
    for (const [k, d] of Object.entries(DIFFERENT)) {
      expect([k, d.tips.length]).toEqual([k, DIFFERENT_TIP_COUNT]);
      for (const line of [d.welcome, d.tipTitle, d.hint, d.close, ...d.tips]) expect([k, line.trim().length > 1]).toEqual([k, true]);
      expect(new Set(d.tips).size).toBe(DIFFERENT_TIP_COUNT);
    }
  });

  it("English exactly as the owner approved", () => {
    const en = DIFFERENT.en;
    // #327 (owner 26 Dec 2026): "Not a general chatbot." → "Your private companion." (never "chatbot" for Imotara)
    expect(en.welcome).toBe("Your private companion. Imotara is made for how you feel: it notices emotions, puts your safety first, and talks with you in your language.");
    expect(en.tips[0]).toBe("A general Q&A app answers questions. Imotara listens for how you feel.");
    expect(en.hint).toBe("Imotara noticed how you're feeling, not just your words. A general Q&A app would only answer the words.");
  });

  it("⛔ no 'AI', no other product's name, no 'not software' claim — in any language", () => {
    const banned = /\bAI\b|\bA\.I\.|ChatGPT|Gemini|Claude|OpenAI|\bGPT|Copilot|Siri|Alexa|এআই|एआई|ذكاء اصطناعي|人工智能|人工知能|KI\b|\bIA\b|ИИ|בינה מלאכותית|kecerdasan buatan/;
    for (const [k, d] of Object.entries(DIFFERENT)) {
      for (const line of [d.welcome, d.tipTitle, d.hint, ...d.tips]) expect([k, banned.test(line)]).toEqual([k, false]);
    }
    expect(DIFFERENT.en.welcome + DIFFERENT.en.tips.join(" ")).not.toMatch(/not (a )?software|no software|human/i);
  });

  it("the 22-languages tip says 22 in every language (no other count slips in)", () => {
    for (const [k, d] of Object.entries(DIFFERENT)) expect([k, /22|২২/.test(d.tips[2])]).toEqual([k, true]);
  });

  it("unknown or regional codes fall back sensibly", () => {
    expect(getDifferentStrings("bn-IN")).toBe(DIFFERENT.bn);
    expect(getDifferentStrings("auto")).toBe(DIFFERENT.en);
    expect(getDifferentStrings(null)).toBe(DIFFERENT.en);
  });
});

describe("#214 ② the tip rotation (decided in code)", () => {
  const st = (first: string, last: string, shown: number) => ({ first, last, shown });
  it("never on the first day; first sight shows nothing", () => {
    expect(pickDifferentTip(null, "2026-12-01")).toBeNull();
    expect(pickDifferentTip(st("2026-12-01", "", 0), "2026-12-01")).toBeNull();
  });
  it("at most once a day, all six in order", () => {
    expect(pickDifferentTip(st("2026-12-01", "", 0), "2026-12-02")).toBe(0);
    expect(pickDifferentTip(st("2026-12-01", "2026-12-02", 1), "2026-12-02")).toBeNull();
    expect(pickDifferentTip(st("2026-12-01", "2026-12-02", 1), "2026-12-03")).toBe(1);
    expect(pickDifferentTip(st("2026-12-01", "2026-12-06", 5), "2026-12-07")).toBe(5);
  });
  it("after the first round, only every 3 days — still now and then, never gone", () => {
    expect(pickDifferentTip(st("2026-12-01", "2026-12-07", 6), "2026-12-08")).toBeNull();
    expect(pickDifferentTip(st("2026-12-01", "2026-12-07", 6), "2026-12-09")).toBeNull();
    expect(pickDifferentTip(st("2026-12-01", "2026-12-07", 6), "2026-12-10")).toBe(0);
    expect(pickDifferentTip(st("2026-12-01", "2027-01-01", 40), "2027-02-01")).toBe(4);
  });
  it("a broken saved value is treated as first sight, never a crash", () => {
    expect(parseDifferentTipState("not json")).toBeNull();
    expect(parseDifferentTipState(JSON.stringify({ first: "yesterday" }))).toBeNull();
    expect(parseDifferentTipState(JSON.stringify({ first: "2026-12-01", shown: -3 }))).toEqual({ first: "2026-12-01", last: "", shown: 0 });
  });
});

describe("#214 ④ the feeling hint (owner: only when not distressed)", () => {
  const base = { seen: false, crisisInThread: false, otherCardShowing: false, userMessageCount: 3 };
  it("calm / happy feelings only", () => {
    for (const e of ["joy", "gratitude", "calm", "hopeful", "Joy"]) expect([e, isCalmFeeling(e)]).toEqual([e, true]);
    for (const e of ["sadness", "fear", "anger", "anxiety", "lonely", "stress", "disgust", "neutral", "", null, undefined])
      expect([e, isCalmFeeling(e)]).toEqual([e, false]);
  });
  it("⛔ never after a crisis, never twice, never beside another card, never on the first reply", () => {
    expect(shouldShowFeelingHint({ ...base, emotion: "joy" })).toBe(true);
    expect(shouldShowFeelingHint({ ...base, emotion: "joy", crisisInThread: true })).toBe(false);
    expect(shouldShowFeelingHint({ ...base, emotion: "joy", seen: true })).toBe(false);
    expect(shouldShowFeelingHint({ ...base, emotion: "joy", otherCardShowing: true })).toBe(false);
    expect(shouldShowFeelingHint({ ...base, emotion: "joy", userMessageCount: 1 })).toBe(false);
    expect(shouldShowFeelingHint({ ...base, emotion: "sadness" })).toBe(false);
  });
});

describe("#214 wiring", () => {
  it("① on the welcome screen, right after the warm line and before the disclaimer", () => {
    const warm = GATE.indexOf("{copy.warm}");
    const diff = GATE.indexOf("{different.welcome}");
    expect(diff).toBeGreaterThan(warm);
    expect(diff).toBeLessThan(GATE.indexOf("{copy.body}"));
    // the line saying replies come from software is still there
    expect(GATE).toContain("{copy.software}");
  });
  it("② sits in the one-banner queue, never beside the crisis card, recorded only when on screen", () => {
    expect(PAGE).toContain('if (differentTip && !differentTipClosed && !crisisCard) return "differentTip";');
    expect(PAGE).toMatch(/activeTier2Banner !== "differentTip" \|\| differentTipRecordedRef\.current/);
    expect(PAGE).toContain('tallyFunnel("different_tip_shown")');
    expect(PAGE).toContain('tallyFunnel("different_tip_close")');
  });
  it("② is drawn OUTSIDE the message list — inside it, an empty conversation counted it but never drew it (29 Nov)", () => {
    const render = PAGE.indexOf('{mounted && activeTier2Banner === "differentTip" && differentTip');
    expect(render).toBeGreaterThan(0);
    const list = PAGE.indexOf("{!mounted ? (", PAGE.indexOf("{/* EN-3 — Daily micro check-in pulse"));
    expect(render).toBeLessThan(PAGE.indexOf("{/* EN-3 — Daily micro check-in pulse"));
    expect(render).toBeLessThan(list);
    expect(PAGE).toContain('if (!mounted || activeTier2Banner !== "differentTip" || differentTipRecordedRef.current) return;');
    // counted only after it STAYED 1.5 s — a banner that takes the slot a moment later cancels it
    const rec = PAGE.slice(PAGE.indexOf("#214 ②: record the tip only once it has STAYED"), PAGE.indexOf("}, [activeTier2Banner, mounted]);"));
    expect(rec).toContain("}, 1500);");
    expect(rec).toContain("return () => clearTimeout(timer);");
  });
  it("④ checks crisis + other cards, and the exit question steps aside for it", () => {
    const eff = PAGE.slice(PAGE.indexOf("#214 ④ (owner"), PAGE.indexOf("}, [activeThread, feelingHint"));
    expect(eff).toContain("crisisInThread");
    expect(eff).toContain("emotion: last.debugEmotion");
    expect(eff).toContain("exitQ?.msgId === last.id"); // an ANSWERED exit question ("__done__") must not block it all visit
    expect(eff).toContain("last.createdAt < pageOpenedAtRef.current");
    expect(PAGE).toContain("feelingHintMsgIdRef.current === last.id");
  });
  it("counted anonymously like the other steps", () => {
    expect(FUNNEL_STEPS).toMatchObject({ different_tip_shown: 38, different_tip_close: 39, feeling_hint_shown: 40 });
  });
});
