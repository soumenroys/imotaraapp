"use client";
// #309 — one family conversation (shared by the web page and the app's embedded page): chat, audio or video, charged per minute from the
// pair's shared balance. Ringing → Accept/Decline → active (tick each minute) → ended.

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, PhoneOff, Send } from "lucide-react";
import CallPanel, { type CallEvent } from "@/components/connect/CallPanel";
import { useScreenAwake } from "@/lib/connect/useScreenAwake";

interface CallInfo {
  id: string;
  mode: "chat" | "audio" | "video";
  status: "ringing" | "active" | "ended" | "missed" | "declined" | "failed";
  incoming: boolean;
  ratePaiseMin: number;
  startedAt: string | null;
  billedSeconds: number;
  chargedPaise: number;
  endReason: string | null;
}
interface Msg { id: string; mine: boolean; body: string; createdAt: string }

const rupees = (p: number) => `₹${(p / 100).toFixed(2)}`;
const MODE_LABEL = { chat: "Chat", audio: "Audio call", video: "Video call" } as const;
const END_TEXT: Record<string, string> = {
  balance: "The shared balance ran out. Add money on the Family tab to talk again.",
  declined: "They could not answer now.",
  no_answer: "No answer.",
  cancelled: "Call cancelled.",
  left: "The call ended because nobody was connected.",
  link_not_live: "This family connection is not active now.",
};
// The person who was called sees their own side of it (24 Dec test: the one
// who pressed "Not now" was told "They could not answer now").
const END_TEXT_INCOMING: Record<string, string> = {
  declined: "You chose not now. You can call them back from the Family tab.",
  no_answer: "You missed this call. You can call them back from the Family tab.",
};

/** Sent once into the chat when this side has no microphone/camera (#326). */
export const NO_MEDIA_NOTE = "(My device has no microphone or camera for this call, or it was not allowed. I will write here — please write back.)";
export function noMediaWarning(mode: "audio" | "video"): string {
  return mode === "video"
    ? "Video is not available on this device: it has no camera or microphone, or they were not allowed."
    : "Audio is not available on this device: it has no microphone, or it was not allowed.";
}
/** Minutes the shared balance still covers at this rate. */
export function familyMinutesLeft(balancePaise: number, ratePaiseMin: number): number {
  return ratePaiseMin > 0 ? Math.floor(balancePaise / ratePaiseMin) : 0;
}
/** Warn when the shared balance covers fewer minutes than this. */
export const LOW_BALANCE_MINUTES = 3;
export function lowBalanceText(minutes: number, canAddMoney: boolean, tokens = false): string {
  const left = minutes <= 0 ? "less than a minute" : minutes === 1 ? "about 1 minute" : `about ${minutes} minutes`;
  const what = tokens ? "tokens" : "money";
  return `The ${tokens ? "family" : "shared"} balance has ${left} left. The call ends when it runs out` +
    (canAddMoney ? ` — you can add ${what} on the Family tab.` : ` — your family member can add ${what}.`);
}
/** #361 step 21: a token-mode call — the server says "≈ N minutes" and when to warn (2 minutes or fewer). */
export interface TokenMinutes { minutesLeft: number; warn: boolean; rateTokensMin?: number }
export function tokenMinutesFrom(d: unknown): TokenMinutes | null {
  const o = d as { minutesLeft?: unknown; warn?: unknown; rateTokensMin?: unknown } | null;
  if (!o || typeof o.minutesLeft !== "number" || typeof o.warn !== "boolean") return null;
  return { minutesLeft: o.minutesLeft, warn: o.warn, ...(typeof o.rateTokensMin === "number" && { rateTokensMin: o.rateTokensMin }) };
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
const plainFetch: Fetcher = (u, i) => fetch(u, i);

export default function FamilyCallView({ id, apiFetch = plainFetch, onBack, onCallEvent, onStatus, mediaReady, endRequest = 0, canAddMoney = true }: {
  id: string;
  /** The app's embedded page passes a fetch that carries its sign-in token. */
  apiFetch?: Fetcher;
  onBack: () => void;
  onCallEvent?: (e: CallEvent) => void;
  // ── Inside the phone app only ──
  /** Told each time the call's status changes (ringing / active / ended …). */
  onStatus?: (status: string) => void;
  /** Ask the phone for the microphone (and camera) before the call starts. */
  mediaReady?: (mode: "audio" | "video") => Promise<boolean>;
  /** Goes up by one when the app's Back asks to end the conversation. */
  endRequest?: number;
  /** False in the iPhone app: money is not added there (see FamilyTab). */
  canAddMoney?: boolean;
}) {
  const [call, setCall] = useState<CallInfo | null>(null);
  const [other, setOther] = useState("");
  const [balance, setBalance] = useState<number | null>(null);
  const [tokenMin, setTokenMin] = useState<TokenMinutes | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const lastMsgAt = useRef<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const r = await apiFetch(`/api/connect/family/calls/${id}`, { credentials: "include" }).catch(() => null);
    if (!r) return;
    if (r.status === 401) { setError("Please sign in again."); return; }
    const d = await r.json().catch(() => null);
    if (!d?.ok) { setError(d?.error ?? "This conversation could not be opened."); return; }
    setCall(d.call); setOther(d.otherName); setBalance(d.balancePaise);
    const tm = tokenMinutesFrom(d);
    if (tm) setTokenMin(tm);
  }, [id, apiFetch]);

  // State every 4 s (ringing → active → ended), clock every second.
  useEffect(() => {
    void load();
    const t = setInterval(load, 4000);
    const c = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(t); clearInterval(c); };
  }, [load]);

  const active = call?.status === "active";

  useEffect(() => { if (call?.status) onStatus?.(call.status); }, [call?.status, onStatus]);

  // Phone permission first (app only): null = not asked yet.
  const [mediaOk, setMediaOk] = useState<boolean | null>(null);
  const callMode = call?.mode;
  // The call panel could not use the microphone/camera (no device, or not allowed).
  const [panelRefused, setPanelRefused] = useState(false);
  const onPanelEvent = useCallback((e: CallEvent) => {
    if (e.type === "media-refused") setPanelRefused(true);
    else if (e.type === "phase" && e.phase === "in-call") setPanelRefused(false); // allowed on a retry
    onCallEvent?.(e);
  }, [onCallEvent]);
  const noMedia = active && callMode !== "chat" && ((!!mediaReady && mediaOk === false) || panelRefused);

  // Owner 24 Dec (#326): the call stays at the price chosen when it started; this
  // side is told so, and the other person gets one note in the chat (they would
  // otherwise talk into a call nobody hears).
  const noMediaSent = useRef(false);
  useEffect(() => {
    if (!noMedia || noMediaSent.current) return;
    noMediaSent.current = true;
    void apiFetch(`/api/connect/family/calls/${id}/messages`, {
      method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: NO_MEDIA_NOTE }),
    }).catch(() => null);
  }, [noMedia, id, apiFetch]);
  // Audio/video need this page's OWN headers (camera + the calling service,
  // next.config.ts). Arriving by a move inside the site keeps the previous
  // page's strict headers, so the call cannot start — reload once, as the
  // Connect session page does (#281). Found in the 24 Dec 2026 #309 test.
  const reloadingRef = useRef(false);
  useEffect(() => {
    if (!callMode || callMode === "chat") return;
    try {
      const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      const loadedAt = nav ? new URL(nav.name).pathname : null;
      if (loadedAt && loadedAt !== window.location.pathname) { reloadingRef.current = true; window.location.reload(); }
    } catch { /* no navigation timing: leave the page as it is */ }
  }, [callMode]);
  useEffect(() => {
    if (reloadingRef.current) return;
    if (!active || !mediaReady || callMode === "chat" || !callMode || mediaOk !== null) return;
    let stop = false;
    void mediaReady(callMode).then((ok) => { if (!stop) setMediaOk(ok); });
    return () => { stop = true; };
  }, [active, mediaReady, callMode, mediaOk]);

  // Keep the screen on while the conversation is on (24 Dec Android screen-off test).
  useScreenAwake(active);

  // "Still here" once a minute while active — the server bills by its own clock.
  useEffect(() => {
    if (!active) return;
    const tick = async () => {
      const d = await apiFetch(`/api/connect/family/calls/${id}/tick`, { method: "POST", credentials: "include" })
        .then((r) => r.json()).catch(() => null);
      if (d?.balancePaise != null) setBalance(d.balancePaise);
      const tm = tokenMinutesFrom(d);
      if (tm) setTokenMin((old) => ({ ...tm, rateTokensMin: old?.rateTokensMin }));
      if (d?.status && d.status !== "active") void load();
    };
    const t = setInterval(tick, 60_000);
    return () => clearInterval(t);
  }, [active, id, load, apiFetch]);

  // Chat messages (every mode has the chat box; chat mode is only that).
  useEffect(() => {
    if (!call || call.status === "ringing") return;
    let stop = false;
    const pull = async () => {
      const q = lastMsgAt.current ? `?after=${encodeURIComponent(lastMsgAt.current)}` : "";
      const d = await apiFetch(`/api/connect/family/calls/${id}/messages${q}`, { credentials: "include" })
        .then((r) => r.json()).catch(() => null);
      if (stop || !d?.ok || !d.messages?.length) return;
      setMsgs((p) => {
        const seen = new Set(p.map((m) => m.id));
        return [...p, ...d.messages.filter((m: Msg) => !seen.has(m.id))];
      });
      lastMsgAt.current = d.messages[d.messages.length - 1].createdAt;
    };
    void pull();
    const t = active ? setInterval(pull, 3000) : null;
    return () => { stop = true; if (t) clearInterval(t); };
  }, [call, active, id, apiFetch]);

  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight }); }, [msgs.length]);

  // The app's Back, confirmed: end it (for a ringing incoming call: decline).
  const lastEnd = useRef(endRequest);
  useEffect(() => {
    if (endRequest === lastEnd.current) return;
    lastEnd.current = endRequest;
    if (call && (call.status === "active" || call.status === "ringing")) void act(call.status === "ringing" && call.incoming ? "decline" : "end");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endRequest]);

  async function act(action: "accept" | "decline" | "end") {
    setBusy(true); setError("");
    const d = await apiFetch(`/api/connect/family/calls/${id}`, {
      method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    }).then((r) => r.json()).catch(() => null);
    setBusy(false);
    if (!d?.ok && d?.error) setError(d.error);
    await load();
  }

  async function send() {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    const d = await apiFetch(`/api/connect/family/calls/${id}/messages`, {
      method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: text }),
    }).then((r) => r.json()).catch(() => null);
    if (!d?.ok) { setError(d?.error ?? "Could not send."); setDraft(text); return; }
    setMsgs((p) => p.some((m) => m.id === d.id) ? p : [...p, { id: d.id, mine: true, body: text, createdAt: d.createdAt }]);
    lastMsgAt.current = d.createdAt;
  }

  if (!call) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        {error ? <p className="text-sm text-rose-400">{error}</p> : <Loader2 className="mx-auto animate-spin text-zinc-500" />}
      </main>
    );
  }

  const elapsed = call.startedAt ? Math.max(0, Math.floor((now - Date.parse(call.startedAt)) / 1000)) : 0;
  const mmss = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
  const ended = !["ringing", "active"].includes(call.status);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 text-zinc-50">
      <header className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">Family · {MODE_LABEL[call.mode]}</p>
          <h1 className="text-xl font-semibold">{other}</h1>
        </div>
        <p className="text-xs text-zinc-400">
          {tokenMin
            ? <>{tokenMin.rateTokensMin != null && <>{tokenMin.rateTokensMin} {tokenMin.rateTokensMin === 1 ? "token" : "tokens"} a minute · </>}≈ {tokenMin.minutesLeft} min left</>
            : <>{rupees(call.ratePaiseMin)}/min{balance != null && <> · balance {rupees(balance)}</>}</>}
          {active && <> · {mmss}</>}
        </p>
      </header>

      {error && <p className="mb-3 text-xs text-rose-400">{error}</p>}
      {active && (tokenMin
        ? tokenMin.warn && (
          <p role="status" className="mb-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-center text-xs text-amber-100">
            {lowBalanceText(tokenMin.minutesLeft, canAddMoney, true)}
          </p>
        )
        : balance != null && familyMinutesLeft(balance, call.ratePaiseMin) < LOW_BALANCE_MINUTES && (
          <p role="status" className="mb-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-center text-xs text-amber-100">
            {lowBalanceText(familyMinutesLeft(balance, call.ratePaiseMin), canAddMoney)}
          </p>
        ))}

      {call.status === "ringing" && (
        <div className="imotara-glass-card space-y-4 rounded-2xl p-8 text-center">
          <p className="text-sm text-zinc-300">
            {call.incoming ? `${other} wants to talk (${MODE_LABEL[call.mode].toLowerCase()}).` : `Calling ${other}…`}
          </p>
          <div className="flex justify-center gap-3">
            {call.incoming && (
              <button disabled={busy} onClick={() => act("accept")}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50">Accept</button>
            )}
            <button disabled={busy} onClick={() => act(call.incoming ? "decline" : "end")}
              className="rounded-xl border border-white/15 px-5 py-2.5 text-sm text-zinc-300 hover:bg-white/5 disabled:opacity-50">
              {call.incoming ? "Not now" : "Cancel"}
            </button>
          </div>
          <p className="text-[11px] text-zinc-500">Charged per minute from your shared balance, only once you both join.</p>
        </div>
      )}

      {noMedia && (
        <div role="alert" className="mb-4 space-y-1 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-center text-sm text-amber-100">
          <p>{noMediaWarning(call.mode as "audio" | "video")}</p>
          <p className="text-xs text-amber-200/80">
            This stays {call.mode === "audio" ? "an audio" : "a video"} call, charged at {rupees(call.ratePaiseMin)}/min as chosen. You can keep talking by text below.
          </p>
        </div>
      )}
      {/* Kept on a refusal in the browser: its "try again" works once allowed. */}
      {active && call.mode !== "chat" && (!mediaReady || mediaOk === true) && (
        <div className="mb-4">
          <CallPanel sessionId={call.id} mode={call.mode} otherLabel={other}
            tokenUrl={`/api/connect/family/calls/${call.id}/call-token`}
            apiFetch={apiFetch === plainFetch ? undefined : apiFetch} onEvent={onPanelEvent} />
        </div>
      )}

      {(active || (ended && msgs.length > 0)) && (
        <section className="imotara-glass-card flex flex-col rounded-2xl p-4">
          <div ref={listRef} className="mb-3 max-h-[50vh] min-h-[8rem] space-y-2 overflow-y-auto">
            {msgs.length === 0 && <p className="py-6 text-center text-xs text-zinc-500">Say hello 👋</p>}
            {msgs.map((m) => (
              <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
                <p className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${m.mine ? "bg-violet-600/80 text-white" : "bg-white/10 text-zinc-100"}`}>{m.body}</p>
              </div>
            ))}
          </div>
          {active && (
            <div className="flex gap-2">
              <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={4000}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
                placeholder="Write a message" aria-label="Message"
                className="flex-1 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm text-zinc-100 placeholder-zinc-500" />
              <button onClick={() => void send()} aria-label="Send" className="rounded-xl bg-violet-600 px-3 text-white hover:bg-violet-500"><Send size={16} /></button>
            </div>
          )}
        </section>
      )}

      {active && (
        <div className="mt-4 flex justify-center">
          <button disabled={busy} onClick={() => act("end")}
            className="flex items-center gap-2 rounded-xl bg-rose-600/80 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-600 disabled:opacity-50">
            <PhoneOff size={16} /> End
          </button>
        </div>
      )}

      {ended && (
        <div className="imotara-glass-card mt-4 space-y-3 rounded-2xl p-6 text-center">
          <p className="text-sm text-zinc-200">{call.endReason === "balance" && !canAddMoney
            ? "The shared balance ran out. Your family member can add money to it."
            : (call.endReason && ((call.incoming && END_TEXT_INCOMING[call.endReason]) || END_TEXT[call.endReason])) || "This conversation has ended."}</p>
          {call.billedSeconds > 0 && (
            <p className="text-xs text-zinc-400">
              {Math.ceil(call.billedSeconds / 60)} min · {rupees(call.chargedPaise)} from your shared balance
            </p>
          )}
          <button onClick={onBack}
            className="rounded-xl bg-violet-600 px-5 py-2 text-sm font-semibold text-white hover:bg-violet-500">Back to Family</button>
        </div>
      )}
    </main>
  );
}
