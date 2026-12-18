// src/lib/imotara/sideCapsules.ts
// 🔑 Owner 18 Dec 2026: "Tone Reflection" and "Grow" came too soon (first day, after 3 messages) and opened right
// where the replies and the typing are — the chat felt cluttered. Now:
//   · never on the person's FIRST day (no first day known = first visit ⇒ not yet);
//   · they open small at the top of the LEFT PANEL, never in the chat column (the panel is hidden on phones, so
//     there they do not show at all; Grow and History stay in the menu).
// Tone Reflection wins when both qualify — it is about the conversation just had.

import { daysBetween } from "@/lib/analytics/visitTallyClient";

export type SideCapsule = "toneReflection" | "growNudge" | null;

/** Pure (tested): true from the person's second calendar day with Imotara. */
export function isPastFirstDay(firstDay: string | null, today: string): boolean {
    if (!firstDay) return false;
    return daysBetween(firstDay, today) >= 1;
}

/** Pure (tested). */
export function sideCapsuleFor(o: {
    pastFirstDay: boolean;
    userMsgCount: number;
    analyzing: boolean;
    toneOn: boolean;  // setting on, not dismissed this session, analysis ready
    growOn: boolean;  // not dismissed
}): SideCapsule {
    if (!o.pastFirstDay || o.analyzing || o.userMsgCount < 3) return null;
    if (o.toneOn) return "toneReflection";
    if (o.growOn) return "growNudge";
    return null;
}

// ── Phones (owner 18 Dec 2026: "do all of A–G, phone browsers first") ─────────────────────────────────────────────
// A phone has no left panel, so every capsule used to land in the chat. Now, below 640 px:
//   A · at most ONE card in the chat — the ones that need an answer now: welcome back › check-in invite › survey;
//   B · that card folds away while the person is writing, and is gone for this visit once they send;
//   C · no card in the chat on the first day (invite + survey wait for day 2 — they are only marked "seen" when shown);
//   D · one "welcome back" only (the multilingual card) — the two older English greetings do not show on phones;
//   E · everything else goes behind a 🔔 in the top bar (a dot when something is there);
//   G · every ⋮ menu: Hide for now · Hide forever · Cancel.
// ⛔ The crisis card is never a capsule — it always shows in the conversation.

/** Cards that may show in the phone chat, in priority order. */
export const PHONE_CHAT_CAPSULES = ["welcomeBack", "checkinInvite", "exitQuestion"] as const;
/** Older English greetings — never on phones (D). */
export const PHONE_HIDDEN_CAPSULES = ["returnGreeting", "sessionGreeting"] as const;

/** Tailwind `sm` — the left panel is `hidden sm:flex`; below this is a phone. */
export const SIDE_PANEL_MIN_PX = 640;

export type CapsulePlace = "chat" | "bell" | "none";

/** Pure (tested): where a capsule goes on a phone. */
export function phonePlaceOf(name: string): CapsulePlace {
    if ((PHONE_HIDDEN_CAPSULES as readonly string[]).includes(name)) return "none";
    if ((PHONE_CHAT_CAPSULES as readonly string[]).includes(name)) return "chat";
    return "bell";
}

/** Pure (tested): the one card the phone chat may show right now, or null. */
export function phoneChatWinner(o: {
    present: ReadonlySet<string>;
    gone: ReadonlySet<string>;   // hidden for now / forever / sent past
    pastFirstDay: boolean;
}): string | null {
    if (!o.pastFirstDay) return null;
    for (const n of PHONE_CHAT_CAPSULES) if (o.present.has(n) && !o.gone.has(n)) return n;
    return null;
}

/** Pure (tested): what the 🔔 holds right now. */
export function phoneBellItems(present: ReadonlySet<string>, gone: ReadonlySet<string>): string[] {
    return [...present].filter((n) => phonePlaceOf(n) === "bell" && !gone.has(n)).sort();
}

// "Hide forever" — one list for every capsule, on every screen size.
export const CAPSULE_OFF_KEY = "imotara.capsule.off.v1";

export function readCapsulesOff(): string[] {
    try {
        const v: unknown = JSON.parse(localStorage.getItem(CAPSULE_OFF_KEY) ?? "[]");
        return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
    } catch { return []; }
}

export function writeCapsuleOff(name: string): string[] {
    const next = Array.from(new Set([...readCapsulesOff(), name]));
    try { localStorage.setItem(CAPSULE_OFF_KEY, JSON.stringify(next)); } catch { /* private mode: for now only */ }
    return next;
}
