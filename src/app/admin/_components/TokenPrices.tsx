"use client";

// #361 Phase 2 step 14 — Admin token prices. Owner picked mock-up B (grouped cards with − / +),
// 31 Dec 2026. One list for web, phone, tablet and TV; saved in app_settings, no update needed.
// Anyone on Admin can see it; only the owner login can change it.

import { useCallback, useEffect, useState } from "react";
import { Card, Chip } from "@/app/admin/_components/ui";

type Key =
  | "freeRepliesPerDay" | "paidFreeRepliesPerDay" | "welcomeTokens" | "chatReply" | "starsQuestion" | "mindsetInsight" | "starsOtherReading"
  | "storyVoice" | "yogaVoice" | "connectNotesPer30Min" | "translationPerMinute" | "connectFreeCompanionPer2Min"
  | "familyChatPerMinute" | "familyAudioPerMinute" | "familyVideoPerMinute" | "orgTokensPerSeatMonth";
type Prices = Record<Key, number>;
type Pack = { id: string; tokens: number; inr: number };

export const GROUPS: { title: string; rows: { label: string; keys: Key[] }[] }[] = [
  { title: "💬 Chat", rows: [
    { label: "Free cloud replies a day", keys: ["freeRepliesPerDay"] },
    { label: "Free replies a day (Plus, organisations, trials)", keys: ["paidFreeRepliesPerDay"] },
    { label: "Welcome tokens", keys: ["welcomeTokens"] },
    { label: "Reply after the free ones", keys: ["chatReply"] },
  ] },
  { title: "🔮 Stars & insight", rows: [
    { label: "Stars question", keys: ["starsQuestion"] },
    { label: "Mindset insight", keys: ["mindsetInsight"] },
    { label: "Reading for another person", keys: ["starsOtherReading"] },
  ] },
  { title: "🎧 Voice", rows: [
    { label: "Story voice", keys: ["storyVoice"] },
    { label: "Yoga voice", keys: ["yogaVoice"] },
  ] },
  { title: "🤝 Connect & family", rows: [
    { label: "Notes per 30 min", keys: ["connectNotesPer30Min"] },
    { label: "Translation per min", keys: ["translationPerMinute"] },
    { label: "Free-companion per 2 min", keys: ["connectFreeCompanionPer2Min"] },
    { label: "Family chat / audio / video per min", keys: ["familyChatPerMinute", "familyAudioPerMinute", "familyVideoPerMinute"] },
  ] },
  { title: "🏢 Organisations", rows: [
    { label: "Pool tokens per seat a month", keys: ["orgTokensPerSeatMonth"] },
  ] },
];

function Stepper({ value, onChange, disabled, label }: { value: number; onChange: (n: number) => void; disabled: boolean; label: string }) {
  const btn = "h-6 w-6 rounded-md border border-white/15 text-xs text-zinc-300 hover:bg-white/10 disabled:opacity-40";
  return (
    <span className="inline-flex items-center gap-1">
      <button type="button" className={btn} disabled={disabled || value <= 0} onClick={() => onChange(value - 1)} aria-label={`${label}: less`}>−</button>
      <b className="inline-block min-w-[2.2rem] text-center text-sm text-zinc-100">{value}</b>
      <button type="button" className={btn} disabled={disabled || value >= 1000} onClick={() => onChange(value + 1)} aria-label={`${label}: more`}>+</button>
    </span>
  );
}

export function TokenPrices() {
  const [prices, setPrices] = useState<Prices | null>(null);
  const [saved, setSaved] = useState<Prices | null>(null);
  const [defaults, setDefaults] = useState<Prices | null>(null);
  const [packs, setPacks] = useState<Pack[]>([]);
  const [enabled, setEnabled] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [changed, setChanged] = useState<{ at: string | null; by: string | null }>({ at: null, by: null });
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/token-prices", { credentials: "same-origin" });
      const j = await res.json();
      if (!res.ok) { setMsg(j.error ?? "Could not read the prices."); return; }
      setPrices(j.prices); setSaved(j.prices); setDefaults(j.defaults); setPacks(j.packs ?? []);
      setEnabled(!!j.enabled); setCanEdit(!!j.canEdit); setChanged({ at: j.changedAt, by: j.changedBy }); setMsg("");
    } catch { setMsg("Could not reach the server."); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function post(body: unknown, done: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/token-prices", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) { setMsg(j.error ?? "Could not save."); return; }
      setMsg(done); await load();
    } finally { setBusy(false); }
  }

  if (!prices || !defaults) return <Card title="🪙 Token prices">{msg ? <p className="text-sm text-zinc-500">{msg}</p> : <p className="text-sm text-zinc-500">Loading…</p>}</Card>;
  const dirty = JSON.stringify(prices) !== JSON.stringify(saved);
  const set = (k: Key, n: number) => setPrices({ ...prices, [k]: Math.max(0, Math.min(1000, n)) });

  return (
    <section data-testid="token-prices">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-semibold text-zinc-100">🪙 Token prices</h2>
        <Chip tone={enabled ? "green" : "zinc"}>Tokens switch: {enabled ? "ON" : "OFF"}</Chip>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {GROUPS.map((g) => (
          <Card key={g.title} title={g.title}>
            {g.rows.map((r) => (
              <div key={r.label} className="flex items-center justify-between gap-2 border-t border-white/5 py-1.5 text-sm text-zinc-300">
                <span>
                  {r.label}
                  {r.keys.some((k) => prices[k] !== defaults[k]) && (
                    <span className="ml-2 text-[11px] text-amber-300">default {r.keys.map((k) => defaults[k]).join(" · ")}</span>
                  )}
                </span>
                <span className="flex gap-2">
                  {r.keys.map((k) => <Stepper key={k} value={prices[k]} onChange={(n) => set(k, n)} disabled={!canEdit || busy} label={`${r.label} ${k}`} />)}
                </span>
              </div>
            ))}
          </Card>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {canEdit ? (
          <>
            <button type="button" disabled={!dirty || busy} onClick={() => post({ prices }, "Saved. Every device uses the new prices within a minute.")}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm text-white disabled:opacity-40">Save changes</button>
            <button type="button" disabled={busy} onClick={() => post({ reset: true }, "Back to the default prices.")}
              className="rounded-lg border border-white/15 px-3 py-1.5 text-sm text-zinc-200">Back to defaults</button>
          </>
        ) : <span className="text-xs text-zinc-500">Only the owner login can change prices.</span>}
        <span className="ml-auto text-xs text-zinc-500">
          {changed.at ? `Last changed ${new Date(changed.at).toLocaleString("en-GB", { timeZone: "Asia/Kolkata" })} IST${changed.by ? ` by ${changed.by}` : ""}` : "Last changed: never (all defaults)"}
        </span>
      </div>
      {msg && <p className="mt-2 text-xs text-zinc-400">{msg}</p>}
      <p className="mt-2 text-xs text-zinc-500">
        Packs (changed in Play / App Store): {packs.map((p) => `${p.tokens.toLocaleString("en-IN")} = ₹${p.inr.toLocaleString("en-IN")}`).join(" · ")}
      </p>
    </section>
  );
}
