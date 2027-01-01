"use client";
// #361 step 24 — mock-up screen 15: the organisation's team pool on the dashboard overview. Counts only
// (never who used what, never what was said). Admins / owners only; switch off or a member ⇒ nothing shown.
import { useEffect, useState } from "react";

type Pool = { enabled: boolean; balance?: number; perSeat?: number; seats?: number; usedThisMonth?: number; membersWhoUsed?: number; members?: number | null; memberFreeReplies?: number };

export default function OrgTokenPoolCard() {
  const [p, setP] = useState<Pool | null>(null);
  useEffect(() => {
    fetch("/api/org/dashboard/token-pool", { credentials: "same-origin", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setP(j && typeof j.enabled === "boolean" ? (j as Pool) : null))
      .catch(() => setP(null));
  }, []);
  if (!p?.enabled || typeof p.balance !== "number") return null;
  const n = (x: number | undefined | null) => (x ?? 0).toLocaleString("en-IN");
  return (
    <div className="rounded-2xl border border-white/8 bg-white/4 px-5 py-4" data-testid="org-token-pool">
      <p className="text-sm text-zinc-400">Team pool</p>
      <p className="mt-1 text-3xl font-extrabold text-zinc-100">{n(p.balance)} tokens</p>
      <p className="mt-1 text-sm text-zinc-300">
        {n(p.perSeat)} tokens per seat each month · {n(p.seats)} seats · unused tokens roll over
      </p>
      <p className="mt-2 text-xs text-zinc-500">
        Used this month: {n(p.usedThisMonth)} tokens by {n(p.membersWhoUsed)}{p.members != null ? ` of ${n(p.members)}` : ""} members (counts only — never who said what)
      </p>
      <p className="text-xs text-zinc-500">
        Members get {n(p.memberFreeReplies)} free replies a day first; after that their replies use the pool, then their own tokens.
      </p>
      <a href="mailto:info@imotara.com?subject=More%20organisation%20tokens%20(payment)"
        className="mt-3 inline-block rounded-xl border border-white/15 px-4 py-2 text-sm text-zinc-200 transition hover:bg-white/10">
        Ask for more tokens (invoice)
      </a>
    </div>
  );
}
