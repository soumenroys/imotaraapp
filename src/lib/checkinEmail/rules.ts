// src/lib/checkinEmail/rules.ts
// #184 (owner, 5 Dec 2026): the next-day check-in email. The pure decisions only,
// with no database and no network, so every rule can be tested on its own.
//
// What the owner approved:
//   • only for someone SIGNED IN who said yes (check-in invite or the Settings switch)
//   • ONE email, about a day after a conversation (20–28 h after the last reply)
//   • ⛔ never after a crisis conversation
//   • ⛔ never to anyone under 18
//   • ⛔ never to an address that unsubscribed (broadcast_suppressions)
//   • the email never mentions anything the person wrote

/** Fixed id that binds the unsubscribe token to THIS email (unsubscribe.ts needs a uuid). */
export const CHECKIN_EMAIL_ID = "c4ec0000-0000-4000-8000-0000000c4e1d";

/** Bump when the consent wording changes; stored with each consent as proof of what was shown. */
export const CHECKIN_WORDING_VERSION = "2026-12-05-en-v1";

export const SEND_AFTER_HOURS = 20;
export const SEND_BEFORE_HOURS = 28;
/** A crisis card in this many hours before the send blocks the email. */
export const CRISIS_LOOKBACK_HOURS = 48;

const HOUR = 3600_000;

export type ConsentSource = "invite" | "settings";

export function isConsentSource(v: unknown): v is ConsentSource {
  return v === "invite" || v === "settings";
}

/** Under 18 by the age range the person picked. Unknown / "prefer_not" is NOT treated as under 18. */
export function isUnder18(ageRange: unknown): boolean {
  return ageRange === "under_13" || ageRange === "13_17";
}

export type ConsentRow = {
  user_id: string;
  email: string;
  consented: boolean;
  consented_at: string;
  next_day_sent_at: string | null;
};

export type SendCheck = {
  consent: ConsentRow;
  /** The person's most recent chat reply (any platform), or null if none. */
  lastReplyAt: string | null;
  /** Most recent crisis card for this person, or null. */
  lastCrisisAt: string | null;
  suppressed: boolean;
  /** Age range synced from the profile (user_memory user_age_tone), if any. */
  ageRange: string | null;
  isAnonymous: boolean;
  now: Date;
};

export type SendDecision =
  | { send: true }
  | {
      send: false;
      reason:
        | "not_consented"
        | "already_sent"
        | "guest"
        | "under_18"
        | "suppressed"
        | "no_conversation"
        | "conversation_before_consent"
        | "too_soon"
        | "too_late"
        | "crisis";
    };

/**
 * Should the next-day email go out NOW?
 * The order matters only for the reason reported; every "no" is a hard no.
 */
export function decideNextDay(c: SendCheck): SendDecision {
  if (!c.consent.consented) return { send: false, reason: "not_consented" };
  if (c.consent.next_day_sent_at) return { send: false, reason: "already_sent" };
  if (c.isAnonymous) return { send: false, reason: "guest" };
  if (isUnder18(c.ageRange)) return { send: false, reason: "under_18" };
  if (c.suppressed) return { send: false, reason: "suppressed" };
  if (!c.lastReplyAt) return { send: false, reason: "no_conversation" };

  const now = c.now.getTime();
  const last = Date.parse(c.lastReplyAt);
  // The yes is given inside a conversation, a little after a reply. A conversation
  // that ended well before the yes is not the one the person asked about.
  if (last < Date.parse(c.consent.consented_at) - 2 * HOUR) {
    return { send: false, reason: "conversation_before_consent" };
  }
  const age = now - last;
  if (age < SEND_AFTER_HOURS * HOUR) return { send: false, reason: "too_soon" };
  if (age > SEND_BEFORE_HOURS * HOUR) return { send: false, reason: "too_late" };

  if (c.lastCrisisAt && now - Date.parse(c.lastCrisisAt) <= CRISIS_LOOKBACK_HOURS * HOUR) {
    return { send: false, reason: "crisis" };
  }
  return { send: true };
}
