// #344 (owner 28 Dec 2026, mock-up A; Washington ESHB 2225 from 1 Jan 2027): a quiet grey line in the
// chat — "ⓘ Just so you know: Imotara isn't a person. …" (option B, 29 Dec) — at the start of each visit and again after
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
        // Owner 29 Dec (option B): names the companion AND says it is not a person + made of software (the law asks for both).
        expect(softwareNoticeText("en")).toBe("Just so you know: Imotara isn't a person. It's a companion made of software, built with care to listen to you.");
        for (const [k, v] of Object.entries(SOFTWARE_NOTICE_BY_LANG)) {
            expect([k, v.includes("{name}"), /\bAI\b|bot|chatbot/i.test(v)]).toEqual([k, true, false]);
        }
        expect(softwareNoticeText("bn-IN")).toBe("জানিয়ে রাখি: ইমোতারা মানুষ নয় — যত্ন নিয়ে তৈরি একটি সফটওয়্যার সঙ্গী, শোনার জন্যই।");
        expect(softwareNoticeText("xx")).toBe("Just so you know: Imotara isn't a person. It's a companion made of software, built with care to listen to you.");
    });

    it("every language still states BOTH legal facts: not a person + made of software (WA ESHB 2225)", () => {
        const notPerson: Record<string, RegExp> = {
            en: /isn't a person/, hi: /इंसान नहीं/, mr: /माणूस नाही/, bn: /মানুষ নয়/, ta: /மனிதர் அல்ல/, te: /మనిషి కాదు/,
            kn: /ಮನುಷ್ಯರಲ್ಲ/, ml: /മനുഷ്യനല്ല/, gu: /માણસ નથી/, pa: /ਇਨਸਾਨ ਨਹੀਂ/, or: /ମଣିଷ ନୁହେଁ/, he: /לא בן אדם/,
            ar: /ليس إنسانًا/, de: /kein Mensch/, ja: /人間ではありません/, ur: /انسان نہیں/, es: /no es una persona/,
            fr: /n'est pas une personne/, pt: /não é uma pessoa/, ru: /не человек/, zh: /不是真人/, id: /bukan manusia/,
        };
        const software: Record<string, RegExp> = {
            en: /software/, hi: /सॉफ़्टवेयर/, mr: /सॉफ्टवेअर/, bn: /সফটওয়্যার/, ta: /மென்பொருள்/, te: /సాఫ్ట్‌వేర్/,
            kn: /ಸಾಫ್ಟ್‌ವೇರ್/, ml: /സോഫ്റ്റ്‌വെയർ/, gu: /સોફ્ટવેર/, pa: /ਸਾਫ਼ਟਵੇਅਰ/, or: /ସଫ୍ଟୱେୟାର/, he: /תוכנה/,
            ar: /البرمجيات/, de: /Software/, ja: /ソフトウェア/, ur: /سافٹ ویئر/, es: /software/, fr: /logiciel/,
            pt: /software/, ru: /программа/, zh: /软件/, id: /perangkat lunak/,
        };
        for (const [k, v] of Object.entries(SOFTWARE_NOTICE_BY_LANG)) {
            expect([k, notPerson[k]?.test(v), software[k]?.test(v)]).toEqual([k, true, true]);
        }
    });

    it("a renamed companion is named; 'Imotara' or no name keeps the brand", () => {
        expect(softwareNoticeText("en", "Asha")).toBe("Just so you know: Asha isn't a person. It's a companion made of software, built with care to listen to you.");
        expect(softwareNoticeText("hi", "  Asha ")).toBe("बस इतना बता दें: Asha इंसान नहीं है — यह ध्यान से बनाया गया एक सॉफ़्टवेयर साथी है, सुनने के लिए।");
        expect(softwareNoticeText("hi", "Imotara")).toBe("बस इतना बता दें: इमोतारा इंसान नहीं है — यह ध्यान से बनाया गया एक सॉफ़्टवेयर साथी है, सुनने के लिए।");
        expect(softwareNoticeText("de", null)).toBe("Kurz zur Info: Imotara ist kein Mensch, sondern ein Begleiter aus Software – mit Sorgfalt gemacht, um zuzuhören.");
    });

    it("timing: start of a visit, after a quiet gap, and at least every 3 h (1 h for 13–17)", () => {
        expect(NEW_INTERACTION_GAP_MS).toBe(30 * MIN);
        expect(ADULT_REPEAT_MS).toBe(180 * MIN);
        expect(MINOR_REPEAT_MS).toBe(60 * MIN);
        // a message every 10 minutes for 4 hours
        const steady = Array.from({ length: 25 }, (_, i) => i * 10 * MIN);
        expect(at(softwareNoticeBefore(steady, false))).toEqual([0, 18]);
        expect(at(softwareNoticeBefore(steady, true))).toEqual([0, 6, 12, 18, 24]);
        // a new visit after 45 quiet minutes gets the line again — and #370 (owner 31 Dec 2026, "Minimum"):
        // the older visit's line is no longer drawn
        expect(at(softwareNoticeBefore([0, 5 * MIN, 50 * MIN, 52 * MIN], false))).toEqual([2]);
        // three visits (the screenshot of 31 Dec): only the latest visit carries the line
        expect(at(softwareNoticeBefore([0, 2 * 3600_000, 5 * 3600_000], false))).toEqual([2]);
        // inside the current visit the 3-hour repeat still applies
        const old = [0, 5 * MIN];
        const now = Array.from({ length: 25 }, (_, i) => 10 * 3600_000 + i * 10 * MIN);
        expect(at(softwareNoticeBefore([...old, ...now], false))).toEqual([2, 20]);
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
