// src/lib/imotara/guidance.ts
//
// Owner 18 Dec 2026: "for the first 2–3 days, a continuous little guide — speak now, Imotara is thinking,
// Imotara will speak — that stops by itself, or the person can turn it off."
//   • The big status strip itself (what the companion is doing) is ALWAYS shown in a voice conversation.
//   • Only the extra guide lines are limited: the first 3 days from the first visit, until ✕ or the
//     Settings → Appearance switch "Show guidance" turns them off (the switch can turn them back on —
//     then they stay on).
// Saved on this device only (like Appearance). Unreadable storage ⇒ guide shown (it is harmless help).

export const GUIDANCE_FIRST_SEEN_KEY = "imotara.guidance.firstSeen.v1";
export const GUIDANCE_PREF_KEY = "imotara.showGuidance.v1"; // "1" = always on · "0" = off · missing = first 3 days
export const GUIDANCE_EVENT = "imotara:show-guidance-changed";
export const GUIDANCE_DAYS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Pure rule (tested): should the guide lines show? */
export function guidanceOn(pref: string | null, firstSeenMs: number | null, nowMs: number): boolean {
    if (pref === "0") return false;
    if (pref === "1") return true;
    if (firstSeenMs === null || !Number.isFinite(firstSeenMs)) return true; // first visit
    return nowMs - firstSeenMs < GUIDANCE_DAYS * DAY_MS;
}

/** Reads (and on the very first visit, starts) the guide period. */
export function readGuidance(nowMs: number = Date.now()): boolean {
    try {
        const ls = window.localStorage;
        let first = Number(ls.getItem(GUIDANCE_FIRST_SEEN_KEY));
        if (!ls.getItem(GUIDANCE_FIRST_SEEN_KEY) || !Number.isFinite(first) || first <= 0) {
            first = nowMs;
            ls.setItem(GUIDANCE_FIRST_SEEN_KEY, String(nowMs));
        }
        return guidanceOn(ls.getItem(GUIDANCE_PREF_KEY), first, nowMs);
    } catch {
        return true;
    }
}

/** The Settings switch / "Hide tips" in the strip's ⋮ menu. */
export function writeGuidance(on: boolean): void {
    try {
        window.localStorage.setItem(GUIDANCE_PREF_KEY, on ? "1" : "0");
    } catch {
        /* storage blocked — applies for this page view via the event */
    }
    try {
        window.dispatchEvent(new CustomEvent(GUIDANCE_EVENT, { detail: on }));
    } catch {
        /* ignore */
    }
}

// Owner 18 Dec 2026: the strip's ⋮ menu (same as the other capsules) can hide the STATUS itself — for this visit,
// or for good. "For good" is undone by Settings → Appearance → "Show voice status". Default: shown.
export const VOICE_STATUS_PREF_KEY = "imotara.showVoiceStatus.v1"; // "0" = hidden for good · anything else = shown
export const VOICE_STATUS_EVENT = "imotara:show-voice-status-changed";

export function readVoiceStatusOn(): boolean {
    try { return window.localStorage.getItem(VOICE_STATUS_PREF_KEY) !== "0"; } catch { return true; }
}

export function writeVoiceStatus(on: boolean): void {
    try { window.localStorage.setItem(VOICE_STATUS_PREF_KEY, on ? "1" : "0"); } catch { /* blocked */ }
    try { window.dispatchEvent(new CustomEvent(VOICE_STATUS_EVENT, { detail: on })); } catch { /* ignore */ }
}
