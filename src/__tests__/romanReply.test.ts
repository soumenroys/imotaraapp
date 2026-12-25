import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { romanLangForEnglishApp, roman2LevelLine, roman2FinalCheck, ROMAN2_EXAMPLES } from "@/lib/imotara/romanReply";

const ON = { IMOTARA_REPLY_ROMAN2: "on" };
const ROUTE_SRC = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");

describe("app set to English + romanised Bengali / Hindi (IMOTARA_REPLY_ROMAN2)", () => {
  it("clear Banglish / Hinglish is caught", () => {
    expect(romanLangForEnglishApp("ami aaj khub tired, kichui bhalo lagche na", ON)).toBe("bn");
    expect(romanLangForEnglishApp("office e boss sobar samne bokechhe, khub kharap legeche", ON)).toBe("bn");
    expect(romanLangForEnglishApp("ki korbo bujhte parchi na, kal abar jete hobe", ON)).toBe("bn");
    expect(romanLangForEnglishApp("aaj bahut thaka hua hoon, kuch accha nahi lag raha", ON)).toBe("hi");
    expect(romanLangForEnglishApp("office mein boss ne sabke saamne daanta, bahut bura laga", ON)).toBe("hi");
    expect(romanLangForEnglishApp("samajh nahi aa raha kya karun, kal phir jaana hai", ON)).toBe("hi");
  });
  it("plain English is never caught", () => {
    for (const m of [
      "I'm so tired today and nothing feels good",
      "My boss shouted at me in front of everyone",
      "the main problem is my mother, she never listens",
      "hi there, how are you doing",
      "I feel really low today yaar",
      "Can you help me sleep better tonight?",
      "kal is my exam and I haven't studied anything",
      "mon to fri I work long hours, khub tired",
      "ok",
      "I am fine thanks",
      "Kya? I don't understand what you mean",
    ]) expect([m, romanLangForEnglishApp(m, ON)]).toEqual([m, null]);
  });
  it("switch off ⇒ nothing is caught", () => {
    expect(romanLangForEnglishApp("ami aaj khub tired, kichui bhalo lagche na", {})).toBe(null);
  });
  it("Bengali script or Devanagari is not this path", () => {
    expect(romanLangForEnglishApp("আমি আজ খুব ক্লান্ত", ON)).toBe(null);
    expect(romanLangForEnglishApp("आज बहुत थका हूँ", ON)).toBe(null);
  });
});

describe("romanised reply rules", () => {
  it("Bengali starts with tumi; mirrors tui only when the person uses it", () => {
    expect(roman2LevelLine("bn", ["ami aaj khub tired"])).toContain("tumi all through");
    expect(roman2LevelLine("bn", ["tui bol to ki korbo"])).toContain("mirror it");
  });
  it("Hindi starts with tum; mirrors tu / aap", () => {
    expect(roman2LevelLine("hi", ["aaj bahut thaka hoon"])).toContain("tum all through");
    expect(roman2LevelLine("hi", ["aap batao kya karun"])).toContain("aap");
    expect(roman2LevelLine("hi", ["tu bata yaar"])).toContain("person uses tu");
  });
  it("no example opens with 'I understand' any more; all plain ASCII", () => {
    for (const ex of Object.values(ROMAN2_EXAMPLES)) {
      expect(ex).not.toMatch(/samajh sakta|bujhchi|bujhte parchi|purinjuk|artha maad|manasilayi|bujhuchi/i);
      expect(ex.replace(/'[^']*'/, "")).toBeTruthy();
      expect(/^[\x00-\x7F]*$/.test(ex.match(/'([^']*)'/)?.[1] ?? "")).toBe(true);
    }
  });
  it("examples are not about the test topics (boss / office / exams) — 25 Dec: one was copied word for word", () => {
    for (const ex of Object.values(ROMAN2_EXAMPLES)) expect(ex).not.toMatch(/boss|office|daant|bokle|exam|saamne|samne/i);
  });
  it("the final check bans the 'I understand' opener and names the level", () => {
    const f = roman2FinalCheck("Bengali", "bn", ["ami khub tired"]);
    expect(f).toContain("I understand");
    expect(f).toContain("tumi");
    expect(f).toContain("THIS chat");
  });
  it("route: switch off keeps the old prompt lines; on adds the new ones; not in crisis", () => {
    expect(ROUTE_SRC).toContain('"Keep it 1-2 sentences. Be human, warm, not generic. Always finish your last sentence completely."');
    expect(ROUTE_SRC).toContain("roman2 && !isCrisisAdjacent ? roman2FinalCheck(romanizedLangName, romanLang, userTextsAll)");
    expect(ROUTE_SRC).toContain('const romanEnLang = !resolvedLang || resolvedLang === "en" ? romanLangForEnglishApp(String(lastUserMsg)) : null;');
  });
});
