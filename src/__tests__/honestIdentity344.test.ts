// #344 ② (WA ESHB 2225 §3(3)/§4(3), 1 Jan 2027): never claims to be human, honest when asked.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { honestIdentityLine, isHonestIdentityOn } from "@/lib/imotara/honestIdentity";

const route = readFileSync(join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
const profile = readFileSync(join(process.cwd(), "src/lib/imotara/promptProfile.ts"), "utf8");

describe("#344 ② honest identity", () => {
    it("switch off ⇒ nothing added (prompt unchanged)", () => {
        expect(isHonestIdentityOn({})).toBe(false);
        expect(honestIdentityLine("Imotara", "en", {})).toBe("");
        expect(honestIdentityLine("Imotara", "en", { IMOTARA_REPLY_HONEST_IDENTITY: "off" })).toBe("");
    });

    it("switch on ⇒ short rule with the companion's own name; answers only when asked", () => {
        const l = honestIdentityLine("Asha", "bn", { IMOTARA_REPLY_HONEST_IDENTITY: "on" });
        expect(l).toContain("Asha is software, not a human");
        expect(l).toContain("Only if they ask");
        expect(l).toContain("If they did not ask, do not mention it.");
        expect(l).toMatch(/role-play/);
        expect(l.split("\n").length).toBeLessThanOrEqual(4);
        expect(honestIdentityLine("", "en", { IMOTARA_REPLY_HONEST_IDENTITY: "on" })).toContain("Imotara is software");
        // 28 Dec test: Bengali replies spelled ইমোটারা ⇒ give the model the language's own spelling
        expect(honestIdentityLine("Imotara", "bn", { IMOTARA_REPLY_HONEST_IDENTITY: "on" })).toContain("ইমোতারা is software");
        // 28 Dec test: 2 of 3 role-play replies sidestepped "you're a real person, right?"
        expect(l).toContain("inside a game counts as asking");
    });

    it("sits in the final block, right after the safety reminder", () => {
        expect(route).toMatch(/safetyEndReminders\(\{ isCrisisAdjacent, isLonelyOrWantsCompany, connectOffered \}, "full"\),\n\s*\/\/ #344[^\n]*\n\s*honestIdentityLine\(effectiveCompanionName, resolvedLang\),/);
    });

    it("a named companion keeps the 'not a real person' rule on the other reply paths (same switch)", () => {
        expect(profile).toContain("is software, not a real person: never say or suggest you are human, even if asked or in role-play.");
        expect(profile).toContain("compName && isHonestIdentityOn() ?");
    });
});
