"use client";

// #359 part 2 — Payments & renewals, under the service tiles. Owner picked
// "A + B together" (29 Dec 2026): problems + every paid service (editable) on
// the left, the next 60 days of due dates on the right. Owner login only.

import { useCallback, useEffect, useState } from "react";
import { Card, Chip } from "@/app/admin/_components/ui";

type Paid = {
  id: number; name: string; used_for: string | null; how_paid: string | null; amount: string | null;
  last_paid_on: string | null; next_due_on: string | null; due_note: string | null;
  status: "ok" | "watch" | "problem"; status_note: string | null; service_id: string | null; sort: number;
};
type Event = { id: number; name: string; what: string; happened_on: string; status: "open" | "resolved"; resolution: string | null };

const EMPTY: Partial<Paid> = { name: "", used_for: "", how_paid: "", amount: "", last_paid_on: "", next_due_on: "", due_note: "", status: "ok", status_note: "", sort: 100 };
const TONE = { ok: "green", watch: "amber", problem: "rose" } as const;

function fmt(d: string | null): string {
  if (!d) return "—";
  return new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
function daysFromToday(d: string): number {
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  return Math.round((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
}

export function PaymentsRenewals() {
  const [rows, setRows] = useState<Paid[] | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Partial<Paid> | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/paid-services", { credentials: "same-origin" });
      const json = await res.json();
      if (res.status === 403) { setError("owner-only"); return; }
      if (!res.ok) { setError(json.error ?? "Could not read the payment list."); return; }
      setError("");
      setRows(json.services ?? []);
      setEvents(json.events ?? []);
    } catch { setError("Could not reach the server."); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function save() {
    if (!editing?.name) return;
    setSaving(true);
    const res = await fetch("/api/admin/paid-services", {
      method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ table: "services", row: editing }),
    });
    setSaving(false);
    if (res.ok) { setEditing(null); void load(); } else { setError((await res.json()).error ?? "Could not save."); }
  }

  async function remove(id: number) {
    if (!window.confirm("Remove this payment from the list?")) return;
    await fetch(`/api/admin/paid-services?table=services&id=${id}`, { method: "DELETE", credentials: "same-origin" });
    setEditing(null);
    void load();
  }

  async function resolveEvent(e: Event) {
    const resolution = window.prompt("How was it resolved? (e.g. \"paid 29 Dec\")", e.resolution ?? "");
    if (resolution === null) return;
    await fetch("/api/admin/paid-services", {
      method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ table: "events", row: { ...e, status: "resolved", resolution } }),
    });
    void load();
  }

  if (error === "owner-only") return null; // ⛔ Other admins see the tiles, not the money.

  const list = rows ?? [];
  const openProblems = events.filter((e) => e.status === "open").length + list.filter((r) => r.status === "problem").length;
  const due30 = list.filter((r) => r.next_due_on && daysFromToday(r.next_due_on) >= 0 && daysFromToday(r.next_due_on) <= 30).length;
  const toWatch = list.filter((r) => r.status === "watch").length;
  const calendar = list
    .filter((r) => r.next_due_on && daysFromToday(r.next_due_on) >= -3 && daysFromToday(r.next_due_on) <= 60)
    .sort((a, b) => (a.next_due_on! < b.next_due_on! ? -1 : 1));
  const anyDay = list.filter((r) => !r.next_due_on && r.status !== "ok");

  return (
    <div className="space-y-4">
      {error && <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-200">{error}</p>}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { n: openProblems, l: "payment problems open", c: openProblems ? "text-rose-300" : "text-emerald-300" },
          { n: due30, l: "due in the next 30 days", c: due30 ? "text-amber-300" : "text-zinc-200" },
          { n: toWatch, l: "to watch (prepaid / card)", c: toWatch ? "text-amber-300" : "text-zinc-200" },
          { n: list.length, l: "paid services listed", c: "text-zinc-200" },
        ].map((k) => (
          <div key={k.l} className="rounded-xl border border-white/8 bg-white/4 px-3 py-2">
            <div className={`text-lg font-bold ${k.c}`}>{k.n}</div>
            <div className="text-[11px] text-zinc-500">{k.l}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          <Card title="🔴 Payment problems" hint="Declined cards, used-up prepaid balances, shutdown warnings — and how each was resolved.">
            {events.length === 0 ? <p className="text-xs text-zinc-500">None recorded.</p> : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/8 uppercase tracking-wide text-zinc-500">
                  <tr><th className="py-1.5 pr-2">Service</th><th className="py-1.5 pr-2">What happened</th><th className="py-1.5 pr-2">When</th><th className="py-1.5">Status</th></tr>
                </thead>
                <tbody>
                  {events.map((e) => (
                    <tr key={e.id} className="border-b border-white/5 last:border-0 align-top">
                      <td className="py-1.5 pr-2 text-zinc-200">{e.name}</td>
                      <td className="py-1.5 pr-2 text-zinc-400">{e.what}</td>
                      <td className="py-1.5 pr-2 text-zinc-400">{fmt(e.happened_on)}</td>
                      <td className="py-1.5">
                        {e.status === "open"
                          ? <button onClick={() => void resolveEvent(e)} title="Mark resolved"><Chip tone="rose">open — mark resolved</Chip></button>
                          : <Chip tone="green">{e.resolution || "resolved"}</Chip>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          <Card title="All paid services" hint="Tap a row to edit. Reminder mails go out 7 days and 1 day before each next-due date.">
            {rows === null && !error && <div className="h-20 animate-pulse rounded-xl bg-white/5" />}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/8 uppercase tracking-wide text-zinc-500">
                  <tr><th className="py-1.5 pr-2">Service</th><th className="py-1.5 pr-2">Used for</th><th className="py-1.5 pr-2">How paid</th><th className="py-1.5 pr-2">Amount</th><th className="py-1.5 pr-2">Last paid</th><th className="py-1.5 pr-2">Next due</th><th className="py-1.5" /></tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id} onClick={() => setEditing(r)} className="cursor-pointer border-b border-white/5 last:border-0 align-top hover:bg-white/5">
                      <td className="py-1.5 pr-2 text-zinc-200">{r.name}</td>
                      <td className="py-1.5 pr-2 text-zinc-400">{r.used_for}</td>
                      <td className="py-1.5 pr-2 text-zinc-400">{r.how_paid}</td>
                      <td className="py-1.5 pr-2 text-zinc-300">{r.amount}</td>
                      <td className="py-1.5 pr-2 text-zinc-400">{fmt(r.last_paid_on)}</td>
                      <td className="py-1.5 pr-2 text-zinc-300">{r.next_due_on ? fmt(r.next_due_on) : (r.due_note || "—")}</td>
                      <td className="py-1.5"><Chip tone={TONE[r.status]}>{r.status_note || r.status}</Chip></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button onClick={() => setEditing({ ...EMPTY })} className="mt-3 rounded-lg border border-indigo-500/60 px-2.5 py-1 text-[11px] text-indigo-200 hover:bg-indigo-500/10">+ Add a paid service</button>
          </Card>
        </div>

        <Card title="Next 60 days" hint="Due dates in order. Prepaid balances have no date — they are listed first.">
          <div className="text-xs">
            {anyDay.map((r) => (
              <div key={`a${r.id}`} className="flex justify-between gap-2 border-b border-white/5 py-1.5 text-amber-200">
                <span className="w-20 shrink-0">any day</span><span className="flex-1">{r.name} — {r.status_note || r.how_paid}</span>
              </div>
            ))}
            {calendar.map((r) => {
              const d = daysFromToday(r.next_due_on!);
              return (
                <div key={r.id} className={`flex justify-between gap-2 border-b border-white/5 py-1.5 ${d < 0 ? "text-rose-300" : d <= 7 ? "text-amber-200" : "text-zinc-300"}`}>
                  <span className="w-20 shrink-0">{fmt(r.next_due_on).replace(/ \d{4}$/, "")}</span>
                  <span className="flex-1">{r.name} {r.amount ? `· ${r.amount}` : ""}{r.status !== "ok" && r.status_note ? ` — ${r.status_note}` : ""}</span>
                </div>
              );
            })}
            {calendar.length === 0 && anyDay.length === 0 && <p className="text-zinc-500">Nothing due in the next 60 days.</p>}
          </div>
        </Card>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setEditing(null)}>
          <div className="w-full max-w-lg space-y-2 rounded-2xl border border-white/10 bg-zinc-900 p-4 text-xs" onClick={(e) => e.stopPropagation()}>
            <div className="text-sm font-semibold text-zinc-100">{editing.id ? "Edit paid service" : "Add a paid service"}</div>
            {([
              ["name", "Service"], ["used_for", "Used for"], ["how_paid", "How paid (card monthly, prepaid …)"], ["amount", "Amount"],
              ["last_paid_on", "Last paid (date)"], ["next_due_on", "Next due (date)"], ["due_note", "If no date: note (e.g. when empty)"], ["status_note", "Note shown in the chip"],
            ] as const).map(([k, label]) => (
              <label key={k} className="block">
                <span className="text-zinc-400">{label}</span>
                <input
                  type={k.endsWith("_on") ? "date" : "text"}
                  value={(editing[k] as string | null) ?? ""}
                  onChange={(e) => setEditing({ ...editing, [k]: e.target.value })}
                  className="mt-0.5 w-full rounded-md border border-white/10 bg-black/30 px-2 py-1 text-zinc-100"
                />
              </label>
            ))}
            <label className="block">
              <span className="text-zinc-400">Status</span>
              <select value={editing.status ?? "ok"} onChange={(e) => setEditing({ ...editing, status: e.target.value as Paid["status"] })}
                className="mt-0.5 w-full rounded-md border border-white/10 bg-black/30 px-2 py-1 text-zinc-100">
                <option value="ok">ok</option><option value="watch">watch</option><option value="problem">problem</option>
              </select>
            </label>
            <div className="flex justify-between pt-2">
              {editing.id ? <button onClick={() => void remove(editing.id!)} className="text-rose-300">Remove</button> : <span />}
              <div className="flex gap-2">
                <button onClick={() => setEditing(null)} className="rounded-md px-3 py-1 text-zinc-400">Cancel</button>
                <button disabled={saving || !editing.name} onClick={() => void save()} className="rounded-md bg-indigo-600 px-3 py-1 text-white disabled:opacity-50">{saving ? "Saving…" : "Save"}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
