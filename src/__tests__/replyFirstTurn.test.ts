// replyFirstTurn (owner 25 Dec 2026): short message about what happened ≠ hello; neutral words while gender unknown.
import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { CASUAL_CHAT_RULE_FIXED, FIRST_TURN_FINAL_LINE, firstTurnFixOk, genderNeutralLine, genderNeutralOk } from "@/lib/imotara/replyFirstTurn";

const route = fs.readFileSync(path.join(__dirname, "../app/api/chat-reply/route.ts"), "utf8");

describe("switches + language gate", () => {
  it("off by default", () => {
    expect(firstTurnFixOk("he", {})).toBe(false);
    expect(genderNeutralOk("pt", {})).toBe(false);
  });
  it("on ⇒ only listed languages", () => {
    const env = { IMOTARA_REPLY_FIRST_TURN: "on", IMOTARA_REPLY_GENDER_NEUTRAL: "on", IMOTARA_REPLY_QUALITY_LANGS: "en,he,pt" };
    expect(firstTurnFixOk("he", env)).toBe(true);
    expect(firstTurnFixOk("ta", env)).toBe(false);
    expect(genderNeutralOk("pt", env)).toBe(true);
    expect(genderNeutralOk("gu", env)).toBe(false);
  });
});

describe("the lines", () => {
  it("the new short-message rule keeps a real hello short but never answers news with only a hello", () => {
    expect(CASUAL_CHAT_RULE_FIXED).toMatch(/only a greeting/);
    expect(CASUAL_CHAT_RULE_FIXED).toMatch(/1 sentence/);
    expect(CASUAL_CHAT_RULE_FIXED).toMatch(/Never answer it with only a hello/);
    expect(CASUAL_CHAT_RULE_FIXED).not.toMatch(/there is no situation yet/);
    expect(FIRST_TURN_FINAL_LINE).toMatch(/never only a greeting/);
  });
  it.each(["hi", "mr", "pa", "ur", "gu", "fr", "es", "pt", "ru"])("%s has a neutral example", (l) => {
    expect(genderNeutralLine(l)).toMatch(/^THEIR GENDER IS NOT KNOWN YET/);
  });
  it.each(["en", "bn", "ta", "te", "kn", "ml", "or", "zh", "ja", "id", "de", "ar", "he"])("%s: no line (hides gender, or ar/he where neutral = slash forms)", (l) => {
    expect(genderNeutralLine(l)).toBe("");
  });
});

describe("route wiring — everything behind the switches", () => {
  it("mood phrases end casual mode only under the switch", () => {
    expect(route).toContain("!(firstTurnFix && moodPhrase(lastUserMsg, firstTurnLang));");
    expect(route).toContain("const firstTurnFix = firstTurnFixOk(firstTurnLang);");
  });
  it("the old casual rule stays for switch off", () => {
    expect(route).toContain("const casualChatRule = isLightCasual && firstTurnFix\n      ? [CASUAL_CHAT_RULE_FIXED");
    expect(route).toContain('"CASUAL CHAT MODE: The user\'s message is a simple greeting or light opener — NOT an emotional signal."');
  });
  it("final-check lines sit before \"Now write\", neutral line only when gender unknown and not in a crisis", () => {
    const a = route.indexOf("isLightCasual && firstTurnFix ? FIRST_TURN_FINAL_LINE");
    const b = route.indexOf('genderNeutralOk(resolvedLang) && !isCrisisAdjacent && ug !== "female" && ug !== "male" && !userGenderLine(resolvedLang, userTextsAll)');
    const tail = route.indexOf("      knowTail,\n      firstTail,\n");
    const now = route.indexOf('"Now write " + effectiveCompanionName');
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(tail).toBeGreaterThan(0);
    expect(now).toBeGreaterThan(tail);
    expect(now - tail).toBeLessThan(60);
  });
});
