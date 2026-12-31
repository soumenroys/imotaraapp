// Owner 18 Dec 2026 (Preview 21 findings): a big status in the chat — listening / writing / about to speak /
// speaking / your turn — with a small picture, English first then the person's language; guide lines for the
// first 3 days that can be turned off; a mic on the home page; returning visitors straight to the chat.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { voicePhaseOf } from "@/components/imotara/VoiceStatusStrip";
import { guidanceOn, GUIDANCE_DAYS } from "@/lib/imotara/guidance";
import { VOICE_STATUS, getVoiceStatusStrings, type VoiceStatusStrings } from "@/lib/imotara/voiceStatusStrings";
import { shouldJumpToChat, type HomeJumpInput } from "@/lib/imotara/homeJump";
import { LANDING_VOICE_URL } from "@/components/imotara/FirstMessageBox";

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

const LANGS = ["en", "hi", "bn", "mr", "ta", "te", "gu", "kn", "ml", "pa", "or", "ur", "ar", "zh", "ja", "es", "pt", "fr", "de", "ru", "he", "id"];
const KEYS: (keyof VoiceStatusStrings)[] = ["yourTurn", "listening", "heard", "writing", "aboutToSpeak", "speaking", "gYourTurn", "gListening", "gHeard", "gWriting", "gAboutToSpeak", "gSpeaking", "hideTips", "hideForNow", "hideForever", "cancel", "moreOptions"];
// Each language's own script (Latin languages: just not empty and not the English line).
const SCRIPT: Record<string, RegExp> = {
    hi: /\p{Script=Devanagari}/u, mr: /\p{Script=Devanagari}/u, bn: /\p{Script=Bengali}/u, ta: /\p{Script=Tamil}/u,
    te: /\p{Script=Telugu}/u, gu: /\p{Script=Gujarati}/u, kn: /\p{Script=Kannada}/u, ml: /\p{Script=Malayalam}/u,
    pa: /\p{Script=Gurmukhi}/u, or: /\p{Script=Oriya}/u, ur: /\p{Script=Arabic}/u, ar: /\p{Script=Arabic}/u,
    zh: /\p{Script=Han}/u, ja: /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u, ru: /\p{Script=Cyrillic}/u, he: /\p{Script=Hebrew}/u,
};

const f = { isListening: false, voiceSpeaking: false, voiceTranscribing: false, analyzing: false, voiceMicShut: false };

describe("what the companion is doing", () => {
    it("each state of the voice turn has its own status", () => {
        expect(voicePhaseOf(f)).toBe("yourTurn");
        expect(voicePhaseOf({ ...f, isListening: true })).toBe("listening");
        expect(voicePhaseOf({ ...f, voiceTranscribing: true })).toBe("heard");
        expect(voicePhaseOf({ ...f, analyzing: true })).toBe("writing");
        expect(voicePhaseOf({ ...f, voiceMicShut: true })).toBe("aboutToSpeak");
        expect(voicePhaseOf({ ...f, voiceSpeaking: true })).toBe("speaking");
    });
    it("speaking wins over everything; writing over the mic being shut", () => {
        expect(voicePhaseOf({ isListening: true, voiceSpeaking: true, voiceTranscribing: true, analyzing: true, voiceMicShut: true })).toBe("speaking");
        expect(voicePhaseOf({ ...f, analyzing: true, voiceMicShut: true })).toBe("writing");
    });
});

describe("the status in all 22 languages", () => {
    it("every language has every line", () => {
        expect(Object.keys(VOICE_STATUS).sort()).toEqual([...LANGS].sort());
        for (const l of LANGS) for (const k of KEYS) expect(VOICE_STATUS[l]![k], `${l}.${k}`).toMatch(/\S/);
    });
    it("every line is written in that language's own script (or, for Latin languages, not left in English)", () => {
        for (const l of LANGS) {
            if (l === "en") continue;
            for (const k of KEYS) {
                const t = VOICE_STATUS[l]![k];
                if (SCRIPT[l]) expect(t, `${l}.${k}`).toMatch(SCRIPT[l]!);
                else if (k !== "hideTips") expect(t, `${l}.${k}`).not.toBe(VOICE_STATUS.en![k]);
            }
        }
    });
    it("unknown or regional codes fall back sensibly", () => {
        expect(getVoiceStatusStrings("bn-IN")).toBe(VOICE_STATUS.bn);
        expect(getVoiceStatusStrings("xx")).toBe(VOICE_STATUS.en);
        expect(getVoiceStatusStrings(null)).toBe(VOICE_STATUS.en);
    });
});

describe("guide lines: first 3 days, can be turned off", () => {
    const day = 24 * 60 * 60 * 1000;
    it("on for the first visit and the first 3 days, then off", () => {
        expect(GUIDANCE_DAYS).toBe(3);
        expect(guidanceOn(null, null, 0)).toBe(true);
        expect(guidanceOn(null, 0, 2.9 * day)).toBe(true);
        expect(guidanceOn(null, 0, 3.1 * day)).toBe(false);
    });
    it("the person's own choice wins either way", () => {
        expect(guidanceOn("0", 0, 0)).toBe(false);
        expect(guidanceOn("1", 0, 100 * day)).toBe(true);
    });
});

describe("returning visitors go straight to the chat", () => {
    const base: HomeJumpInput = {
        firstMsgSeen: "1", jumpedThisTab: null, navType: "navigate", navPathname: "/", pathname: "/",
        referrer: "", origin: "https://example.com", search: "",
    };
    it("someone who has talked before and opens imotara.com fresh ⇒ chat", () => {
        expect(shouldJumpToChat(base)).toBe(true);
        expect(shouldJumpToChat({ ...base, referrer: "https://example.test/" })).toBe(true);
    });
    it("first-timers (and search engines, which keep no storage) keep the home page", () => {
        expect(shouldJumpToChat({ ...base, firstMsgSeen: null })).toBe(false);
    });
    it("Home clicked inside the site keeps the home page", () => {
        expect(shouldJumpToChat({ ...base, referrer: "https://example.com/chat" })).toBe(false);
        expect(shouldJumpToChat({ ...base, navPathname: "/chat" })).toBe(false); // in-app navigation: referrer unchanged
    });
    it("never on reload / back, never twice in a tab, never with ?home=1", () => {
        expect(shouldJumpToChat({ ...base, navType: "reload" })).toBe(false);
        expect(shouldJumpToChat({ ...base, navType: "back_forward" })).toBe(false);
        expect(shouldJumpToChat({ ...base, jumpedThisTab: "1" })).toBe(false);
        expect(shouldJumpToChat({ ...base, search: "?home=1" })).toBe(false);
    });
});

describe("wiring", () => {
    it("home page shows the mic, which opens the chat ready for voice", () => {
        expect(LANDING_VOICE_URL).toBe("/chat?voice=1");
        expect(src("src/app/HomeClient.tsx")).toMatch(/<FirstMessageBox from="home"[^>]*\bmic\b[^>]*\bstartHere\b/);
        expect(src("src/app/HomeClient.tsx")).toMatch(/readHomeJump\(\)/);
        expect(src("src/app/chat/page.tsx")).toMatch(/get\(AUTO_MIC_PARAM\) === "1"/);
    });
    it("chat renders the strip; status language = chosen language, else the language they write in, else English", () => {
        const p = src("src/app/chat/page.tsx");
        expect(p).toMatch(/<VoiceStatusStrip/);
        expect(p).toMatch(/detectScriptLang\(lastUser\) \?\? detectLatinLang\(lastUser\) \?\? "en"/);
    });
    it("Settings has the switch", () => {
        const s = src("src/app/settings/page.tsx");
        expect(s).toMatch(/writeGuidance\(/);
        // #362: the words live in settings/en.json; the page uses the key
        expect(src("src/lib/lang/pageText/settings/en.json")).toMatch(/"showGuidance": "Show guidance"/);
        expect(s).toMatch(/\{t\.showGuidance\}/);
    });
});

// Owner 18 Dec 2026 (Preview 22): after "Speak" on the home page the person had to press the mic AGAIN in the chat.
import { autoMicStep } from "@/lib/imotara/autoMic";
describe("home Speak ⇒ the chat is already listening", () => {
    it("starts by itself once the terms are accepted and the person has tapped on the page", () => {
        expect(autoMicStep({ termsAccepted: true, hasBeenActive: true })).toBe("start");
        expect(autoMicStep({ termsAccepted: true, hasBeenActive: undefined })).toBe("start"); // browser lacks the flag: try
    });
    it("never behind the terms screen — its accept tap starts it", () => {
        expect(autoMicStep({ termsAccepted: false, hasBeenActive: true })).toBe("waitTerms");
        expect(src("src/components/legal/ConsentGate.tsx")).toMatch(/dispatchEvent\(new Event\(TERMS_ACCEPTED_EVENT\)\)/);
    });
    it("no tap on the page yet (link opened directly) ⇒ the mic glows and the status says tap", () => {
        expect(autoMicStep({ termsAccepted: true, hasBeenActive: false })).toBe("nudge");
        const p = src("src/app/chat/page.tsx");
        expect(p).toMatch(/showGuide=\{voiceGuideOn \|\| micNudge\}/);
        expect(p).toMatch(/micNudge && !isListening \? " ring-4/);
    });
    it("only once: the marker leaves the address so a reload does not reopen the mic", () => {
        expect(src("src/app/chat/page.tsx")).toMatch(/autoMicRef\.current = true; dropAutoMicParam\(\);/);
    });
});

// Owner 18 Dec 2026 (Preview 23 review): no ✕ on the status capsule — the ⋮ menu like the other capsules; the small
// line under the mic only when the capsule is hidden; Tone Reflection / Grow not on day one, and in the left panel.
import { isPastFirstDay, sideCapsuleFor } from "@/lib/imotara/sideCapsules";
describe("status capsule: ⋮ menu, no repeat under the mic", () => {
    const strip = src("src/components/imotara/VoiceStatusStrip.tsx");
    const page = src("src/app/chat/page.tsx");
    it("no ✕ — a ⋮ menu: Hide tips (while tips show) · Hide for now · Hide forever · Cancel, in the person's language", () => {
        expect(strip).not.toMatch(/\bX\b.*from "lucide-react"|<X /);
        expect(strip).toMatch(/MoreVertical/);
        for (const k of ["hideTips", "hideForNow", "hideForever", "cancel", "moreOptions"]) expect(strip).toContain(`strings.${k}`);
    });
    it("the small status under the mic shows only when the capsule is hidden", () => {
        expect(page).toMatch(/\{!voiceStripShown && <span[^>]*data-testid="voice-mic-status">\{voiceStatus\}<\/span>\}/);
        expect(page).toMatch(/const voiceStripShown = voiceStatusOn && !voiceStatusHiddenNow && /);
    });
    it("Settings can bring the capsule back after 'Hide forever'", () => {
        expect(src("src/lib/lang/pageText/settings/en.json")).toMatch(/"showVoiceStatus": "Show voice status"/);
        expect(src("src/app/settings/page.tsx")).toMatch(/\{t\.showVoiceStatus\}/);
    });
});
describe("Tone Reflection and Grow: not on day one, small in the left panel", () => {
    const base = { pastFirstDay: true, userMsgCount: 3, analyzing: false, toneOn: true, growOn: true };
    it("never on the first day (or when the first day is unknown)", () => {
        expect(isPastFirstDay(null, "2026-12-18")).toBe(false);
        expect(isPastFirstDay("2026-12-18", "2026-12-18")).toBe(false);
        expect(isPastFirstDay("2026-12-17", "2026-12-18")).toBe(true);
        expect(sideCapsuleFor({ ...base, pastFirstDay: false })).toBeNull();
    });
    it("after 3 messages, not while a reply is being written; Tone Reflection first, then Grow", () => {
        expect(sideCapsuleFor({ ...base, userMsgCount: 2 })).toBeNull();
        expect(sideCapsuleFor({ ...base, analyzing: true })).toBeNull();
        expect(sideCapsuleFor(base)).toBe("toneReflection");
        expect(sideCapsuleFor({ ...base, toneOn: false })).toBe("growNudge");
        expect(sideCapsuleFor({ ...base, toneOn: false, growOn: false })).toBeNull();
    });
    it("rendered inside the left panel, not in the chat column", () => {
        const page = src("src/app/chat/page.tsx");
        const aside = page.slice(page.indexOf("<aside"), page.indexOf("</aside>"));
        expect(aside).toContain('data-testid="side-capsule-tone"');
        expect(aside).toContain('data-testid="side-capsule-grow"');
        expect(page.split('data-testid="side-capsule-tone"').length).toBe(2);
        expect(page).not.toMatch(/activeCard === "toneReflection"|activeTier2Banner === "growNudge"/);
    });
});

// Owner 18 Dec 2026 (Preview 24 review): "whatever capsule comes, show it small at the bottom of the left panel
// under Conversations, closable from a ⋮ menu — keep the chat window clear". ⇒ components/imotara/SideSlot.tsx
describe("every capsule opens in the left panel, never in the chat (wide screens)", () => {
    const page = src("src/app/chat/page.tsx");
    const slot = src("src/components/imotara/SideSlot.tsx");
    const NAMES = ["differentTip", "dailyCheckin", "returnGreeting", "trialCountdown", "milestoneLoop", "collectivePulse",
        "sessionGreeting", "appHandoff", "checkinInvite", "exitQuestion", "feelingHint", "shareLine", "moodGlimpse",
        "weeklyRecap", "companionInsight", "openLoop", "discovery", "welcomeBack", "toneReflection", "growNudge"];
    it("all 20 capsules go through SideSlot", () => {
        for (const n of NAMES) expect(page, n).toMatch(new RegExp(`<SideSlot name="${n}" panelOpen=\\{sidebarOpen\\}`));
        expect((page.match(/<SideSlot /g) ?? []).length).toBe(NAMES.length);
    });
    it("the slot is at the bottom of the left panel", () => {
        const aside = page.slice(page.indexOf("<aside"), page.indexOf("</aside>"));
        expect(aside).toContain('<div id={SIDE_SLOT_ID} data-testid="side-capsules" className="mt-auto');
    });
    it("⛔ the crisis card is never moved out of the conversation", () => {
        const crisis = /#4: Crisis intervention banner[\s\S]{0,300}/.exec(page)?.[0] ?? "";
        expect(crisis).toMatch(/\{crisisCard && \(/);
        expect(page).not.toMatch(/<SideSlot[^>]*>\{crisisCard/);
    });
    it("capsules without a menu of their own get the ⋮ (Hide for now · Hide forever · Cancel) in the panel", () => {
        for (const n of ["differentTip", "appHandoff", "checkinInvite", "exitQuestion", "feelingHint", "shareLine", "companionInsight", "openLoop", "discovery", "welcomeBack"]) {
            expect(page, n).toMatch(new RegExp(`<SideSlot name="${n}" panelOpen=\\{sidebarOpen\\} menu`));
        }
        expect(slot).toMatch(/\{menu && <div className="absolute end-1 top-1\.5">\{menuEl\}<\/div>\}/);
        expect(slot).toMatch(/createPortal\(/);
        expect(slot).toMatch(/if \(!\(panelOpen && wide && target\)\) return <>\{children\}<\/>;/); // phones / panel closed: old place
    });
    it("'Your mood over time' (and the other feature tips) not on the first day", () => {
        expect(page).toMatch(/if \(!isPastFirstDay\(firstVisitDay\(\), localDay\(Date\.now\(\)\)\)\) return;\n\s*const dismissed: DiscoveryCardId\[\]/);
    });
});
