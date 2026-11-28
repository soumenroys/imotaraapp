// #191 (owner, 28 Nov 2026): one gentle question, once per device, on a goodbye or from the 4th
// message; tap one choice, counted anonymously. Never after a crisis, never beside another card.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { EXIT_Q, EXIT_CHOICES, getExitStrings, shouldAskExitQuestion, isGoodbye } from "@/lib/imotara/exitQuestionStrings";
import { INVITE } from "@/lib/imotara/checkInInviteStrings";
import { FUNNEL_STEPS } from "@/lib/analytics/visitTally";

const PAGE = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");
const CARD = fs.readFileSync(path.join(process.cwd(), "src/components/imotara/ExitQuestionCard.tsx"), "utf8");

describe("#191 words", () => {
  it("22 languages, the same set as the check-in invite, every string filled", () => {
    expect(Object.keys(EXIT_Q).sort()).toEqual(Object.keys(INVITE).sort());
    for (const [l, s] of Object.entries(EXIT_Q)) {
      expect(s.q.length, l).toBeGreaterThan(10);
      for (const c of EXIT_CHOICES) expect(s.choices[c].trim().length, `${l} ${c}`).toBeGreaterThan(1);
      expect(s.notNow.trim().length, l).toBeGreaterThan(1);
      if (l !== "en") expect(s.q, l).not.toBe(EXIT_Q.en.q);
    }
  });
  it("never says 'AI' to the person (owner rule)", () => {
    for (const [l, s] of Object.entries(EXIT_Q)) expect(JSON.stringify(s), l).not.toMatch(/\bAI\b/);
  });
  it("falls back to English for an unknown language", () => {
    expect(getExitStrings("xx").q).toBe(EXIT_Q.en.q);
    expect(getExitStrings("bn-IN").q).toBe(EXIT_Q.bn.q);
  });
});

describe("#191 when", () => {
  const base = { seen: false, userMessageCount: 4, saidGoodbye: false, crisisInThread: false, otherCardShowing: false };
  it("from the 4th message, or on a goodbye", () => {
    expect(shouldAskExitQuestion(base)).toBe(true);
    expect(shouldAskExitQuestion({ ...base, userMessageCount: 3 })).toBe(false);
    expect(shouldAskExitQuestion({ ...base, userMessageCount: 1, saidGoodbye: true })).toBe(true);
  });
  it("never twice, never after a crisis, never beside another card", () => {
    expect(shouldAskExitQuestion({ ...base, seen: true })).toBe(false);
    expect(shouldAskExitQuestion({ ...base, crisisInThread: true })).toBe(false);
    expect(shouldAskExitQuestion({ ...base, otherCardShowing: true })).toBe(false);
  });
});

describe("#191 isGoodbye — whole words only", () => {
  it("recognises goodbyes across languages and scripts", () => {
    for (const t of ["ok bye", "Good night!", "gotta go, talk later", "see you tomorrow", "thik ache, shubho ratri",
      "থাক, এখন ঘুমোতে যাচ্ছি, শুভ রাত্রি", "अब सोने जा रहा हूँ, शुभ रात्रि", "अलविदा", "buenas noches", "bonne nuit", "gute Nacht",
      "boa noite", "selamat malam", "晚安", "またね", "спокойной ночи", "לילה טוב", "مع السلامة", "خدا حافظ", "இனிய இரவு", "శుభ రాత్రి"])
      expect(isGoodbye(t), t).toBe(true);
  });
  it("does NOT fire on words that merely contain a goodbye (the #199 bug)", () => {
    for (const t of ["I need to sign the form", "my boss ignores me", "I design websites", "my assignment is due", "I feel foreign here",
      "maybe tomorrow", "I'm going out of my mind", "আমি বাইরে যেতে চাই না", "அந்த பையன் என்னை கிண்டல் பண்ணான்", "बायें हाथ में दर्द है", "пока не знаю, что делать"])
      expect(isGoodbye(t), t).toBe(false);
  });
  it("a long message that mentions 'bye' is a story, not a goodbye", () => {
    expect(isGoodbye("When my father said bye to me at the station I cried for the whole journey and I still cannot stop thinking about it, every single night, it hurts so much and nobody understands why")).toBe(false);
  });
});

describe("#191 wiring", () => {
  it("anonymous steps added at the end", () => {
    expect(FUNNEL_STEPS).toMatchObject({ input_mode_type: 30, exitq_shown: 31, exitq_better_replies: 32, exitq_voice: 33, exitq_memory: 34, exitq_checkin: 35, exitq_other: 36, exitq_not_now: 37 });
  });
  it("the card counts only which choice — never any words", () => {
    expect(CARD).not.toMatch(/<textarea|<input/);
    expect(CARD).toMatch(/tallyFunnel\("exitq_shown"\)/);
    expect(CARD).toMatch(/tallyFunnel\(STEP\[c\]\)/);
  });
  it("the page uses the same crisis union as the check-in invite, and steps aside for the invite", () => {
    const fx = PAGE.slice(PAGE.indexOf("const [exitQ, setExitQ]"), PAGE.indexOf("const inviteLangRef = useRef"));
    expect(fx).toContain("isCrisisTier2(t) || CRISIS_TIER1_RE.test(t) || CRISIS_INDIC_TIER1_RE.test(t) || CRISIS_ROMAN_INDIC_TIER1_RE.test(t)");
    expect(fx).toContain("otherCardShowing: Boolean(inviteLang) || handoffMsgId === last.id || Boolean(welcomeBack)");
    expect(fx).toContain("if (inviteLangRef.current) return;");
    expect(fx).toContain("catch { seen = true; }");
  });
  it("only after a reply that arrived in this visit (never under an old reply on reopening)", () => {
    expect(PAGE).toContain("if (!last.createdAt || last.createdAt < pageOpenedAtRef.current) return;");
  });
  it("shown only while its reply is the last message", () => {
    expect(PAGE).toContain("exitQ && activeThread?.messages?.[activeThread.messages.length - 1]?.id === exitQ.msgId && (");
  });
});
