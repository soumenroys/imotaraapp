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
