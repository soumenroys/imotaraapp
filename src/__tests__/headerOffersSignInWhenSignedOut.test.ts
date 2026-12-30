/**
 * The header's auth slot must never be empty.
 *
 * 🔴 WHY. The slot immediately right of the conflict capsule rendered ONLY when
 * signed in — `{mounted && user && (<button>Sign out</button>)}`. A signed-out
 * visitor therefore had no way into the app from the header at all; the only
 * sign-in control was a capsule buried inside Settings. Reported 2026-10-01.
 *
 * ⚠️ BOTH states must stay behind `mounted`. `user` is resolved client-side from
 * the Supabase session, so rendering either label during SSR guesses wrong half
 * the time and hydrates into a flicker — briefly offering "Sign in" to someone
 * who is already signed in, which is exactly the kind of thing that makes people
 * think they have been signed out.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const SRC = fs.readFileSync(
    path.join(__dirname, "..", "components", "SiteHeader.tsx"),
    "utf8",
);

/**
 * ⚠️ Comment-stripped view. Several assertions below look for phrases that ALSO
 * appear in the source's own explanatory comments — `prompt: "select_account"`
 * most of all. Matching against raw SRC made that guard pass even with the
 * option deleted from the code: it was matching the prose explaining why the
 * option matters. Caught by mutation testing on 2026-10-01.
 */
const CODE = SRC.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");

describe("🔴 the header offers Sign in when signed out", () => {
    it("renders both a Sign in and a Sign out control", () => {
        // Labels are ternaries now ("Signing in…" while the OAuth redirect is
        // in flight), so match the strings rather than the JSX shape.
        // #363 (31 Dec 2026): the words come from menuStrings in the person's language.
        expect(SRC).toMatch(/signingIn \? m\.signingIn : m\.signIn/);
        expect(SRC).toMatch(/<span>\{m\.signOut\}<\/span>/);
    });

    it("🔴 the auth slot is a ternary, not a signed-in-only guard", () => {
        // The bug was `mounted && user && (...)` — no else branch, so the slot
        // vanished entirely for signed-out visitors.
        expect(SRC).toMatch(/mounted && \(user \?/);
        expect(SRC).not.toMatch(/\{mounted && user && \(\s*<button/);
    });

    it("🔴 Sign in opens the shared sign-in panel — NOT the /login org form", () => {
        /**
         * 🔴 SHIPPED BUG, 2026-10-01. The header first linked to `/login?redirect=…` —
         * the ORGANISATION email+password form. An ordinary user was shown a login they
         * could not use. #134 (12 Nov 2026): the header now opens the ONE panel every
         * Sign in button uses (Google + Microsoft + Apple + LinkedIn + any email), and
         * that panel's guarantees are pinned in signInForEveryone.test.ts.
         */
        expect(CODE).toMatch(/openSignIn\(/);
        expect(CODE).not.toMatch(/href=\{`\/login\?redirect=/);
    });

    it("🔴 forces Google's account chooser — now in the shared options", () => {
        // Without prompt:"select_account" Google silently reuses whichever account is
        // already active in the browser. It moved with #134; it must not be lost.
        const OPTS = fs.readFileSync(path.join(__dirname, "..", "lib", "auth", "signInOptions.ts"), "utf8")
            .replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");
        expect(OPTS).toMatch(/id: "google"[^}]*queryParams: \{ prompt: "select_account" \}/);
    });

    it("🔑 Sign in returns you to the page you were on — except home + Settings ⇒ chat (owner 20 Dec)", () => {
        expect(CODE).toContain("openSignIn(afterSignInTarget(pathname))");
    });

    it("⚠️ both states stay behind `mounted` — no SSR flicker", () => {
        const slot = SRC.slice(SRC.indexOf("{mounted && (user ?"));
        // #354: the slot now sits in the ☰ menu with an icon per row, so it is longer.
        expect(slot.slice(0, 2600)).toContain("<AccountCard"); // #354: signed in ⇒ letter circle + card (Sign out inside)
        expect(SRC).toMatch(/\{m\.signOut\}/);
        expect(slot.slice(0, 2600)).toContain("m.signIn");
    });

    it("the ☰ menu (computer + phone, #354) carries it, first", () => {
        const drawer = SRC.slice(SRC.indexOf("Sign in / Sign out — menu"));
        expect(SRC.indexOf("Sign in / Sign out — menu")).toBeGreaterThan(-1);
        expect(drawer.indexOf("m.signIn")).toBeLessThan(drawer.indexOf("{renderMenu()}"));
        expect(drawer).toMatch(/mounted && \(/);
        expect(drawer).toMatch(/m\.signOut/);
        expect(drawer).toMatch(/m\.signIn/);
        // Tapping must close the drawer, or it stays open over the page while
        // the OAuth redirect happens underneath it.
        expect(drawer).toMatch(/setMenuOpen\(false\)/);
    });
});

describe("🔑 the header shows the current plan, left of the search box", () => {
    /**
     * Requested 2026-10-01, right after the "always Free" bug was fixed — so the
     * one thing this must never do is show the WRONG plan, even for a moment.
     */
    it("#354 account A: plan in the avatar tag + account card, and a Plan row in the ☰ menu (both states)", () => {
        // Owner 28 Dec 2026 replaced the separate plan capsule with the app's account A (letter circle +
        // FREE/PLUS tag). Signed out, the plan is still visible: the ☰ menu's first row says "Plan: Free".
        expect(SRC).toContain("aria-label={`Your plan:");
        expect(SRC).toMatch(/tag=\{license\.loading \? undefined : planTag\(license\.tier\)\}/);
        expect(SRC).toMatch(/<span>\{m\.plan\}: \{prettyTier\(license\.tier\)\}<\/span>/);
    });

    it("🔴 is hidden while the licence is still loading", () => {
        // The store starts empty. Rendering before `loading` clears would flash
        // "Free" at a Plus subscriber — precisely what cost 2026-09-30.
        // Hidden-then-correct is fine; wrong-then-corrected is not.
        expect(CODE).toMatch(/mounted && !license\.loading &&/);
    });

    it("🔑 shows in BOTH states — signed in and signed out", () => {
        // Was signed-in-only. Reported twice as "the licence type is not
        // showing", both times while signed out: a control that silently
        // vanishes reads as broken even when it is behaving. "Free" is accurate
        // for an anonymous visitor — the 20/day quota applies to them too.
        expect(CODE).not.toMatch(/mounted && user && !license\.loading/);
    });

    it("🔑 reuses prettyTier — no second tier→label mapping in the header", () => {
        // `edu` once rendered as two different words in two places because the
        // map was duplicated. One mapping, one source of truth.
        expect(SRC).toMatch(/prettyTier\(license\.tier\)/);
        expect(SRC).toMatch(/import \{ prettyTier \} from "@\/types\/license"/);
        expect(SRC).not.toMatch(/"Imotara Plus"|case "plus":/);
    });

    it("uses the same useLicense hook as the rest of the app", () => {
        // So the header can never disagree with the Settings plan card.
        expect(SRC).toMatch(/import useLicense from "@\/hooks\/useLicense"/);
        expect(SRC).toMatch(/const license = useLicense\(\)/);
    });


});
