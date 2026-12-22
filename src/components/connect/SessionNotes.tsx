"use client";
// src/components/connect/SessionNotes.tsx
// #282 (owner 22 Dec 2026): session notes on the Connect session page.
// • NotesConsentBar — before/during the session: each person turns notes on
//   for THEMSELVES; notes run only when both did. The person sees the price first.
// • NotesAfterSession — after it: this person's own summary + the transcript
//   (open / download), and the person (not the companion) can delete them.
// Everything here is seen only by the two people in the session.

import { useCallback, useEffect, useState } from "react";
import { FileText, Download, Trash2, ChevronDown, ChevronUp } from "lucide-react";

export interface NotesFields {
  notes_available?: boolean;
  notes_user_ok?: boolean;
  notes_companion_ok?: boolean;
  notes_status?: string | null;
  notes_charge?: number | null;
  notes_estimate_30min?: number | null;
}

export function NotesConsentBar({
  sessionId,
  isUser,
  mode,
  notes,
  onChange,
}: {
  sessionId: string;
  isUser: boolean;
  mode: string;
  notes: NotesFields;
  onChange: (n: Partial<NotesFields>) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const mine = isUser ? notes.notes_user_ok === true : notes.notes_companion_ok === true;
  const theirs = isUser ? notes.notes_companion_ok === true : notes.notes_user_ok === true;
  const both = mine && theirs;
  const available = notes.notes_available === true;

  // While waiting for the other person, look every 5 s as well — the live
  // update normally brings their yes at once, this covers a missed one (22 Dec E2E).
  useEffect(() => {
    if (!available || !mine || theirs) return;
    const t = setInterval(async () => {
      try {
        const r = await fetch(`/api/connect/sessions/${sessionId}`, { credentials: "include" });
        const d = await r.json().catch(() => ({}));
        const s = d?.session;
        if (s && typeof s.notes_user_ok === "boolean") onChange({ notes_user_ok: s.notes_user_ok, notes_companion_ok: s.notes_companion_ok });
      } catch { /* try again next time */ }
    }, 5000);
    return () => clearInterval(t);
  }, [available, mine, theirs, sessionId, onChange]);

  if (!available) return null;
  const other = isUser ? "your companion" : "the person";
  const est = notes.notes_estimate_30min;
  const isCall = mode === "audio" || mode === "video";

  async function set(on: boolean) {
    setBusy(true);
    setErr(null);
    // Show the choice at once (the button stayed 'Yes, turn on' for 1–3 s);
    // put it back if saving fails.
    const ownKey = isUser ? "notes_user_ok" : "notes_companion_ok";
    onChange({ [ownKey]: on });
    let saved = false;
    try {
      const res = await fetch(`/api/connect/sessions/${sessionId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_notes", on }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.ok) { setErr(typeof d.error === "string" ? d.error : "Could not change session notes."); return; }
      onChange({ notes_user_ok: d.notes_user_ok, notes_companion_ok: d.notes_companion_ok });
      saved = true;
    } catch {
      setErr("Could not change session notes.");
    } finally {
      if (!saved) onChange({ [ownKey]: !on });
      setBusy(false);
    }
  }

  return (
    <div className="shrink-0 border-b border-white/8 bg-zinc-900/60 px-4 py-2 text-[11px] text-zinc-300">
      <div className="mx-auto flex max-w-xl flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center">
        <span className="inline-flex items-center gap-1 font-medium text-zinc-200">
          <FileText size={12} /> Session notes
        </span>
        <span className="text-zinc-400">
          {both
            ? isCall
              ? "On — a written summary after the session; spoken words become text (sound is not kept)."
              : "On — a written summary after the session."
            : mine
              ? `You said yes · waiting for ${other}.`
              : theirs
                ? `${isUser ? "Your companion" : "The person"} would like a written summary.`
                : "A written summary after the session — only if you both say yes."}
        </span>
        <button
          onClick={() => void set(!mine)}
          disabled={busy}
          className={`rounded-full px-3 py-0.5 font-semibold transition disabled:opacity-50 ${mine ? "bg-white/10 text-zinc-200 hover:bg-white/15" : "bg-violet-600 text-white hover:bg-violet-500"}`}
        >
          {mine ? "Turn off" : "Yes, turn on"}
        </button>
      </div>
      {isUser && !mine && est != null && (
        <p className="mt-1 text-center text-[10px] text-zinc-500">
          Paid by you from this balance: about ₹{est} for a 30-minute session (exact amount on your statement). Only you and your companion can see the notes; you can delete them.
        </p>
      )}
      {!isUser && !mine && (
        <p className="mt-1 text-center text-[10px] text-zinc-500">
          No cost to you. Only you and the person can see the notes; the person can delete them.
        </p>
      )}
      {err && <p className="mt-1 text-center text-[10px] text-rose-300">{err}</p>}
    </div>
  );
}

interface Line { at: string; who: "me" | "other"; kind: "chat" | "speech"; text: string; translated: string | null }
interface SummaryReply { ok?: boolean; status?: string; summary?: string | null; safety?: boolean; charge?: number | null; transcript?: Line[]; error?: string }

export function NotesAfterSession({
  sessionId,
  isUser,
  otherLabel,
  status,
  onEmergency,
  onDeleted,
}: {
  sessionId: string;
  isUser: boolean;
  otherLabel: string;
  status: string | null | undefined;
  onEmergency: () => void;
  onDeleted: () => void;
}) {
  const [data, setData] = useState<SummaryReply | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/connect/sessions/${sessionId}/summary`, { credentials: "include", cache: "no-store" });
      const d = (await res.json().catch(() => ({}))) as SummaryReply;
      if (res.ok && d.ok) setData(d);
    } catch { /* keep what we have */ }
  }, [sessionId]);

  // Load now, and again when the status changes (working → ready arrives live).
  useEffect(() => { if (status && status !== "off") void load(); }, [status, load]);
  // While the summary is being written, look again every 5 s (in case the live update is missed).
  useEffect(() => {
    if (status !== "working") return;
    const t = setInterval(() => void load(), 5000);
    return () => clearInterval(t);
  }, [status, load]);

  if (!status || status === "off") return null;

  if (status === "deleted") {
    return <div className="mx-auto max-w-xl rounded-2xl border border-white/8 bg-white/4 px-4 py-3 text-center text-xs text-zinc-500">Session notes were deleted.</div>;
  }

  const summary = data?.summary ?? null;
  const lines = data?.transcript ?? [];
  const otherName = isUser ? otherLabel : "Person";

  function download() {
    const head = summary ? `Session notes (written automatically — check them)\n\n${summary}\n\n` : "";
    const body = lines.map((l) => {
      const who = l.who === "me" ? "You" : otherName;
      const when = new Date(l.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      return `[${when}] ${who}${l.kind === "speech" ? " (spoken)" : ""}: ${l.text}${l.translated && l.translated !== l.text ? `\n          (${l.translated})` : ""}`;
    }).join("\n");
    const blob = new Blob([`${head}Transcript\n\n${body}\n`], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `imotara-session-${sessionId.slice(0, 8)}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function remove() {
    setBusy(true);
    try {
      const res = await fetch(`/api/connect/sessions/${sessionId}/summary`, { method: "DELETE", credentials: "include" });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.ok) { setData(null); onDeleted(); }
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-violet-500/20 bg-violet-500/5 px-4 py-3 text-sm text-zinc-200">
      <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-violet-300">
        <FileText size={13} /> Session notes
      </div>

      {status === "working" && <p className="text-xs text-zinc-400">Writing your summary… this takes about a minute.</p>}
      {status === "failed" && <p className="text-xs text-zinc-400">The summary could not be written this time. Nothing was charged for it.</p>}
      {status === "empty" && <p className="text-xs text-zinc-400">Nothing was said or written to summarise. Nothing was charged for it.</p>}

      {summary && (
        <>
          <p className="mb-1 text-[10px] uppercase tracking-wider text-zinc-500">Written automatically — please check it</p>
          <div className="whitespace-pre-wrap text-[13px] leading-relaxed">{summary}</div>
          {data?.safety && isUser && (
            <p className="mt-3 rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              If you are not safe right now, please reach out for help.{" "}
              <button onClick={onEmergency} className="font-semibold underline">Emergency help</button>
            </p>
          )}
          {data?.safety && !isUser && (
            <p className="mt-3 rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              Something in this session may need care. Please check in with the person and share emergency help if needed.
            </p>
          )}
          {isUser && data?.charge != null && data.charge > 0 && (
            <p className="mt-2 text-[10px] text-zinc-500">Session notes: ₹{Number(data.charge).toFixed(2)} (from your balance)</p>
          )}
        </>
      )}

      {lines.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button onClick={() => setShowTranscript((v) => !v)} className="inline-flex items-center gap-1 rounded-full bg-white/8 px-3 py-1 text-xs hover:bg-white/12">
            {showTranscript ? <ChevronUp size={12} /> : <ChevronDown size={12} />} {showTranscript ? "Hide transcript" : "Show transcript"}
          </button>
          <button onClick={download} className="inline-flex items-center gap-1 rounded-full bg-white/8 px-3 py-1 text-xs hover:bg-white/12">
            <Download size={12} /> Download
          </button>
          {isUser && !confirmDelete && (
            <button onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1 rounded-full bg-white/8 px-3 py-1 text-xs text-rose-300 hover:bg-white/12">
              <Trash2 size={12} /> Delete notes
            </button>
          )}
          {isUser && confirmDelete && (
            <span className="inline-flex items-center gap-2 text-xs">
              Delete the summary and the spoken text for good?
              <button onClick={() => void remove()} disabled={busy} className="rounded-full bg-rose-600 px-3 py-1 font-semibold text-white disabled:opacity-50">Delete</button>
              <button onClick={() => setConfirmDelete(false)} className="rounded-full bg-white/8 px-3 py-1">Keep</button>
            </span>
          )}
        </div>
      )}

      {showTranscript && (
        <div className="mt-3 max-h-80 space-y-1.5 overflow-y-auto rounded-xl bg-black/30 p-3 text-xs">
          {lines.map((l, i) => (
            <p key={i}>
              <span className="font-semibold text-zinc-400">{l.who === "me" ? "You" : otherName}{l.kind === "speech" ? " 🎙" : ""}: </span>
              {l.text}
              {l.translated && l.translated !== l.text && <span className="block pl-4 text-zinc-500">{l.translated}</span>}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
