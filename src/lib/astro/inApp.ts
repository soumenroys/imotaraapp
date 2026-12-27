"use client";
// #334 app (owner 26 Dec 2026, option A + tab after Trends): "Your stars" inside the Android app is this
// same page at /embed/stars, signed in with the app's own token (same contract as /embed/call and
// /embed/family: window.__IMOTARA_APP_TOKEN before load, {type:"token"} when it renews; no cookies).
import { tellApp } from "@/lib/connect/useAppToken";
import { announcePersonChanged, isDifferentPerson } from "@/lib/astro/personSwitch";

/** The app's token when the page runs inside the app, else "". */
export function appToken(): string {
  if (typeof window === "undefined") return "";
  return window.__IMOTARA_APP_TOKEN || "";
}

/** Inside the app? (the page was opened at /embed/stars with a token) */
export function inApp(): boolean {
  return typeof window !== "undefined" && window.location.pathname.startsWith("/embed/") && Boolean(appToken());
}

/** Keep window.__IMOTARA_APP_TOKEN current when the app renews the token. Returns the unsubscribe. */
export function followAppToken(): () => void {
  const onMsg = (ev: MessageEvent | Event) => {
    try {
      const raw = (ev as MessageEvent).data;
      const m = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (m && m.type === "token" && typeof m.token === "string" && m.token) {
        const before = window.__IMOTARA_APP_TOKEN || "";
        window.__IMOTARA_APP_TOKEN = m.token;
        // Owner 27 Dec 2026: another person on this phone (sign-out ⇒ fresh guest, or a new sign-in) ⇒
        // the open page forgets the previous person's stars and loads again. A renewal for the same person is quiet.
        if (isDifferentPerson(before, m.token)) announcePersonChanged();
      }
    } catch { /* not ours */ }
  };
  window.addEventListener("message", onMsg);
  document.addEventListener("message", onMsg as EventListener); // Android delivers here
  return () => { window.removeEventListener("message", onMsg); document.removeEventListener("message", onMsg as EventListener); };
}

/** Ask the app to do something the page can't do in the app (open chat with a draft, open plans). */
export function askApp(e: { type: "talk"; text: string } | { type: "upgrade"; to: "credits" | "plus" } | { type: "voice"; lang: string } | { type: "voiceStop" }) {
  tellApp(e);
}

/** TV (#334, option A): /embed/stars?tv=1 inside the TV app. */
export function tvMode(): boolean {
  if (typeof window === "undefined" || !inApp()) return false;
  return new URLSearchParams(window.location.search).get("tv") === "1";
}

/** TV: the app's microphone answers {type:"voice"} with {type:"voiceState", listening} and {type:"voiceText", text} ("" = nothing heard). */
export function followAppVoice(on: { listening: (b: boolean) => void; text: (t: string) => void }): () => void {
  const onMsg = (ev: MessageEvent | Event) => {
    try {
      const raw = (ev as MessageEvent).data;
      const m = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (m?.type === "voiceState") on.listening(m.listening === true);
      else if (m?.type === "voiceText" && typeof m.text === "string") { on.listening(false); on.text(m.text); } // "" = nothing heard
    } catch { /* not ours */ }
  };
  window.addEventListener("message", onMsg);
  document.addEventListener("message", onMsg as EventListener);
  return () => { window.removeEventListener("message", onMsg); document.removeEventListener("message", onMsg as EventListener); };
}

/** #335 (owner 27 Dec 2026): the app's chat → Your stars hands over the person's topic while this page is already
 *  open ({type:"starsDraft", text}); it goes into the question box — the person still presses Send. */
export function followAppDraft(onDraft: (text: string) => void): () => void {
  const onMsg = (ev: MessageEvent | Event) => {
    try {
      const raw = (ev as MessageEvent).data;
      const m = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (m?.type === "starsDraft" && typeof m.text === "string" && m.text.trim()) onDraft(m.text.trim().slice(0, 300));
    } catch { /* not ours */ }
  };
  window.addEventListener("message", onMsg);
  document.addEventListener("message", onMsg as EventListener);
  return () => { window.removeEventListener("message", onMsg); document.removeEventListener("message", onMsg as EventListener); };
}
