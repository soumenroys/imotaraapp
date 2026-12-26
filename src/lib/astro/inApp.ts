"use client";
// #334 app (owner 26 Dec 2026, option A + tab after Trends): "Your stars" inside the Android app is this
// same page at /embed/stars, signed in with the app's own token (same contract as /embed/call and
// /embed/family: window.__IMOTARA_APP_TOKEN before load, {type:"token"} when it renews; no cookies).
import { tellApp } from "@/lib/connect/useAppToken";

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
      if (m && m.type === "token" && typeof m.token === "string" && m.token) window.__IMOTARA_APP_TOKEN = m.token;
    } catch { /* not ours */ }
  };
  window.addEventListener("message", onMsg);
  document.addEventListener("message", onMsg as EventListener); // Android delivers here
  return () => { window.removeEventListener("message", onMsg); document.removeEventListener("message", onMsg as EventListener); };
}

/** Ask the app to do something the page can't do in the app (open chat with a draft, open plans). */
export function askApp(e: { type: "talk"; text: string } | { type: "upgrade"; to: "credits" | "plus" }) {
  tellApp(e);
}
