"use client";
// #364 (owner 31 Dec 2026): Stories inside the phone/TV app — the website's pages at /embed/stories, signed in with
// the app's own token (like Yoga and Your stars). On TV (?tv=1): a bigger page, a ring on the button the remote is
// on, the first button focused on each page, and the remote's Back key steps back (story ⇒ list ⇒ leave).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { followAppToken, tvMode } from "@/lib/astro/inApp";
import { tellApp } from "@/lib/connect/useAppToken";

export default function EmbedStoriesShell({ children, backTo }: { children: ReactNode; backTo: string | null }) {
  const router = useRouter();
  const [tv, setTv] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => followAppToken(), []);
  useEffect(() => { tellApp({ type: "ready" }); }, []);
  useEffect(() => { const id = window.setTimeout(() => setTv(tvMode()), 0); return () => window.clearTimeout(id); }, []);
  useEffect(() => {
    if (!tv) return;
    const id = window.setTimeout(() => rootRef.current?.querySelector<HTMLElement>("a[href], button")?.focus({ preventScroll: true }), 80);
    const onFocus = (e: FocusEvent) => (e.target as HTMLElement | null)?.scrollIntoView?.({ block: "center" });
    document.addEventListener("focusin", onFocus);
    return () => { window.clearTimeout(id); document.removeEventListener("focusin", onFocus); };
  }, [tv, backTo]);
  useEffect(() => {
    const onMsg = (ev: MessageEvent | Event) => {
      try {
        const raw = (ev as MessageEvent).data;
        const m = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (m?.type !== "back") return;
        if (backTo) router.push(backTo);
        else tellApp({ type: "leave" });
      } catch { /* not ours */ }
    };
    window.addEventListener("message", onMsg);
    document.addEventListener("message", onMsg as EventListener); // Android delivers here
    return () => { window.removeEventListener("message", onMsg); document.removeEventListener("message", onMsg as EventListener); };
  }, [backTo, router]);
  return (
    <div ref={rootRef} className={tv ? "stories-tv px-6 pt-4" : undefined} style={tv ? { zoom: 1.3 } : undefined}>
      {tv && <style>{`.stories-tv button:focus,.stories-tv a:focus{outline:4px solid #fb923c;outline-offset:3px}`}</style>}
      {children}
    </div>
  );
}
