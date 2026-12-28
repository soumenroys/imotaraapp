// #344 ⑤ (WA ESHB 2225, owner 28 Dec 2026): under 18 — no come-back prompts, breaks are good, no romance.
import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { minorLimitsLine } from "@/lib/imotara/minorLimits";

const ON = { IMOTARA_REPLY_MINOR_LIMITS: "on" };
const read = (f: string) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

describe("#344 ⑤ under 18", () => {
  it("prompt line: switch off or adult ⇒ unchanged; under 18 ⇒ the three limits", () => {
    expect(minorLimitsLine("13_17", {})).toBe("");
    expect(minorLimitsLine("25_34", ON)).toBe("");
    expect(minorLimitsLine(undefined, ON)).toBe("");
    const l = minorLimitsLine("13_17", ON);
    expect(l).toMatch(/Do not invite them to come back/);
    expect(l).toMatch(/Ignore the continuation encouragement above/);
    expect(l).toMatch(/Never discourage a break/);
    expect(l).toMatch(/never play a girlfriend, boyfriend, crush or partner/);
    expect(minorLimitsLine("under_13", ON)).toBe(l);
    expect(l).not.toMatch(/\bAI\b|chatbot|\bbot\b/);
  });
  it("is in the final block of both prompt paths", () => {
    const route = read("app/api/chat-reply/route.ts");
    expect(route.match(/minorLimitsLine\(body\?\.userAge\),/g)?.length).toBe(2);
    expect(route).toMatch(/eatingSafetyLine\(isEatingRisk\),\s*\n\s*\/\/ #344 ⑤[^\n]*\n\s*minorLimitsLine\(body\?\.userAge\),\s*\n\s*varietyOn/);
  });
  it("server push nudge skips under 18 (and a failed age lookup sends nothing)", () => {
    const cron = read("app/api/push/cron/route.ts");
    expect(cron).toMatch(/\.eq\("key", "user_age_tone"\)/);
    expect(cron).toMatch(/if \(ageRes\.error\)[\s\S]{0,200}status: 500/);
    expect(cron).toMatch(/if \(under18Set\.has\(row\.user_id\)\) return;/);
  });
  it("website: no invite card and no browser-notification setting under 18", () => {
    expect(read("app/chat/page.tsx")).toMatch(/localDay\(Date\.now\(\)\)\)\) return;\s*\n\s*\/\/ #344 ⑤[^\n]*\n\s*if \(isUnder18\(getImotaraProfile\(\)\?\.user\?\.ageRange\)\) return;\s*\n\s*try \{/);
    expect(read("app/settings/page.tsx")).toMatch(/"PushManager" in window && !isUnder18\(getImotaraProfile\(\)\?\.user\?\.ageRange\) &&/);
  });
});
