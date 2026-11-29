// 🔑 Owner, 29 Nov 2026: the name in every reply; "a quiet afternoon" at 3:50 at night.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { nameAllowedThisReply, nameInstruction, partOfDay, clientLocalTime, timeInstruction } from "@/lib/imotara/replyNameAndTime";
const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
const REMOTE = fs.readFileSync(path.join(process.cwd(), "src/lib/imotara/respondRemote.ts"), "utf8");

describe("name: first reply, then every 4th — decided in code", () => {
  it("cadence", () => {
    expect([0, 1, 2, 3, 4, 5, 8].map(nameAllowedThisReply)).toEqual([true, false, false, false, true, false, true]);
  });
  it("held back = told not to use it; allowed = may, never must", () => {
    expect(nameInstruction("Soumen", false)).toContain("Do NOT use the user's name in this reply");
    expect(nameInstruction("Soumen", false)).not.toContain("Soumen");
    expect(nameInstruction("Soumen", true)).toContain("never required");
    expect(nameInstruction("", true)).toBe("");
  });
  it("the route counts replies, and drops the app's name line on a held-back reply", () => {
    expect(ROUTE).toContain('const priorReplies = rawMessages.filter((m) => m?.role === "assistant").length;');
    expect(ROUTE).toContain(".filter((m) => nameAllowed || !isNameLine(m))");
    expect(ROUTE).toContain("const nameHint = nameInstruction(preferredName, nameAllowed);");
    expect(ROUTE).not.toContain("Use it naturally (not every line).");
  });
});

describe("time: the person's local clock, never a guess", () => {
  it("parts of the day", () => {
    expect([3, 5, 9, 14, 18, 22].map(partOfDay)).toEqual(["night", "early morning", "morning", "afternoon", "evening", "night"]);
  });
  it("reads only a real clock time", () => {
    expect(clientLocalTime({ clientLocalHour: 3, clientLocalMinute: 50 })).toEqual({ hour: 3, minute: 50 });
    expect(clientLocalTime({ clientLocalHour: 24 })).toBeNull();
    expect(clientLocalTime({ clientLocalHour: "x" })).toBeNull();
    expect(clientLocalTime({})).toBeNull();
  });
  it("no time sent (older apps) → never assume one", () => {
    expect(timeInstruction(null)).toContain("You do NOT know the person's local time");
  });
  it("3:50 at night is night; it may be raised only on the name rhythm, never contradicted", () => {
    expect(timeInstruction({ hour: 3, minute: 50 }, true)).toContain("about 3:50 AM where the person is — night");
    const quiet = timeInstruction({ hour: 3, minute: 50 }, false);
    expect(quiet).toContain("Do NOT mention the time of day in this reply");
    expect(quiet).toContain("never contradict it");
  });
  it("the website sends its local hour and minute; the route uses it", () => {
    expect(REMOTE).toContain("clientLocalHour: nowLocal.getHours(),");
    expect(REMOTE).toContain("clientLocalMinute: nowLocal.getMinutes(),");
    expect(ROUTE).toContain("const timeHint = timeInstruction(clientLocalTime(body), nameAllowed, asksAboutTime(lastUserMsg));");
  });
});

// #215 (owner, 29 Nov 2026): a DIRECT question about the time is always answered from the real clock —
// even on the replies where the #211 rhythm says not to raise the time of day (they dodged or said "evening" at 12:23).
import { asksAboutTime } from "@/lib/imotara/replyNameAndTime";
describe("#215 asked about the time", () => {
  const ASKS: Record<string, string> = {
    en: "Sorry, I lost track — what time is it where I am?", hi: "मैं भूल गया, अभी कितने बजे हैं?", mr: "मी विसरलो, आत्ता किती वाजले?",
    bn: "ভুলে গেছি, এখন কটা বাজে?", ta: "மறந்துவிட்டேன், இப்போது மணி என்ன?", te: "మర్చిపోయాను, ఇప్పుడు ఎన్ని గంటలు అయింది?",
    kn: "ಮರೆತುಹೋಯಿತು, ಈಗ ಎಷ್ಟು ಗಂಟೆ?", ml: "ഞാൻ മറന്നു, ഇപ്പോൾ സമയം എത്ര ആയി?", gu: "હું ભૂલી ગયો, અત્યારે કેટલા વાગ્યા?",
    pa: "ਮੈਂ ਭੁੱਲ ਗਿਆ, ਹੁਣ ਕਿੰਨੇ ਵਜੇ ਹਨ?", or: "ମୁଁ ଭୁଲିଗଲି, ଏବେ କେତେ ବାଜିଲା?", ur: "میں بھول گیا، ابھی کتنے بجے ہیں؟",
    ar: "نسيت، كم الساعة الآن عندي؟", he: "שכחתי, מה השעה אצלי עכשיו?", de: "Wie spät ist es bei mir?", ja: "今の時間帯って朝？夜？",
    es: "¿Qué hora es donde estoy?", fr: "Quelle heure est-il chez moi ?", pt: "Que horas são aqui?", ru: "Который час у меня?",
    zh: "我这里现在几点了？", id: "Sekarang jam berapa di sini?", hinglish: "abhi kitne baje hain?",
  };
  it.each(Object.entries(ASKS))("%s: a direct question is recognised", (_k, q) => expect(asksAboutTime(q)).toBe(true));
  it("ordinary messages are not (incl. Arabic 'any time', 'tonight', 'no time')", () => {
    for (const t of ["أنا هنا إذا احتجتني في أي وقت.", "I don't have time for this", "We are celebrating tonight", "How was your day?", "আজ রাতে ঘুম আসছে না", "", null])
      expect([t, asksAboutTime(t)]).toEqual([t, false]);
  });
  it("asked ⇒ the instruction tells the model to ANSWER from the clock, even off-rhythm", () => {
    const s = timeInstruction({ hour: 12, minute: 23 }, false, true);
    expect(s).toContain("12:23 PM");
    expect(s).toContain("afternoon");
    expect(s).toContain("answer that from this");
    expect(s).toContain("carry on exactly as you normally would");
    expect(s).not.toContain("Do NOT mention");
  });
  it("not asked ⇒ exactly the #211 behaviour (unchanged)", () => {
    expect(timeInstruction({ hour: 3, minute: 50 }, false, false)).toBe(timeInstruction({ hour: 3, minute: 50 }, false));
    expect(timeInstruction(null, true, true)).toContain("do NOT know");
  });
  it("the route passes the latest message", () => {
    expect(ROUTE).toContain("timeInstruction(clientLocalTime(body), nameAllowed, asksAboutTime(lastUserMsg))");
  });
});
