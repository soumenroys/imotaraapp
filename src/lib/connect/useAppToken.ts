"use client";
// #309 app: the sign-in token for pages shown INSIDE the phone apps (embedded pages).
// Same contract as /embed/call (#281): the app puts its token in
// window.__IMOTARA_APP_TOKEN before the page loads and sends {type:"token"} when it
// renews. Fallback: the phone's own browser, token after "#" (never sent to a
// server), wiped from the address bar at once. No cookies are used.
import { useCallback, useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    __IMOTARA_APP_TOKEN?: string;
    ReactNativeWebView?: { postMessage(m: string): void };
  }
}

/** Send one event to the app (ignored outside the app). */
export function tellApp(e: Record<string, unknown>) {
  try { window.ReactNativeWebView?.postMessage(JSON.stringify(e)); } catch { /* not in the app */ }
}

type Listener = (m: Record<string, unknown>) => void;

export function useAppToken() {
  const tokenRef = useRef("");
  const [hasToken, setHasToken] = useState(false);
  const listeners = useRef(new Set<Listener>());

  useEffect(() => {
    if (window.__IMOTARA_APP_TOKEN) { tokenRef.current = window.__IMOTARA_APP_TOKEN; setHasToken(true); }
    else {
      const m = window.location.hash.match(/(?:^#|&)t=([^&]+)/);
      if (m) {
        tokenRef.current = decodeURIComponent(m[1]);
        setHasToken(true);
        try { window.history.replaceState(null, "", window.location.pathname + window.location.search); } catch { /* ignore */ }
      }
    }
    const onMsg = (ev: MessageEvent | Event) => {
      const raw = (ev as MessageEvent).data;
      try {
        const m = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (!m || typeof m !== "object") return;
        if (m.type === "token" && typeof m.token === "string" && m.token) { tokenRef.current = m.token; setHasToken(true); }
        listeners.current.forEach((l) => l(m));
      } catch { /* not ours */ }
    };
    window.addEventListener("message", onMsg);
    document.addEventListener("message", onMsg as EventListener); // Android delivers here
    return () => { window.removeEventListener("message", onMsg); document.removeEventListener("message", onMsg as EventListener); };
  }, []);

  const apiFetch = useCallback((url: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (tokenRef.current) headers.set("Authorization", `Bearer ${tokenRef.current}`);
    return fetch(url, { ...init, headers, credentials: "omit" });
  }, []);

  /** Listen to messages from the app; returns the unsubscribe. */
  const onAppMessage = useCallback((l: Listener) => {
    listeners.current.add(l);
    return () => { listeners.current.delete(l); };
  }, []);

  return { hasToken, apiFetch, onAppMessage };
}
