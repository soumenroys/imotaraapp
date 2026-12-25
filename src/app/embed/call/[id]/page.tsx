"use client";
// #281 app (owner 22 Dec, option B): the Connect audio/video call, opened INSIDE
// the Android / iPhone app (embedded page). The app:
//   • puts its own sign-in token in window.__IMOTARA_APP_TOKEN before the page
//     loads, and sends a fresh one as {type:"token"} when it renews — every
//     request here carries it (no cookies are used)
//   • sends {type:"leave"} from its own Leave button: we hang up properly
//     (the other side sees at once) and answer with phase "left" (#305)
//   • keeps the session (chat + billing ticks) on its own screen underneath
//   • receives our events: phase changes, "media-refused" (⇒ it opens the
//     phone's own browser instead), "ended", "not-callable"
// The server checks everything (participant, billing fresh, mode) as for the web.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import CallPanel, { type CallEvent } from "@/components/connect/CallPanel";
import { COMPANION_PING_MS } from "@/lib/connect/companionPresence";

declare global {
  interface Window {
    __IMOTARA_APP_TOKEN?: string;
    ReactNativeWebView?: { postMessage(m: string): void };
  }
}

type AppEvent = CallEvent | { type: "ended" } | { type: "not-callable"; reason: string } | { type: "ready" };

function tellApp(e: AppEvent) {
  try { window.ReactNativeWebView?.postMessage(JSON.stringify(e)); } catch { /* not in the app */ }
}

interface SessionLite {
  status?: string;
  mode?: string | null;
  user_lang?: string | null;
  consultant_lang?: string | null;
  notes_user_ok?: boolean;
  notes_companion_ok?: boolean;
}

export default function EmbeddedCallPage() {
  const { id } = useParams<{ id: string }>();
  const q = useSearchParams();
  const isUser = q.get("role") !== "companion";
  const otherLabel = (q.get("other") ?? "").slice(0, 60) || (isUser ? "your companion" : "the person");

  const tokenRef = useRef<string>("");
  const [hasToken, setHasToken] = useState(false);
  const [session, setSession] = useState<SessionLite | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** #305: the app's own Leave button asks the call to end properly first. */
  const [leaveRequest, setLeaveRequest] = useState(0);

  // The app's token: injected before load, renewed by message.
  useEffect(() => {
    if (window.__IMOTARA_APP_TOKEN) { tokenRef.current = window.__IMOTARA_APP_TOKEN; setHasToken(true); }
    // Fallback (owner 22 Dec, B → A): the app opened this page in the phone's
    // OWN browser, token after "#" (never sent to any server). Take it and wipe
    // it from the address bar and history at once.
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
        if (m && m.type === "token" && typeof m.token === "string" && m.token) { tokenRef.current = m.token; setHasToken(true); }
        if (m && m.type === "leave") setLeaveRequest((n) => n + 1);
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

  // Session state: mode, notes, and whether it is still running.
  useEffect(() => {
    if (!hasToken || !id) return;
    let stop = false;
    const load = async () => {
      try {
        const r = await apiFetch(`/api/connect/sessions/${id}`);
        const d = await r.json().catch(() => ({}));
        if (stop) return;
        if (!r.ok || !d?.session) { setProblem("This call could not be opened."); tellApp({ type: "not-callable", reason: `http-${r.status}` }); return; }
        const s = d.session as SessionLite;
        setSession(s);
        if (s.mode !== "audio" && s.mode !== "video") { setProblem("This session has no call."); tellApp({ type: "not-callable", reason: "chat" }); }
        else if (s.status !== "active") { tellApp({ type: "ended" }); }
      } catch { /* try again next round */ }
    };
    void load();
    const t = setInterval(load, 15_000);
    return () => { stop = true; clearInterval(t); };
  }, [hasToken, id, apiFetch]);

  useEffect(() => { tellApp({ type: "ready" }); }, []);

  // #332 P7: the companion's side says "still here" while the call is open.
  // This page is served by the website, so app builds already in the stores
  // ping too while they are in a call. The server answers 403 to the user.
  const sessionActive = session?.status === "active";
  useEffect(() => {
    if (isUser || !hasToken || !id || !sessionActive) return;
    const ping = () => { void apiFetch(`/api/connect/sessions/${id}/presence`, { method: "POST" }).catch(() => {}); };
    ping();
    const t = setInterval(ping, COMPANION_PING_MS);
    return () => clearInterval(t);
  }, [isUser, hasToken, id, sessionActive, apiFetch]);


  const mode = session?.mode === "video" ? "video" : "audio";
  const notesOn = session?.notes_user_ok === true && session?.notes_companion_ok === true;
  const speechLang = isUser ? session?.user_lang ?? null : session?.consultant_lang ?? null;
  const active = session?.status === "active" && (session?.mode === "audio" || session?.mode === "video");
  const onEvent = useMemo(() => (e: CallEvent) => tellApp(e), []);

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-black text-zinc-100">
      {!hasToken ? (
        <p className="m-auto px-6 text-center text-sm text-zinc-400">Opening the call…</p>
      ) : problem ? (
        <p className="m-auto px-6 text-center text-sm text-zinc-300">{problem}</p>
      ) : !session ? (
        <p className="m-auto px-6 text-center text-sm text-zinc-400">Opening the call…</p>
      ) : !active ? (
        <p className="m-auto px-6 text-center text-sm text-zinc-300">This session has ended.</p>
      ) : (
        <CallPanel
          sessionId={id}
          mode={mode}
          otherLabel={otherLabel}
          notesOn={notesOn}
          speechLang={speechLang}
          apiFetch={apiFetch}
          onEvent={onEvent}
          autoStart
          fullScreen
          leaveRequest={leaveRequest}
        />
      )}
    </div>
  );
}
