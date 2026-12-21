// src/lib/analytics/visitTally.ts
//
// Anonymous visit tallies — do people come back, and how long do they stay —
// for everyone, guests included. ⇒ docs/sql/visit_tallies.sql for the design.
//
// 🔑 Owner, 31 Oct 2026: yes to "an anonymous count — no message text, no name,
// no account". What makes it anonymous is what the device SENDS: a kind, a
// bucket and +1/-1. No identifier exists anywhere in the flow, so no two rows
// can ever be joined into a person.
//
// Shared by the route (validation) and the web client (bucketing), so both
// sides agree on exactly the same buckets.

export const TALLY_KINDS = ["visit_age", "session_messages", "session_minutes", "funnel"] as const;

/**
 * #129 (11 Nov 2026): anonymous FUNNEL steps — a daily count per step, nothing about who.
 * ⛔ The numbers are stored; never renumber a step (old rows would change meaning). Add at the end.
 * ⇒ docs/sql/visit_tallies_funnel.sql widens the table's kind check to allow 'funnel'.
 */
export const FUNNEL_STEPS = {
    invite_shown: 1,
    invite_accepted: 2,
    invite_declined: 3,
    welcome_shown: 4,
    welcome_pick: 5,
    welcome_fresh: 6,
    checkin_opened: 7,
    upgrade_view: 8,
    checkout_start: 9,
    purchase_ok: 10,
    purchase_cancel: 11,
    quota_hit: 12,
    // #130 D (11 Nov 2026): typed on a landing page and pressed send · that text then sent in the chat
    landing_send: 13,
    landing_sent: 14,
    // Web → app handoff (owner 21 Nov 2026, options A + B): the line under the 3rd reply · its links · the header "App" link
    app_handoff_shown: 15,
    app_handoff_click: 16,
    app_header_click: 17,
    // #162 (owner 21 Nov 2026): imotara.com/get-app (Facebook "Use app" button, bios) — which way it sent the visitor
    get_app_android: 18,
    get_app_ios: 19,
    get_app_web: 20,
    // #162 (22 Nov 2026): WHICH link brought them — so the 6 Dec readout can compare the button, the pinned post and Stories.
    // Counted alongside the device step above (two tallies per visit, still nothing about who). ⇒ getAppLink.ts GET_APP_SOURCES
    get_app_from_fb_button: 21,
    get_app_from_fb_pinned: 22,
    get_app_from_fb_story: 23,
    get_app_from_ig_story: 24,
    get_app_from_other: 25,
    // #182 (owner 28 Nov 2026, 'measure first'): a chatter who WOULD get the check-in invite (unseen, no crisis,
    // 1+ message) but cannot — why. Counted once per device per day, nothing about who.
    invite_no_push: 26,      // the browser cannot send notifications (e.g. iPhone Safari outside the home screen) or they are blocked
    invite_no_identity: 27,  // no sign-in cookie and no guest identity to attach the reminder to
    invite_already_on: 28,   // this browser already receives the check-in
    // #185 Voice first (owner 28 Nov 2026): the person switched the message box to voice / to typing.
    input_mode_voice: 29,
    input_mode_type: 30,
    // #191 exit question (owner 28 Nov 2026): shown once per device · which choice · or "not now". Never the words.
    exitq_shown: 31,
    exitq_better_replies: 32,
    exitq_voice: 33,
    exitq_memory: 34,
    exitq_checkin: 35,
    exitq_other: 36,
    exitq_not_now: 37,
    // #214 (29 Nov 2026): "Why Imotara is different" tip shown / closed, and the one-time feeling hint
    different_tip_shown: 38,
    different_tip_close: 39,
    feeling_hint_shown: 40,
    // #196 (owner 1 Dec 2026): 'Share Imotara' — the line under a reply shown · its button · the menu item · a visitor who arrived by a shared link
    share_shown: 41,
    share_click: 42,
    share_menu_click: 43,
    share_arrival: 44,
    // #184 (owner 5 Dec 2026): "Or remind me by email" — offered in the invite · said yes. Never the address.
    invite_email_offered: 45,
    invite_email_accepted: 46,
    // 21 Dec 2026 (owner: fix the block list): the content guard refused a message — once per device per day. Never the words.
    content_guard_refused: 47,
    // #299 (owner 21 Dec 2026): why web invites are never accepted — a time was tapped but the browser
    // said no / cannot notify (still also counted as declined) · our own save failed. Never anything else.
    invite_push_refused: 48,
    invite_save_failed: 49,
    // #300 (owner 21 Dec 2026): the app asked the store's rating sheet (the store may still show nothing). Counted on the phone.
    rating_asked: 50,
} as const;
export type FunnelStep = keyof typeof FUNNEL_STEPS;
export type TallyKind = (typeof TALLY_KINDS)[number];
export type TallyEvent = { kind: TallyKind; bucket: number; delta: 1 | -1 };

/** Days since first visit: 0–30 exact (day-1 / day-7 / day-30 return), then 31 = 31–90, 91 = 91+. */
export function ageBucket(days: number): number {
    const d = Math.max(0, Math.floor(days));
    return d <= 30 ? d : d <= 90 ? 31 : 91;
}

/** Messages sent in one visit: 0–5 exact, 6 = 6–10, 11 = 11+. */
export function messagesBucket(n: number): number {
    const m = Math.max(0, Math.floor(n));
    return m <= 5 ? m : m <= 10 ? 6 : 11;
}

/** Minutes in one visit: 0 = under 1, 1, 2, 3 = 3–5, 6 = 6–10, 11 = 11–20, 21 = 21+. */
export function minutesBucket(minutes: number): number {
    const m = Math.max(0, minutes);
    if (m < 1) return 0;
    if (m < 2) return 1;
    if (m < 3) return 2;
    if (m < 6) return 3;
    if (m < 11) return 6;
    if (m < 21) return 11;
    return 21;
}

const ALLOWED: Record<TallyKind, ReadonlySet<number>> = {
    visit_age: new Set([...Array.from({ length: 31 }, (_, i) => i), 31, 91]),
    session_messages: new Set([0, 1, 2, 3, 4, 5, 6, 11]),
    session_minutes: new Set([0, 1, 2, 3, 6, 11, 21]),
    funnel: new Set(Object.values(FUNNEL_STEPS)),
};

/** At most this many events in one request — a visit moving buckets sends 4. */
export const MAX_EVENTS = 4;

/**
 * The only shape the endpoint accepts. Anything else — an unknown kind, a
 * bucket that no device could produce, a delta other than ±1, an extra field —
 * is dropped, so the table can only ever hold what the design allows.
 */
export function parseTallyEvents(body: unknown): TallyEvent[] {
    const list = (body as { events?: unknown })?.events;
    if (!Array.isArray(list)) return [];
    const out: TallyEvent[] = [];
    for (const e of list.slice(0, MAX_EVENTS)) {
        const { kind, bucket, delta } = (e ?? {}) as Record<string, unknown>;
        if (typeof kind !== "string" || !(TALLY_KINDS as readonly string[]).includes(kind)) continue;
        if (typeof bucket !== "number" || !ALLOWED[kind as TallyKind].has(bucket)) continue;
        if (delta !== 1 && delta !== -1) continue;
        out.push({ kind: kind as TallyKind, bucket, delta });
    }
    return out;
}
