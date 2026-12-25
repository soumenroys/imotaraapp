// src/lib/connect/familyRingState.ts
// Web site-wide family ring (owner 25 Dec): whether the Family tab is open
// right now — it shows the call itself, so the site-wide ring stays quiet.
// No imports on purpose (FamilyTab and FamilyRing both use it).
let familyTabOpen = false;
export function setFamilyTabOpen(v: boolean) { familyTabOpen = v; }
export function isFamilyTabOpen() { return familyTabOpen; }

/** Pages where the site-wide ring never shows. */
export function ringHiddenOn(pathname: string | null | undefined): boolean {
  const p = pathname ?? "";
  return p.startsWith("/embed/") || p.startsWith("/connect/family/call/");
}

const WHAT: Record<string, string> = { chat: "chat", audio: "audio call", video: "video call" };
/** The ring text — same words as the app. */
export function familyRingText(fromName: string | undefined, mode: string): string {
  return `${fromName && fromName.trim() ? fromName.trim() : "Your family member"} wants to talk (${WHAT[mode] ?? "chat"}).`;
}

/** How often to look for a call (only for people with family, tab visible),
 *  and how often to re-ask whether they have family at all. */
export const RING_POLL_MS = 15_000;
export const RING_RECHECK_FAMILY_MS = 10 * 60_000;
