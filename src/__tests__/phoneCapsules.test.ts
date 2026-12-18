// Owner 18 Dec 2026 ("do all of A–G, phone browsers first"): on a phone the chat shows at most ONE card
// (welcome back › check-in invite › survey), none on the first day, folded away while writing and done once
// sent; the two English greetings not at all; everything else behind a 🔔; every ⋮ has Hide forever.
import { describe, it, expect, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
    CAPSULE_OFF_KEY,
    PHONE_CHAT_CAPSULES,
    phoneBellItems,
    phoneChatWinner,
    phonePlaceOf,
    readCapsulesOff,
    writeCapsuleOff,
} from "@/lib/imotara/sideCapsules";

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const ALL = ["differentTip", "dailyCheckin", "returnGreeting", "trialCountdown", "milestoneLoop", "collectivePulse",
    "sessionGreeting", "appHandoff", "checkinInvite", "exitQuestion", "feelingHint", "shareLine", "moodGlimpse",
    "weeklyRecap", "companionInsight", "openLoop", "discovery", "welcomeBack", "toneReflection", "growNudge"];

describe("phone places (A · D · E)", () => {
    it("three cards may show in the chat, two greetings never, the rest go behind the 🔔", () => {
        const by = (p: string) => ALL.filter((n) => phonePlaceOf(n) === p).sort();
        expect(by("chat")).toEqual(["checkinInvite", "exitQuestion", "welcomeBack"]);
        expect(by("none")).toEqual(["returnGreeting", "sessionGreeting"]);
        expect(by("bell").length).toBe(15);
        expect(PHONE_CHAT_CAPSULES[0]).toBe("welcomeBack");
    });
});

describe("the one phone card", () => {
    const all = new Set(["welcomeBack", "checkinInvite", "exitQuestion", "discovery"]);
    it("C — none on the first day", () => {
        expect(phoneChatWinner({ present: all, gone: new Set(), pastFirstDay: false })).toBeNull();
    });
    it("A — welcome back › invite › survey, one at a time", () => {
        expect(phoneChatWinner({ present: all, gone: new Set(), pastFirstDay: true })).toBe("welcomeBack");
        expect(phoneChatWinner({ present: all, gone: new Set(["welcomeBack"]), pastFirstDay: true })).toBe("checkinInvite");
        expect(phoneChatWinner({ present: all, gone: new Set(["welcomeBack", "checkinInvite"]), pastFirstDay: true })).toBe("exitQuestion");
        expect(phoneChatWinner({ present: new Set(["discovery"]), gone: new Set(), pastFirstDay: true })).toBeNull();
    });
    it("E — the 🔔 holds the rest, minus what was hidden", () => {
        expect(phoneBellItems(new Set(["discovery", "welcomeBack", "growNudge", "returnGreeting"]), new Set(["growNudge"]))).toEqual(["discovery"]);
    });
});

describe("G — Hide forever is remembered", () => {
    beforeEach(() => {
        const store = new Map<string, string>();
        (globalThis as unknown as { localStorage: Storage }).localStorage = {
            getItem: (k: string) => store.get(k) ?? null,
            setItem: (k: string, v: string) => void store.set(k, v),
            removeItem: (k: string) => void store.delete(k),
            clear: () => store.clear(),
            key: () => null,
            length: 0,
        } as Storage;
    });
    it("stores each name once", () => {
        expect(readCapsulesOff()).toEqual([]);
        writeCapsuleOff("discovery");
        writeCapsuleOff("discovery");
        writeCapsuleOff("openLoop");
        expect(readCapsulesOff()).toEqual(["discovery", "openLoop"]);
        expect(localStorage.getItem(CAPSULE_OFF_KEY)).toBe('["discovery","openLoop"]');
    });
    it("a broken value reads as nothing hidden", () => {
        localStorage.setItem(CAPSULE_OFF_KEY, "{oops");
        expect(readCapsulesOff()).toEqual([]);
    });
});

describe("wiring", () => {
    const page = src("src/app/chat/page.tsx");
    const slot = src("src/components/imotara/SideSlot.tsx");
    const hub = src("src/components/imotara/CapsuleHub.tsx");
    it("the page provides the hub and the 🔔 sits in the top bar", () => {
        expect(page).toContain("<CapsuleHubContext.Provider value={capsuleHub.value}>");
        expect(page).toContain("</CapsuleHubContext.Provider>");
        const header = page.slice(page.indexOf('<header className="relative z-40'), page.indexOf("</header>"));
        expect(header).toContain("<CapsuleBell hub={capsuleHub} />");
    });
    it("C — the invite and the survey wait for day 2 on phones (before they are marked seen)", () => {
        expect(page).toMatch(/if \(quotaHit \|\| inviteOfferedRef\.current\) return;\n[^\n]*\n\s*if \(isPhoneNow\(\) && !isPastFirstDay\(firstVisitDay\(\), localDay\(Date\.now\(\)\)\)\) return;/);
        expect(page).toMatch(/if \(!seen && isPhoneNow\(\) && !isPastFirstDay\(firstVisitDay\(\), localDay\(Date\.now\(\)\)\)\) return;/);
    });
    it("B — folds away while writing; the shown card is done once sent", () => {
        expect(page).toMatch(/drafting: draft\.trim\(\)\.length > 0/);
        expect(page).toMatch(/if \(text\.length > 2000\) return;[^\n]*\n\s*capsuleHub\.noteSend\(\);/);
        expect(slot).toMatch(/if \(hub\.winner !== name \|\| hub\.drafting\) return null;/);
    });
    it("D — the English greetings never take the banner place on phones", () => {
        expect(page).toMatch(/showReturnGreeting && returnGreetingShow && !isPhone\) return "returnGreeting"/);
        expect(page).toMatch(/if \(sessionGreeting && !isPhone\) return "sessionGreeting"/);
    });
    it("E — everything else is drawn into the 🔔 sheet; an empty bell is not shown", () => {
        expect(slot).toMatch(/createPortal\([\s\S]{0,700}hub\.bellTarget,/);
        expect(hub).toMatch(/\{n > 0 && <button/);
    });
    it("G — every ⋮ offers Hide for now · Hide forever · Cancel in the person's language", () => {
        expect(hub).toMatch(/s\.hideForNow[\s\S]{0,400}s\.hideForever[\s\S]{0,300}s\.cancel/);
        expect(slot).toMatch(/\{menu && <div className="absolute end-1 top-1\.5">\{menuEl\}<\/div>\}[\s\S]{0,40}hub\.bellTarget/); // never two ⋮
        expect(slot).toMatch(/const gone = hiddenLocal \|\| Boolean\(hub\?\.gone\.has\(name\)\)/);
    });
    it("F — the tips and the 'keeps coming up' card are no longer English-only", () => {
        expect(page).not.toMatch(/"Your mood over time — see your emotional patterns in"/);
        expect(page).not.toMatch(/Explore Connect →/);
        expect(page).toMatch(/capsuleUi\.tipTrends/);
        expect(src("src/components/imotara/OpenLoopCard.tsx")).not.toMatch(/I&apos;ve noticed|Open a thread for this/);
        // the daily check-in, Grow and the app line too (they sit in the 🔔 on phones)
        for (const k of ["checkinAsk", "growLine", "growLink", "handoffLine", "checkinSay"]) expect(page, k).toContain(`capsuleUi.${k}`);
        expect(page).not.toMatch(/How are you right now\?<\/span>|opening up — would a short reflection help|Feeling \$\{label\.toLowerCase\(\)\} today/);
    });
    it("⛔ the crisis card is never a capsule", () => {
        expect(page).not.toMatch(/<SideSlot[^>]*>\{crisisCard/);
    });
});
