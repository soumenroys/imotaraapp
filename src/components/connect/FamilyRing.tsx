"use client";
// Web site-wide family ring (owner 25 Dec 2026). Before, a family call rang on
// the website only while the Family tab was open. Now a small card shows on
// EVERY page: "Asha wants to talk (audio call). Answer / Not now".
//   • only for a signed-in, non-guest person who HAS family (the server says
//     hasFamily; re-asked every 10 min, remembered per person in this browser)
//     — guests and people without family send no repeated checks;
//   • looks every 15 s only while the tab is visible;
//   • quiet on the Family tab (it shows the call), the call page and /embed/;
//   • the card goes away by itself when the caller hangs up or it is answered.
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import {
  familyRingText, isFamilyTabOpen, ringHiddenOn, RING_POLL_MS, RING_RECHECK_FAMILY_MS,
} from "@/lib/connect/familyRingState";

interface Ringing { id: string; mode: string; fromName?: string }
const FAMILY_KEY = "imotara.familyRing.v1"; // { [userId]: { has: boolean, at: number } }

function remembered(userId: string): { has: boolean; at: number } | null {
  try { return (JSON.parse(localStorage.getItem(FAMILY_KEY) ?? "{}") as Record<string, { has: boolean; at: number }>)[userId] ?? null; }
  catch { return null; }
}
function remember(userId: string, has: boolean) {
  try { localStorage.setItem(FAMILY_KEY, JSON.stringify({ [userId]: { has, at: Date.now() } })); } catch { /* private mode */ }
}

export default function FamilyRing() {
  const pathname = usePathname();
  const [call, setCall] = useState<Ringing | null>(null);
  const dismissed = useRef(new Set<string>());
  const hidden = ringHiddenOn(pathname);

  useEffect(() => {
    if (hidden) { setCall(null); return; }
    const sb = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let userId: string | null = null;

    const check = async () => {
      if (!alive || !userId) return;
      if (document.visibilityState !== "visible") return;
      const known = remembered(userId);
      const askFamily = !known || Date.now() - known.at > RING_RECHECK_FAMILY_MS;
      if (known && !known.has && !askFamily) { setCall(null); return; }
      try {
        const r = await fetch(`/api/connect/family/calls${askFamily ? "?ring=1" : ""}`, { credentials: "include" });
        if (r.status === 401) { userId = null; setCall(null); return; }
        if (!r.ok) return;
        const d = await r.json();
        if (askFamily) remember(userId, d?.hasFamily === true);
        if (askFamily && d?.hasFamily !== true) { setCall(null); return; }
        const ring = ((d?.calls ?? []) as { id: string; mode: string; status: string; incoming: boolean; fromName?: string }[])
          .find((c) => c.incoming && c.status === "ringing" && !dismissed.current.has(c.id));
        if (!alive) return;
        setCall(ring && !isFamilyTabOpen() ? { id: ring.id, mode: ring.mode, fromName: ring.fromName } : null);
      } catch { /* quiet — next round */ }
    };
    const loop = async () => {
      await check();
      if (alive) timer = setTimeout(loop, RING_POLL_MS);
    };
    const start = (u: { id: string; is_anonymous?: boolean } | null | undefined) => {
      const next = u && !u.is_anonymous ? u.id : null;
      if (next === userId) return;
      userId = next;
      if (!userId) { setCall(null); return; }
      void check();
    };

    void sb.auth.getUser().then(({ data }) => { start(data.user); void loop(); });
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => start(session?.user));
    const onVisible = () => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      sub.subscription.unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [hidden]);

  // The tab title says so too, for a person on another tab of the same window.
  useEffect(() => {
    if (!call) return;
    const before = document.title;
    document.title = `Family call · ${before}`;
    return () => { document.title = before; };
  }, [call]);

  if (hidden || !call) return null;
  return (
    <div role="alertdialog" aria-live="assertive" aria-label="Family call"
      // Fixed colours: the light theme re-maps text-zinc-* classes, and this
      // card is dark in both themes (same look as the Family tab's call card).
      style={{ backgroundColor: "rgba(24,24,27,0.96)", color: "#f4f4f5" }}
      className="fixed inset-x-4 bottom-24 z-[90] mx-auto flex max-w-md flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 p-4 shadow-xl backdrop-blur sm:bottom-6">
      <p className="text-sm" style={{ color: "#f4f4f5" }}>{familyRingText(call.fromName, call.mode)}</p>
      <div className="flex gap-2">
        <button
          onClick={() => { dismissed.current.add(call.id); setCall(null); }}
          style={{ color: "#e4e4e7", borderColor: "#52525b" }}
          className="rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-white/10">
          Not now
        </button>
        <button
          autoFocus
          // A full page load, not router.push: the call page needs its own headers.
          onClick={() => window.location.assign(`/connect/family/call/${call.id}`)}
          className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500">
          Answer
        </button>
      </div>
    </div>
  );
}
