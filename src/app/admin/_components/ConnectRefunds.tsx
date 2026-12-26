"use client";
// #332 P11 — refund an unused Connect purchase (companion minutes) or a family
// shared balance, straight back to the payment(s). Owner session only (server checks).

import { useState } from "react";

type Purchase = { id: string; consultant_id: string; status: string; amount: number; amount_inr: number | null; currency_code: string | null; minutes_credited: number; created_at: string };
type Src = { paymentId: string; paise: number };
const rupees = (p: number) => `₹${(p / 100).toFixed(2)}`;

export default function ConnectRefunds({ token }: { token: string }) {
  const [email, setEmail] = useState("");
  const [linkId, setLinkId] = useState("");
  const [amount, setAmount] = useState("");
  const [purchases, setPurchases] = useState<Purchase[] | null>(null);
  const [unused, setUnused] = useState<Record<string, number>>({});
  const [family, setFamily] = useState<{ balancePaise: number; payments: Src[] } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  // #332 F8 (owner 26 Dec: admin decides each time): removed links that still hold money.
  const [pending, setPending] = useState<{ linkId: string; removedAt: string | null; balancePaise: number }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const h = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  async function call(url: string, init?: RequestInit) {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch(url, { credentials: "include", ...init, headers: h });
      return await res.json();
    } catch { return { ok: false, error: "Network error" }; }
    finally { setBusy(false); }
  }
  async function findPurchases() {
    const d = await call(`/api/admin/connect/purchase-refund?userEmail=${encodeURIComponent(email.trim())}`);
    if (!d.ok) { setMsg(d.error ?? "Failed"); setPurchases(null); return; }
    setPurchases(d.purchases); setUnused(d.unusedByCompanion ?? {});
  }
  async function findFamily() {
    const d = await call(`/api/admin/connect/purchase-refund?linkId=${encodeURIComponent(linkId.trim())}`);
    if (!d.ok) { setMsg(d.error ?? "Failed"); setFamily(null); return; }
    setFamily({ balancePaise: d.balancePaise, payments: d.payments });
  }
  async function loadPending() {
    const d = await call("/api/admin/connect/purchase-refund?pending=1");
    if (!d.ok) { setMsg(d.error ?? "Failed"); setPending(null); return; }
    setPending(d.pending ?? []);
  }
  async function refundPurchase(p: Purchase) {
    if (!confirm(`Refund ${rupees(Math.round(Number(p.amount_inr ?? p.amount) * 100))} for this purchase? This sends the money back and cannot be undone.`)) return;
    const d = await call("/api/admin/connect/purchase-refund", { method: "POST", body: JSON.stringify({ kind: "recharge", rechargeId: p.id }) });
    setMsg(d.ok ? `Refunded ${rupees(d.refundedPaise)}.` : (d.error ?? "Refused"));
    if (d.ok) void findPurchases();
  }
  async function refundFamily() {
    const paise = amount.trim() === "" ? null : Math.round(Number(amount) * 100);
    if (paise != null && (!Number.isFinite(paise) || paise < 100)) { setMsg("Amount must be at least ₹1, or empty for the whole balance."); return; }
    if (!confirm(`Refund ${paise == null ? "the WHOLE balance" : rupees(paise)} of this family link? This sends the money back and cannot be undone.`)) return;
    const d = await call("/api/admin/connect/purchase-refund", { method: "POST", body: JSON.stringify({ kind: "family", linkId: linkId.trim(), amountPaise: paise }) });
    setMsg(d.ok ? `Refunded ${rupees(d.refundedPaise)}.` : `${d.error ?? "Refused"}${d.refundedPaise ? ` (refunded ${rupees(d.refundedPaise)} before that)` : ""}`);
    void findFamily();
  }

  const box = "rounded-xl border border-white/10 bg-white/5 p-4 space-y-3";
  const input = "rounded-md border border-white/10 bg-black/20 px-2 py-1 text-xs text-zinc-100";
  const btn = "rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white disabled:opacity-50";
  return (
    <div className="mt-6 space-y-4">
      <h3 className="text-sm font-semibold text-zinc-100">Refunds (owner only)</h3>
      {msg && <p className="text-xs text-amber-300">{msg}</p>}
      <div className={box}>
        <p className="text-xs text-zinc-400">Companion minutes — a purchase is refunded in full while all its minutes are unused.</p>
        <div className="flex gap-2">
          <input className={input} placeholder="person's email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Person's email" />
          <button className={btn} disabled={busy || !email.includes("@")} onClick={findPurchases}>Find</button>
        </div>
        {purchases && (purchases.length === 0 ? <p className="text-xs text-zinc-400">No purchases.</p> : (
          <ul className="space-y-1">
            {purchases.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2 text-xs text-zinc-300">
                <span>{new Date(p.created_at).toLocaleDateString()}</span>
                <span>{rupees(Math.round(Number(p.amount_inr ?? p.amount) * 100))}</span>
                <span>{Number(p.minutes_credited).toFixed(1)} min</span>
                <span className="text-zinc-500">{p.status} · unused with this companion {Number(unused[p.consultant_id] ?? 0).toFixed(1)}</span>
                {p.status === "completed" && <button className={btn} disabled={busy} onClick={() => refundPurchase(p)}>Refund</button>}
              </li>
            ))}
          </ul>
        ))}
      </div>
      <div className={box}>
        <p className="text-xs text-zinc-400">Family shared balance — goes back to the payments it came from, newest first.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button className={btn} disabled={busy} onClick={loadPending}>Removed links still holding money</button>
          {pending && pending.length === 0 && <span className="text-xs text-zinc-500">None — nothing to decide.</span>}
        </div>
        {pending && pending.length > 0 && (
          <ul className="space-y-1 text-xs text-zinc-300">
            {pending.map((p) => (
              <li key={p.linkId} className="flex flex-wrap items-center gap-2">
                <span>{rupees(p.balancePaise)}</span>
                <span className="text-zinc-500">removed {p.removedAt ? new Date(p.removedAt).toLocaleDateString("en-GB") : "—"}</span>
                <button className={btn} disabled={busy} onClick={() => setLinkId(p.linkId)}>Decide</button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-2">
          <input className={input} placeholder="family link id" value={linkId} onChange={(e) => setLinkId(e.target.value)} aria-label="Family link id" />
          <button className={btn} disabled={busy || linkId.trim().length < 36} onClick={findFamily}>Show</button>
        </div>
        {family && (
          <div className="space-y-2 text-xs text-zinc-300">
            <p>Balance {rupees(family.balancePaise)} · can go back to {family.payments.length} payment(s): {family.payments.map((s) => rupees(s.paise)).join(", ") || "none"}</p>
            <div className="flex gap-2">
              <input className={input} placeholder="₹ (empty = all)" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" aria-label="Amount in rupees" />
              <button className={btn} disabled={busy || family.balancePaise < 100} onClick={refundFamily}>Refund</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
