"use client";
// #309 — admin approves family members (elders) once. Relatives are approved in "Pending" as companions.

import { useCallback, useEffect, useState } from "react";

type Relative = {
  linkId: string; relation: string; linkStatus: string; guardianConsent: boolean;
  companionId: string | null; name: string; companionStatus: string | null;
};
type Elder = {
  userId: string; status: string; email: string | null; name: string | null; under18: boolean;
  accountCreated: string | null; requestedAt: string; decidedAt: string | null; adminNote: string | null;
  relatives: Relative[];
};
const FILTERS = [["pending", "Waiting"], ["approved", "Approved"], ["suspended", "Suspended"], ["rejected", "Rejected"]] as const;
const ACTIONS: Record<string, { key: string; label: string; cls: string }[]> = {
  pending:   [{ key: "approve", label: "Approve", cls: "bg-emerald-600/80 hover:bg-emerald-600" },
              { key: "reject",  label: "Reject",  cls: "bg-rose-600/70 hover:bg-rose-600" }],
  approved:  [{ key: "suspend", label: "Suspend", cls: "bg-orange-600/70 hover:bg-orange-600" }],
  suspended: [{ key: "reinstate", label: "Reinstate", cls: "bg-emerald-600/80 hover:bg-emerald-600" }],
  rejected:  [{ key: "reinstate", label: "Approve after all", cls: "bg-emerald-600/80 hover:bg-emerald-600" }],
};

function day(s: string | null) {
  return s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";
}

export default function FamilyElders({ token }: { token: string }) {
  const [filter, setFilter] = useState<string>("pending");
  const [rows, setRows] = useState<Elder[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  const load = useCallback(async (f: string) => {
    setLoading(true); setError("");
    try {
      const res = await fetch(`/api/admin/connect/family?status=${f}`, { headers: { Authorization: `Bearer ${token}` } });
      const d = await res.json().catch(() => null);
      if (!d?.ok) { setError(d?.error ?? "Failed to load."); return; }
      setRows(d.elders ?? []);
    } catch { setError("Network error."); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { load(filter); }, [filter, load]);

  async function act(userId: string, action: string) {
    setBusy(userId); setError("");
    try {
      const res = await fetch("/api/admin/connect/family", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId, action, note: note[userId] ?? "" }),
      });
      const d = await res.json().catch(() => null);
      if (!d?.ok) { setError(d?.error ?? "Could not save."); return; }
      setRows((prev) => prev.filter((r) => r.userId !== userId));
    } catch { setError("Network error."); }
    finally { setBusy(null); }
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-zinc-400">
        Family members named by a registered relative (son, daughter, grandchild…). Approve each person once.
        The relative is checked separately, as a companion, under <b>Pending</b>. A family link works only when both are approved.
      </p>
      <div className="flex gap-1">
        {FILTERS.map(([k, label]) => (
          <button key={k} onClick={() => setFilter(k)}
            className={`rounded-lg px-3 py-1.5 text-xs ${filter === k ? "bg-white/10 text-zinc-100" : "text-zinc-500 hover:text-zinc-300"}`}>
            {label}
          </button>
        ))}
      </div>
      {error && <p className="text-xs text-rose-400">{error}</p>}
      {loading ? (
        <p className="py-8 text-center text-sm text-zinc-500">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-zinc-500">Nobody here.</p>
      ) : rows.map((e) => (
        <div key={e.userId} className="imotara-glass-card space-y-3 rounded-xl p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-zinc-100">{e.name ?? "(no name on the account)"}</p>
              <p className="text-xs text-zinc-400">{e.email ?? "(no email)"} · account since {day(e.accountCreated)} · asked {day(e.requestedAt)}</p>
            </div>
            {e.under18 && <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-300">Under 18</span>}
          </div>
          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-wide text-zinc-500">Linked relatives</p>
            {e.relatives.length === 0 ? <p className="text-xs text-zinc-500">None open.</p> : e.relatives.map((r) => (
              <p key={r.linkId} className="text-xs text-zinc-300">
                {r.name} — {r.relation} · link {r.linkStatus} · companion profile {r.companionStatus ?? "none"}
                {r.guardianConsent && " · guardian agreed"}
              </p>
            ))}
          </div>
          {e.adminNote && <p className="text-xs text-zinc-500">Note: {e.adminNote}</p>}
          {(ACTIONS[e.status] ?? []).length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <input value={note[e.userId] ?? ""} onChange={(ev) => setNote((p) => ({ ...p, [e.userId]: ev.target.value }))}
                placeholder="Note (needed to reject or suspend)" maxLength={500}
                className="min-w-[14rem] flex-1 rounded-lg border border-white/10 bg-black/20 px-3 py-1.5 text-xs text-zinc-100" />
              {ACTIONS[e.status].map((a) => (
                <button key={a.key} disabled={busy === e.userId} onClick={() => act(e.userId, a.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50 ${a.cls}`}>
                  {busy === e.userId ? "…" : a.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
