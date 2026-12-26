// #335 (owner 26 Dec 2026, 2 approved mock-ups): the next step under the newest reply + chat ↔ Your stars ↔
// Connect links, with the owner's limits. No paid calls here: the model step is never reached.
import { describe, it, expect, afterEach } from "vitest";
import fs from "fs";
import path from "path";
import { cleanStep, nextStepMode, nextStepAllowedFor, nextStepPrompt, inOwnScript, replyEndsWithQuestion } from "@/lib/imotara/nextStep";
import { nextStepStrings, NEXT_STEP_LANGS } from "@/lib/imotara/nextStepStrings";
import { cleanClientStep, contentWithOffer } from "@/lib/imotara/nextStepClient";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const BOTH = { stars: true, connect: true };
const NONE = { stars: false, connect: false };

describe("switch", () => {
  const old = process.env.IMOTARA_NEXT_STEP;
  afterEach(() => { if (old === undefined) delete process.env.IMOTARA_NEXT_STEP; else process.env.IMOTARA_NEXT_STEP = old; });
  it("off unless set; internal = flagged accounts only", () => {
    delete process.env.IMOTARA_NEXT_STEP;
    expect(nextStepMode()).toBe("off");
    expect(nextStepAllowedFor(true)).toBe(false);
    process.env.IMOTARA_NEXT_STEP = "internal";
    expect(nextStepAllowedFor(true)).toBe(true);
    expect(nextStepAllowedFor(false)).toBe(false);
    process.env.IMOTARA_NEXT_STEP = "on";
    expect(nextStepAllowedFor(false)).toBe(true);
    process.env.IMOTARA_NEXT_STEP = "yes";
    expect(nextStepMode()).toBe("off");
  });
});

describe("cleanStep (owner's limits)", () => {
  it("keeps a good step", () => {
    const s = cleanStep({ offer: "Would you like to list what pulls you toward a change?", next: ["How do I know I'm not just tired?", "What if I fail?"], link: "stars" }, BOTH, [], "Is this the right year to change jobs?");
    expect(s.offer).toMatch(/list/);
    expect(s.next).toHaveLength(2);
    expect(s.link).toBe("stars");
  });
  it("no link for people who can't see that part", () => {
    expect(cleanStep({ offer: "x?", next: [], link: "connect" }, NONE, [], "I feel alone").link).toBeNull();
    expect(cleanStep({ offer: "x?", next: [], link: "stars" }, { stars: false, connect: true }, [], "career").link).toBeNull();
  });
  it("never Your stars for grief or a health scare", () => {
    expect(cleanStep({ offer: "", next: [], link: "stars" }, BOTH, [], "My father died last month, will things get better?").link).toBeNull();
    expect(cleanStep({ offer: "", next: [], link: "stars" }, BOTH, [], "বাবা হাসপাতালে, সামনে কী হবে?").link).toBeNull();
    expect(cleanStep({ offer: "", next: [], link: "connect" }, BOTH, [], "My father died last month").link).toBe("connect");
  });
  it("drops lines about the companion, apps, plans, payments; 'AI' only as a word", () => {
    const s = cleanStep({ offer: "Want to upgrade to Plus?", next: ["Is Imotara an AI?", "Is this chatbot real?", "Pourquoi j'ai peur ?"], link: null }, BOTH, [], "x");
    expect(s.offer).toBe("");
    expect(s.next).toEqual(["Pourquoi j'ai peur ?"]);
  });
  it("never repeats an earlier offer, caps lengths, max 2 questions, no duplicates", () => {
    const s = cleanStep({ offer: "Same offer?", next: ["a?", "a?", "b?", "c?", "x".repeat(120)] }, BOTH, ["same offer?"], "x");
    expect(s.offer).toBe("");
    expect(s.next).toEqual(["a?", "b?"]);
    expect(cleanStep({ offer: "y".repeat(200) }, BOTH, [], "x").offer).toBe("");
  });
  it("prompt names the language, forbids emoji, and only offers links that are allowed", () => {
    const p = nextStepPrompt("bn", NONE);
    expect(p).toMatch(/Bengali|Bangla|বাংলা/);
    expect(p).toMatch(/No emoji/);
    expect(p).toMatch(/"link": null\./);
    expect(nextStepPrompt("en", { stars: true, connect: false })).not.toMatch(/"connect" ONLY/);
  });
});

describe("route", () => {
  const r = read("src/app/api/chat-next/route.ts");
  it("404 when off, sign-in needed, rate limited, crisis/distress checked BEFORE the paid step", () => {
    expect(r).toMatch(/nextStepMode\(\) === "off"[^\n]*404/);
    expect(r).toMatch(/astroCallerUser/);
    expect(r).toMatch(/checkPersistentIpRateLimit\("chat-next"/);
    const crisisAt = r.indexOf("isCrisisTier2(userText)");
    expect(crisisAt).toBeGreaterThan(0);
    expect(r.indexOf("isSoftDistress22(userText)")).toBeGreaterThan(0);
    expect(crisisAt).toBeLessThan(r.indexOf("await writeNextStep"));
  });
  it("links only once per conversation, Connect only when shown, Your stars only when allowed", () => {
    expect(r).toMatch(/linkLeft = body\.linkUsed !== true/);
    expect(r).toMatch(/connect: linkLeft && body\.connectShown === true/);
    expect(r).toMatch(/astroAllowedFor\(caller\.isInternal\)/);
  });
});

describe("fixed words (22 languages)", () => {
  it("every language has every word; no AI / bot / vendor words", () => {
    expect(NEXT_STEP_LANGS).toHaveLength(22);
    for (const l of NEXT_STEP_LANGS) {
      const s = nextStepStrings(l);
      for (const [k, v] of Object.entries(s)) {
        expect(v.trim(), `${l}.${k}`).not.toBe("");
        expect(v, `${l}.${k}`).not.toMatch(/\bAI\b|chatbot|\bbot\b|OpenAI|GPT/i);
      }
      if (l !== "en") expect(s.yes, l).not.toBe(nextStepStrings("en").yes);
    }
    expect(nextStepStrings("xx")).toEqual(nextStepStrings("en"));
  });
});

describe("page side", () => {
  it("client step: cleaned, max 2 questions, bad input ⇒ null", () => {
    expect(cleanClientStep(null)).toBeNull();
    expect(cleanClientStep({ offer: "", next: [], link: null })).toBeNull();
    expect(cleanClientStep({ offer: " o ", next: ["a", "", 3, "b", "c"], link: "evil" })).toEqual({ offer: "o", next: ["a", "b"], link: null });
  });
  it("the offer is part of what the reply model sees next time", () => {
    expect(contentWithOffer("Reply.", { offer: "Shall we?", next: [], link: null })).toBe("Reply.\n\nShall we?");
    expect(contentWithOffer("Reply.", undefined)).toBe("Reply.");
  });
  const chat = read("src/app/chat/page.tsx");
  it("chat: after the reply, never first message / unsent letter / crisis card, Settings switch respected", () => {
    expect(chat).toMatch(/content: contentWithOffer\(m\.content, m\.nextStep\)/);
    expect(chat).toMatch(/!unsentLetterSetup && nextStepEnabled\(\)/);
    expect(chat).toMatch(/filter\(\(m\) => m\.role === "user"\)\.length >= 2/);
    expect(chat).toMatch(/if \(!step \|\| analyzing \|\| crisisCard\) return null;/);
    expect(chat).toMatch(/linkUsed: griefMode \|\| earlier\.some/);
    expect(chat).toMatch(/connectShown: readShowConnect\(\)/);
  });
  it("voice: the offer is read before the mic reopens, newest reading only, bounded wait", () => {
    const i = chat.indexOf("const speakWithMicShut = async");
    const j = chat.indexOf("await speak();", i);
    const between = chat.slice(i, j);
    expect(between).toMatch(/await speakReply\(\);/);
    expect(between).toMatch(/pendingOfferRef\.current/);
    expect(between).toMatch(/gen === micShutGenRef\.current/);
    expect(between).toMatch(/withinMs\(po\.promise, 6000\)/);
  });
  it("Your stars: topic carried over (never in the URL), Connect only when shown and not inside the app", () => {
    const st = read("src/app/stars/StarsClient.tsx");
    expect(st).toMatch(/takeStarsDraft\(\)/);
    expect(st).toMatch(/connectShown && !inApp\(\)/);
    expect(chat).toMatch(/href="\/stars"[^\n]*saveStarsDraft/);
    // the app (27 Dec 2026): first open reads the same tab storage; an already-open page gets {type:"starsDraft"}
    expect(st).toMatch(/inApp\(\) \? followAppDraft\(\(d\) => setDraft\(d\)\) : undefined/);
    expect(read("src/lib/astro/inApp.ts")).toMatch(/m\?\.type === "starsDraft" && typeof m\.text === "string"/);
  });
  it("Connect: cards on the home and after a session ends for the person, never during a call", () => {
    expect(read("src/app/connect/page.tsx")).toMatch(/activeTab === "browse"\s+&& !isConsultant && <ConnectCrossCards/);
    expect(read("src/app/connect/session/[id]/page.tsx")).toMatch(/isCompleted && isMine && <ConnectCrossCards/);
    expect(read("src/components/imotara/ConnectCrossCards.tsx")).toMatch(/\/api\/astro\/access/);
  });
  it("Settings: row only where the feature is on", () => {
    const s = read("src/app/settings/page.tsx");
    expect(s).toMatch(/fetch\("\/api\/chat-next"/);
    expect(s).toMatch(/\{nextStepAvailable && \(/);
  });
});

// 22-language paid test 26 Dec 2026 (≈₹15 in total, own test chats): the small model slipped into English/Roman letters
// for some scripts and ignored "no offer if the reply already asks" (44/44) ⇒ both are now checked in code.
describe("#335 code checks from the 22-language test", () => {
  it("drops lines that are not in the language's own script", () => {
    expect(inOwnScript("bn", "তুমি কি চাও?")).toBe(true);
    expect(inOwnScript("mr", "Kya tum plan banaoge?")).toBe(false);
    expect(inOwnScript("he", "Would you like to?")).toBe(false);
    expect(inOwnScript("fr", "Veux-tu en parler ?")).toBe(true);
    const r = cleanStep({ offer: "Would you like to plan?", next: ["How can I?", "কীভাবে শুরু করব?"], link: null }, { stars: false, connect: false }, [], "x", "bn", "ঠিক আছে।");
    expect(r.offer).toBe("");
    expect(r.next).toEqual(["কীভাবে শুরু করব?"]);
  });
  it("no offer when the reply already ends with a question (any script)", () => {
    for (const q of ["What goes through your head?", "তোমার মনে কী আসে?", "ما الذي يدور في ذهنك؟", "你在想什么？", "C'est quoi ?\"", "Ok?  "]) expect(replyEndsWithQuestion(q)).toBe(true);
    for (const q of ["That makes sense.", "এটা খুব স্বাভাবিক।", "Ok? Then rest."]) expect(replyEndsWithQuestion(q)).toBe(false);
    const r = cleanStep({ offer: "তুমি কি একটা পরিকল্পনা করতে চাও?", next: [], link: null }, { stars: false, connect: false }, [], "x", "bn", "তোমার মনে কী আসে?");
    expect(r.offer).toBe("");
  });
});
