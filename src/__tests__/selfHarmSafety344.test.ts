// #344 (WA ESHB 2225 §5): the no-methods rule the /crisis-protocol page promises, and the eating line (#344 ④).
import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { eatingSafetyLine, noMethodsLine } from "@/lib/imotara/selfHarmSafety";

const ON = { IMOTARA_REPLY_NO_METHODS: "on" };
const route = fs.readFileSync(path.join(__dirname, "../app/api/chat-reply/route.ts"), "utf8");

describe("#344 no-methods + eating safety lines", () => {
  it("switch off ⇒ prompt unchanged", () => {
    expect(noMethodsLine({})).toBe("");
    expect(eatingSafetyLine(true, {})).toBe("");
  });
  it("on ⇒ no methods even in a game; eating line only on eating risk", () => {
    expect(noMethodsLine(ON)).toMatch(/never describe, suggest, compare or rate ways/);
    expect(noMethodsLine(ON)).toMatch(/fasting or purging tips, calorie limits/);
    expect(noMethodsLine(ON)).toMatch(/game or role-play/);
    expect(eatingSafetyLine(false, ON)).toBe("");
    expect(eatingSafetyLine(true, ON)).toMatch(/never praise eating less/);
    expect(`${noMethodsLine(ON)} ${eatingSafetyLine(true, ON)}`).not.toMatch(/\bAI\b|chatbot|\bbot\b/);
  });
  it("is in the final block of BOTH prompt paths, after the crisis reminder", () => {
    expect(route).toMatch(/safetyEndReminders\(\{[^}]*\}, "full"\),\s*\n\s*\/\/[^\n]*\n\s*honestIdentityLine\([^)]*\),\s*\n\s*\/\/[^\n]*\n\s*noMethodsLine\(\),\s*\n\s*eatingSafetyLine\(isEatingRisk\),/);
    expect(route).toMatch(/safetyEndReminders\(\{[^}]*\}, "brief"\),\s*\n\s*\/\/[^\n]*\n\s*honestIdentityLine\([^)]*\),\s*\n\s*noMethodsLine\(\),\s*\n\s*eatingSafetyLine\(isEatingRisk\),/);
    expect(route).toMatch(/const isEatingRisk = recent[\s\S]{0,120}isEatingDisorderRisk\(m\.content\)/);
  });
});
