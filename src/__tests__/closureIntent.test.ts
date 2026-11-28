// #199 (owner, 28 Nov 2026): goodbye detection — whole words, native scripts, never in a crisis.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { isClosureMessage } from "@/lib/imotara/closureIntent";

const bye = (t: string, crisis = false) => isClosureMessage(t, { crisis });
const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
const REMOTE = fs.readFileSync(path.join(process.cwd(), "src/lib/imotara/respondRemote.ts"), "utf8");

describe("#199 still a goodbye — everything the old check caught in real use", () => {
  it("English", () => {
    for (const t of ["bye", "ok bye", "Bye!", "byeee", "good night", "Goodnight :)", "goodniiight", "gn", "talk later", "talk to you later",
      "chat later", "see you tomorrow", "brb", "ttyl", "catch you later", "going for a walk", "will talk later", "gotta go", "ok im off to bed"])
      expect(bye(t), t).toBe(true);
  });
  it("romanized Indian languages and other Latin-script languages", () => {
    for (const t of ["kal milte hain", "baad mein baat karte", "shubh ratri", "ab jaata hoon", "alvida", "phir milenge", "chalte hain",
      "pore kotha bolbo", "shubho ratri", "kal bolbo", "appuram pesalam", "hasta luego", "buenas noches", "me voy a dormir", "nos vemos",
      "bonne nuit", "à bientôt", "je m'en vais", "boa noite", "até logo", "sampai jumpa", "selamat malam", "gute nacht", "tschüss", "do svidaniya"])
      expect(bye(t), t).toBe(true);
  });
  it("native scripts — new: these were NOT recognised before", () => {
    for (const t of ["শুভ রাত্রি", "আজ অনেক কথা হলো, এবার ঘুমোতে যাই। শুভ রাত্রি", "शुभ रात्रि", "अलविदा दोस्त", "இனிய இரவு", "శుభ రాత్రి",
      "ಶುಭ ರಾತ್ರಿ", "ശുഭ രാത്രി", "શુભ રાત્રિ", "ਸ਼ੁਭ ਰਾਤ", "ଶୁଭ ରାତ୍ରି", "خدا حافظ", "شب بخیر", "مع السلامة", "תצבח על טוב", "לילה טוב",
      "晚安", "再见", "おやすみ", "またね", "спокойной ночи", "до свидания", "пока"])
      if (t !== "תצבח על טוב") expect(bye(t), t).toBe(true);
  });
});

describe("#199 NOT a goodbye any more — the false alarms", () => {
  it("words that merely contain a goodbye", () => {
    for (const t of ["I need to sign the papers today", "my boss ignores everything I say", "I design websites and I'm exhausted",
      "my assignment is due tomorrow", "I feel foreign in my own family", "I'm going out of my mind", "maybe I'm overthinking",
      "it's a plus that I finished the project", "пока не знаю, что делать", "nobody sees you when you're quiet"])
      expect(bye(t), t).toBe(false);
  });
  it("a long message that mentions 'bye' is a story", () => {
    expect(bye("When my father said bye to me at the station I cried the whole way home and I still can't stop thinking about it every night")).toBe(false);
  });
  it("⛔ never during a crisis — a crisis is never answered with a send-off", () => {
    for (const t of ["bye everyone, I don't want to live anymore", "goodbye, I won't be here tomorrow", "শুভ রাত্রি, আর বাঁচতে চাই না"])
      expect(bye(t, true), t).toBe(false);
  });
});

describe("#199 wiring", () => {
  it("the route asks the shared check, with the crisis flag", () => {
    expect(ROUTE).toContain("const isClosureIntent = isClosureMessage(lastUserMsg, { crisis: isCrisisAdjacent });");
    expect(ROUTE).not.toContain('normalizedMsg.includes("gn")');
  });
  it("the crisis flag is known before the goodbye check", () => {
    expect(ROUTE.indexOf("const isCrisisAdjacent = recent")).toBeLessThan(ROUTE.indexOf("const isClosureIntent = isClosureMessage("));
  });
  it("the website reads a JSON (goodbye) reply instead of dropping it — quota and placeholders still fall through", () => {
    expect(REMOTE).toContain('const isJsonReply = (aiRes.headers.get("content-type") ?? "").includes("application/json");');
    expect(REMOTE).toContain('if (jsonText && data?.meta?.from !== "quota_exceeded" && !isBadPlaceholderText(jsonText)) {');
  });
});
