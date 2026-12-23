"use client";
// #309 — one family conversation: chat, audio or video, charged per minute from the
// pair's shared balance. Ringing → Accept/Decline → active (tick each minute) → ended.

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Loader2, PhoneOff, Send } from "lucide-react";
import CallPanel from "@/components/connect/CallPanel";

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

export default function FamilyCallPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [call, setCall] = useState<CallInfo | null>(null);
  const [other, setOther] = useState("");
  const [balance, setBalance] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const lastMsgAt = useRef<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/connect/family/calls/${id}`, { credentials: "include" }).catch(() => null);
    if (!r) return;
    if (r.status === 401) { setError("Please sign in again."); return; }
    const d = await r.json().catch(() => null);
    if (!d?.ok) { setError(d?.error ?? "This conversation could not be opened."); return; }
    setCall(d.call); setOther(d.otherName); setBalance(d.balancePaise);
  }, [id]);

  // State every 4 s (ringing → active → ended), clock every second.
  useEffect(() => {
    void load();
    const t = setInterval(load, 4000);
    const c = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearInterval(t); clearInterval(c); };
  }, [load]);

  const active = call?.status === "active";

  // "Still here" once a minute while active — the server bills by its own clock.
  useEffect(() => {
    if (!active) return;
    const tick = async () => {
      const d = await fetch(`/api/connect/family/calls/${id}/tick`, { method: "POST", credentials: "include" })
        .then((r) => r.json()).catch(() => null);
      if (d?.balancePaise != null) setBalance(d.balancePaise);
      if (d?.status && d.status !== "active") void load();
    };
    const t = setInterval(tick, 60_000);
    return () => clearInterval(t);
  }, [active, id, load]);

  // Chat messages (every mode has the chat box; chat mode is only that).
  useEffect(() => {
    if (!call || call.status === "ringing") return;
    let stop = false;
    const pull = async () => {
      const q = lastMsgAt.current ? `?after=${encodeURIComponent(lastMsgAt.current)}` : "";
      const d = await fetch(`/api/connect/family/calls/${id}/messages${q}`, { credentials: "include" })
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
  }, [call, active, id]);

  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight }); }, [msgs.length]);

  async function act(action: "accept" | "decline" | "end") {
    setBusy(true); setError("");
    const d = await fetch(`/api/connect/family/calls/${id}`, {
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
    const d = await fetch(`/api/connect/family/calls/${id}/messages`, {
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
          {rupees(call.ratePaiseMin)}/min{balance != null && <> · balance {rupees(balance)}</>}
          {active && <> · {mmss}</>}
        </p>
      </header>

      {error && <p className="mb-3 text-xs text-rose-400">{error}</p>}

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

      {active && call.mode !== "chat" && (
        <div className="mb-4">
          <CallPanel sessionId={call.id} mode={call.mode} otherLabel={other}
            tokenUrl={`/api/connect/family/calls/${call.id}/call-token`} />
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
          <p className="text-sm text-zinc-200">{(call.endReason && END_TEXT[call.endReason]) || "This conversation has ended."}</p>
          {call.billedSeconds > 0 && (
            <p className="text-xs text-zinc-400">
              {Math.ceil(call.billedSeconds / 60)} min · {rupees(call.chargedPaise)} from your shared balance
            </p>
          )}
          <button onClick={() => router.push("/connect?tab=family")}
            className="rounded-xl bg-violet-600 px-5 py-2 text-sm font-semibold text-white hover:bg-violet-500">Back to Family</button>
        </div>
      )}
    </main>
  );
}
