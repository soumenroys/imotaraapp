"use client";
// Owner 27 Dec 2026: Your stars is PRIVATE to one sign-in. If a different person signs in on the same
// phone / browser, or someone signs out and Imotara makes a fresh guest, the page that is already open
// must never keep showing the previous person's chart, readings or questions. Whoever changes the
// person fires PERSON_CHANGED; the page throws away everything it holds and loads again for the new person.
import { createBrowserClient } from "@supabase/ssr";

export const PERSON_CHANGED = "imotara:stars-person-changed";

/** The account id inside a sign-in token (JWT "sub"), or "" if it can't be read. Never verified here — the server does that. */
export function tokenUserId(token: string | null | undefined): string {
  try {
    const part = String(token ?? "").split(".")[1];
    if (!part) return "";
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
    const json = typeof atob === "function" ? atob(b64) : Buffer.from(b64, "base64").toString("binary");
    const sub = JSON.parse(json)?.sub;
    return typeof sub === "string" ? sub : "";
  } catch {
    return "";
  }
}

/** True when the new token belongs to a different person than the old one (a renewal for the same person is not a change). */
export function isDifferentPerson(oldToken: string | null | undefined, newToken: string | null | undefined): boolean {
  if (!oldToken || !newToken || oldToken === newToken) return false;
  const a = tokenUserId(oldToken), b = tokenUserId(newToken);
  if (!a || !b) return true; // can't tell ⇒ treat as a change (safe side: reload, never show old data)
  return a !== b;
}

export function announcePersonChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PERSON_CHANGED));
}

/**
 * Website (not inside the app): watch the browser's sign-in. Signing out, or a different account signing
 * in (this tab, another tab, or after the tab was in the background) ⇒ PERSON_CHANGED. Returns the unsubscribe.
 */
export function followWebSignIn(): () => void {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (typeof window === "undefined" || !url || !key) return () => {};
  const sb = createBrowserClient(url, key);
  let known: string | null | undefined; // undefined = not read yet
  const see = (id: string | null) => {
    if (known === undefined) { known = id; return; }
    if (id !== known) { known = id; announcePersonChanged(); }
  };
  void sb.auth.getSession().then(({ data }) => see(data.session?.user?.id ?? null)).catch(() => {});
  const { data: sub } = sb.auth.onAuthStateChange((_e, session) => see(session?.user?.id ?? null));
  const onVisible = () => {
    if (document.visibilityState !== "visible") return;
    void sb.auth.getSession().then(({ data }) => see(data.session?.user?.id ?? null)).catch(() => {});
  };
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("focus", onVisible);
  return () => {
    sub.subscription.unsubscribe();
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("focus", onVisible);
  };
}
