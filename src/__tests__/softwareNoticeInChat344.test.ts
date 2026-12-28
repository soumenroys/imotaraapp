// #344 (owner 28 Dec 2026, mock-up A; Washington ESHB 2225 from 1 Jan 2027): a quiet grey line in the
// chat — "ⓘ Imotara is software, not a person." — at the start of each visit and again after
// 3 hours of continued chat (1 hour if the person said 13–17). Replaces the 6 Nov "welcome only" choice.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CONSENT_COPY_BY_LANG } from "@/lib/legal/consentCopy";
import {
    ADULT_REPEAT_MS, MINOR_REPEAT_MS, NEW_INTERACTION_GAP_MS, SOFTWARE_NOTICE_BY_LANG,
    isMinorAgeRange, softwareNoticeBefore, softwareNoticeText,
} from "@/lib/legal/softwareNotice";
import { readMobileFile } from "./helpers/siblingRepo";

const MIN = 60 * 1000;
const at = (s: Set<number>) => [...s].sort((a, b) => a - b);

describe("#344 software line in the chat", () => {
    it("says it in all 22 languages, never 'AI', never 'bot'", () => {
        expect(Object.keys(SOFTWARE_NOTICE_BY_LANG).sort()).toEqual(Object.keys(CONSENT_COPY_BY_LANG).sort());
        // Owner 28 Dec: names the companion AND says it is software (the law asks for both).
        expect(softwareNoticeText("en")).toBe("Imotara is software, not a person.");
        for (const [k, v] of Object.entries(SOFTWARE_NOTICE_BY_LANG)) {
            expect([k, v.includes("{name}"), /\bAI\b|bot|chatbot/i.test(v)]).toEqual([k, true, false]);
        }
        expect(softwareNoticeText("bn-IN")).toBe("ইমোতারা একটি সফটওয়্যার, কোনো মানুষ নয়।");
        expect(softwareNoticeText("xx")).toBe("Imotara is software, not a person.");
    });

    it("a renamed companion is named; 'Imotara' or no name keeps the brand", () => {
        expect(softwareNoticeText("en", "Asha")).toBe("Asha is software, not a person.");
        expect(softwareNoticeText("hi", "  Asha ")).toBe("Asha एक सॉफ़्टवेयर है, कोई इंसान नहीं।");
        expect(softwareNoticeText("hi", "Imotara")).toBe("इमोतारा एक सॉफ़्टवेयर है, कोई इंसान नहीं।");
        expect(softwareNoticeText("de", null)).toBe("Imotara ist eine Software, kein Mensch.");
    });

    it("timing: start of a visit, after a quiet gap, and at least every 3 h (1 h for 13–17)", () => {
        expect(NEW_INTERACTION_GAP_MS).toBe(30 * MIN);
        expect(ADULT_REPEAT_MS).toBe(180 * MIN);
        expect(MINOR_REPEAT_MS).toBe(60 * MIN);
        // a message every 10 minutes for 4 hours
        const steady = Array.from({ length: 25 }, (_, i) => i * 10 * MIN);
        expect(at(softwareNoticeBefore(steady, false))).toEqual([0, 18]);
        expect(at(softwareNoticeBefore(steady, true))).toEqual([0, 6, 12, 18, 24]);
        // a new visit after 45 quiet minutes gets the line again
        expect(at(softwareNoticeBefore([0, 5 * MIN, 50 * MIN, 52 * MIN], false))).toEqual([0, 2]);
        expect(at(softwareNoticeBefore([], false))).toEqual([]);
    });

    it("13–17 (and under 13) is the hourly rhythm; unknown/adult is 3-hourly", () => {
        expect(isMinorAgeRange("13_17")).toBe(true);
        expect(isMinorAgeRange("under_13")).toBe(true);
        for (const a of [undefined, null, "", "prefer_not", "18_24", "25_34"]) expect(isMinorAgeRange(a)).toBe(false);
    });

    it("the website chat draws it above the marked messages", () => {
        const page = readFileSync(join(process.cwd(), "src/app/chat/page.tsx"), "utf8");
        expect(page).toContain(".map((m, mi, arr) => withSoftwareNotice(m.id, mi, arr, softwareNoticeLang, softwareNoticeLine, softwareNoticeMinor,");
        expect(page).toContain('data-testid="software-notice"');
        expect(page).toContain("softwareNoticeText(softwareNoticeLang, companionDisplayName)");
        expect(page).toMatch(/isMinorAgeRange\(getImotaraProfile\(\)\?\.user\?\.ageRange\)/);
    });

    const mobile = readMobileFile("src/lib/legal/softwareNotice.ts");
    (mobile ? it : it.skip)("the app has the identical helper (same words, same timing)", () => {
        expect(mobile).toBe(readFileSync(join(process.cwd(), "src/lib/legal/softwareNotice.ts"), "utf8"));
    });
});
