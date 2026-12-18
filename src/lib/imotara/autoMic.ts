// src/lib/imotara/autoMic.ts
// Owner 18 Dec 2026 (Preview 22): "Speak" on the home page opened the chat, but the person then had to find and
// press the mic AGAIN — confusing. Now the chat opened from that button starts listening by itself.
//
// ⛔ Never before the first-visit terms screen is accepted (the mic must not open behind it) — the accept tap
//    then starts it.
// ⛔ Only once, only when arriving from the home "Speak" (/chat?voice=1); the marker is removed from the URL so a
//    reload does not open the mic again.
// ⚠️ Browsers let a page start sound only after the person has interacted with it. "Speak" → chat is an in-app
//    move (same page), so that tap counts. If the browser says there was no interaction (e.g. the link was opened
//    directly), we do NOT try — the mic button glows and the status says "tap the mic" instead.

import { TERMS_ACCEPTANCE_KEY, hasAcceptedCurrentTerms, parseAcceptance } from "@/lib/legal/termsVersion";

export const AUTO_MIC_PARAM = "voice";
export const TERMS_ACCEPTED_EVENT = "imotara:terms-accepted";

export type AutoMicStep = "start" | "waitTerms" | "nudge";

/** Pure (tested). hasBeenActive: navigator.userActivation.hasBeenActive — undefined where the browser lacks it (then we try). */
export function autoMicStep(o: { termsAccepted: boolean; hasBeenActive: boolean | undefined }): AutoMicStep {
    if (!o.termsAccepted) return "waitTerms";
    if (o.hasBeenActive === false) return "nudge";
    return "start";
}

export function readTermsAccepted(): boolean {
    try { return hasAcceptedCurrentTerms(parseAcceptance(window.localStorage.getItem(TERMS_ACCEPTANCE_KEY))); }
    catch { return false; }
}

export function readHasBeenActive(): boolean | undefined {
    try {
        const ua = (navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } }).userActivation;
        return typeof ua?.hasBeenActive === "boolean" ? ua.hasBeenActive : undefined;
    } catch { return undefined; }
}

/** Takes ?voice=1 off the address (so a reload does not reopen the mic). */
export function dropAutoMicParam(): void {
    try {
        const u = new URL(window.location.href);
        if (!u.searchParams.has(AUTO_MIC_PARAM)) return;
        u.searchParams.delete(AUTO_MIC_PARAM);
        window.history.replaceState(window.history.state, "", u.pathname + (u.search ? u.search : "") + u.hash);
    } catch { /* ignore */ }
}
