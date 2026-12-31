/**
 * The companion's chosen name is used where the COMPANION speaks; the product
 * name stays where the PRODUCT is meant. Web half of the 2026-09-16 change.
 *
 * "Imotara" is two things wearing one word — the companion's default name AND
 * the brand. Every string here was classified by hand; brand strings are
 * pinned as UNCHANGED as firmly as companion strings are pinned as changed.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const read = (p: string) => fs.readFileSync(path.join(process.cwd(), p), "utf8");
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");
const CHAT = strip(read("src/app/chat/page.tsx"));
const SETTINGS = strip(read("src/app/settings/page.tsx"));
// #362: Settings words live in settings/en.json; the page uses them by key (t.<key>).
const SETTINGS_EN = JSON.parse(read("src/lib/lang/pageText/settings/en.json")) as Record<string, string>;
const REPLY = strip(read("src/app/api/chat-reply/route.ts"));
// The safety rules both prompts share — see replySafetyRules.test.ts.
const SAFETY = read("src/lib/imotara/replySafetyRules.ts");

describe("chat page: companion-voice strings follow the chosen name", () => {
    it("the low-mood hint uses the chosen name — in every language (#205: the line is translated now)", () => {
        // getLocalMoodHint returns a KEY; the line comes from lib/imotara/moodGlimpse.ts with the name filled in.
        expect(CHAT).toMatch(/export function getLocalMoodHint\(text: string\): MoodGlimpseKey \| null/);
        expect(CHAT).toMatch(/moodGlimpseText\(key, glimpseLang, companionDisplayName \|\| "Imotara"\)/);
        const GLIMPSE = read("src/lib/imotara/moodGlimpse.ts");
        const lows = GLIMPSE.match(/^\s+low: ".*"/gm) ?? [];
        expect(lows.length).toBe(22);
        for (const l of lows) expect(l).toContain("{name}");
    });

    it.each([
        ["unsent letter",  /— \{companionDisplayName \|\| "Imotara"\} will/],
        ["grief space",    /Grief &amp; Loss space — \{companionDisplayName \|\| "Imotara"\} will hold/],
        ["trial notice",   /After your trial, \{companionDisplayName \|\| "Imotara"\} continues to work/],
        // Owner 18 Dec 2026: the tip now comes in 22 languages (capsuleStrings.ts) — the name still fills {name}
        ["offline card",   /fillCapsule\(capsuleUi\.tipOffline, \{ name: companionDisplayName \|\| "Imotara" \}\)/],
        // "first-time tip" line removed (owner, 18 Dec 2026: a clean first screen) ⇒ cleanFirstScreen.test.ts
        ["input label",    /aria-label=\{`Message \$\{companionDisplayName \|\| "Imotara"\}`\}/],
        ["reaction title", /title=\{`\$\{companionDisplayName \|\| "Imotara"\} reacted`\}/],
    ])("%s speaks as the companion", (_l, re) => { expect(CHAT).toMatch(re); });
});

describe("⚠️ chat page: brand strings are UNCHANGED", () => {
    it.each([
        ["privacy explainer", /Imotara analyzes emotions locally in your bro/],
        ["safety disclaimer", /Imotara is a reflection companion, not a substitute for professional support\./],
    ])("%s still says Imotara", (_l, re) => { expect(CHAT).toMatch(re); });
    // Owner 18 Dec 2026: the personalise tip moved to capsuleStrings.ts (22 languages) — still the brand there
    it("personalise card still says Imotara", () => {
        expect(CHAT).toMatch(/capsuleUi\.tipCompanion/);
        expect(fs.readFileSync(path.join(process.cwd(), "src/lib/imotara/capsuleStrings.ts"), "utf8")).toMatch(/tipCompanion: "Make Imotara yours — personalize your companion's name/);
    });
});

describe("chat-reply prompt: the model is told ONE name, consistently", () => {
    it("the effective name is hoisted to the top of the handler", () => {
        // Transcript labels and prompt lines earlier in POST need it; a second
        // definition further down would be the same value declared twice.
        const first = REPLY.indexOf('const effectiveCompanionName = body?.companionName?.trim() || "Imotara";');
        expect(first).toBeGreaterThan(-1);
        expect(REPLY.indexOf('const effectiveCompanionName', first + 10)).toBe(-1);
        expect(first).toBeLessThan(REPLY.indexOf("m.role === \"assistant\""));
    });

    it.each([
        ["history transcript label", /m\.role === "assistant"\s*\?\s*effectiveCompanionName/],
        ["voice-gender instruction",  /when " \+ effectiveCompanionName \+ " speaks in first person/],
        ["humour instruction",        /effectiveCompanionName \+ " should too\. Not forced\./],
        ["final write instruction",   /"Now write " \+ effectiveCompanionName \+ "'s next reply/],
    ])("%s uses the companion's name", (_l, re) => { expect(REPLY).toMatch(re); });

    it("⚠️ brand references in the prompt are UNCHANGED", () => {
        expect(REPLY).toMatch(/Imotara is an Indian product/);
        // ⚠️ RE-POINTED 2026-10-10, not dropped. The Connect referral rules
        // moved out of this route into lib/imotara/replySafetyRules.ts, so
        // that both the main prompt and the romanized one get them from one
        // place — they used to be duplicate literals, which is how crisis
        // safety went missing from the romanized prompt in 2026-08-14.
        //
        // 🔑 The guarantee this test exists for is unchanged and is checked
        // below where the text now lives: the PRODUCT name is a fixed literal,
        // never the renamed companion. A user who calls their companion "Maya"
        // must still be pointed at 'Imotara Connect', not 'Maya Connect'.
        expect(SAFETY).toMatch(/'Imotara Connect'/);
    });

    it("⛔ …and the brand is never interpolated with the companion name", () => {
        // The failure the assertion above is really guarding: a template
        // literal would make the product name follow the rename.
        expect(SAFETY).not.toMatch(/\$\{[^}]*(?:companion|effectiveCompanionName)[^}]*\}\s*Connect/i);
        expect(SAFETY).not.toMatch(/companionName/);
        // and the route still hands those rules to BOTH prompts
        expect(REPLY).toMatch(/SAFETY_BASELINE\.full/);
        expect(REPLY).toMatch(/SAFETY_BASELINE\.brief/);
    });
});

describe("settings page: the hands-free description names the companion", () => {
    // The mobile half of this lives in imotara-mobile's SettingsScreen; this is
    // the one web string of the same family. Settings is where the person just
    // renamed the companion, so it is the worst place to still say "Imotara".
    it("uses the chosen name", () => {
        expect(SETTINGS_EN.handsfreeDesc).toMatch(/^Speak → \{name\} types, replies, and reads aloud/);
        expect(SETTINGS).toMatch(
            /fmt\(t\.handsfreeDesc, \{ name: companionDisplayName \|\| "Imotara" \}\)/,
        );
    });

    it("⚠️ reads the SAVED profile, gated on enabled+name, like the chat header", () => {
        // ToneAndContextTile owns the editable fields but is a sibling
        // component — its compName/compEnabled are NOT in scope here, which a
        // source-matching test cannot see. (It didn't: tsc caught it.)
        expect(SETTINGS).toMatch(/c\?\.enabled && c\.name\?\.trim\(\) \? c\.name\.trim\(\) : null/);
        expect(SETTINGS).toMatch(/window\.addEventListener\("imotara:profile-updated", handler\)/);
        expect(SETTINGS).toMatch(/window\.removeEventListener\("imotara:profile-updated", handler\)/);
    });
});
