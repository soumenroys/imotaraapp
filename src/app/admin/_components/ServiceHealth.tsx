"use client";

// #359 — "Is every outside service Imotara depends on still working?"
// Owner picked design A (29 Dec 2026): red banner for anything down, one tile
// per service, and a log of every outage with when it was restored and how long.

import { useCallback, useEffect, useState } from "react";
import { Card } from "@/app/admin/_components/ui";
import { CHECK_GAP_MS } from "@/lib/serviceHealth/decide";

type Status = {
  state: "ok" | "warn" | "down" | "not_set";
  since: string;
  last_checked_at: string;
  last_ok_at: string | null;
  detail: string | null;
  latency_ms: number | null;
};
type Service = { id: string; icon: string; label: string; what: string; userImpact: string; status: Status | null };
type Incident = { id: number; service: string; kind: string; started_at: string; ended_at: string | null; last_ok_before: string | null; reason: string | null; alerted: boolean };

const TILE: Record<string, string> = {
  ok: "border-l-emerald-500",
  warn: "border-l-amber-500",
  down: "border-l-rose-500 bg-rose-950/40",
  not_set: "border-l-zinc-600",
  none: "border-l-zinc-600",
};
const DOT: Record<string, string> = { ok: "bg-emerald-500", warn: "bg-amber-500", down: "bg-rose-500", not_set: "bg-zinc-500", none: "bg-zinc-500" };

export function duration(fromIso: string, toIso?: string | null): string {
  const ms = (toIso ? Date.parse(toIso) : Date.now()) - Date.parse(fromIso);
  const min = Math.max(0, Math.round(ms / 60000));
  const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
  return d ? `${d} d ${h} h` : h ? `${h} h ${m} min` : `${m} min`;
}

function ist(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
}

const UNKNOWN_START = "It was already down when the monitor first checked it, so the real start is not known.";

/**
 * 🔴 29 Dec 2026: never show a start the monitor did not see — the first log
 * row said "20 min" for an outage that had run for days before monitoring.
 */
function incidentTimes(i: Incident): { at: string; forHow: string; note?: string } {
  if (!i.last_ok_before) {
    return { at: `before ${ist(i.started_at)}`, forHow: `more than ${duration(i.started_at, i.ended_at)}`, note: UNKNOWN_START };
  }
  if (Date.parse(i.started_at) - Date.parse(i.last_ok_before) > CHECK_GAP_MS) {
    return {
      at: `${ist(i.last_ok_before)} – ${ist(i.started_at)}`,
      forHow: `${duration(i.started_at, i.ended_at)} – ${duration(i.last_ok_before, i.ended_at)}`,
      note: "No checks ran in between, so it went down somewhere in this window.",
    };
  }
  return { at: ist(i.started_at), forHow: duration(i.started_at, i.ended_at) };
}

function stateLine(s: Status | null): string {
  if (!s) return "Not checked yet";
  if (s.state === "down") return s.last_ok_at ? `DOWN ${duration(s.since)}` : `DOWN more than ${duration(s.since)}`;
  if (s.state === "warn") return "Needs attention";
  if (s.state === "not_set") return "Not configured";
  return s.latency_ms != null ? `OK · ${s.latency_ms} ms` : "OK";
}

export function ServiceHealth() {
  const [services, setServices] = useState<Service[] | null>(null);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/service-health", { credentials: "same-origin" });
      const json = await res.json();
      if (!res.ok) { setError(json.error ?? "Could not read the service status."); return; }
      setError("");
      setServices(json.services ?? []);
      setIncidents(json.incidents ?? []);
    } catch {
      setError("Could not reach the server.");
    }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 60_000);
    return () => clearInterval(t);
  }, [load]);

  const down = (services ?? []).filter((s) => s.status?.state === "down");
  const labelOf = (id: string) => services?.find((s) => s.id === id)?.label ?? id;
  const lastChecked = (services ?? []).map((s) => s.status?.last_checked_at).filter(Boolean).sort().pop();

  return (
    <div className="space-y-4">
      {error && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs leading-relaxed text-amber-200">{error}</p>
      )}

      {down.length > 0 && (
        <div className="rounded-xl border border-rose-500/60 bg-rose-900/40 px-4 py-3 text-sm text-rose-100">
          🔴 {down.length} {down.length === 1 ? "service" : "services"} down:{" "}
          {down.map((s, i) => (
            <span key={s.id}>
              {i > 0 && " · "}
              <b>{s.label}</b> — {s.status!.last_ok_at
                ? <>since {ist(s.status!.since)} IST ({duration(s.status!.since)}).</>
                : <>since before {ist(s.status!.since)} IST (more than {duration(s.status!.since)} — real start not known).</>} {s.status!.detail}
            </span>
          ))}
        </div>
      )}

      <Card
        title="Services"
        hint="Checked every 5 minutes with a free question to each service. A service down for 2 checks in a row mails info@; you get another mail when it is restored."
      >
        {!error && services === null && <div className="h-24 animate-pulse rounded-xl bg-white/5" />}
        {services && (
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {services.map((s) => {
                const st = s.status?.state ?? "none";
                return (
                  <div key={s.id} title={s.status?.detail ?? ""} className={`rounded-xl border border-white/8 border-l-4 bg-white/4 px-3 py-2.5 text-xs ${TILE[st]}`}>
                    <div className="text-[13px] font-semibold text-zinc-100">{s.icon} {s.label}</div>
                    <div className="text-zinc-500">{s.what}</div>
                    <div className="mt-1 flex items-center gap-1.5 text-zinc-300">
                      <span className={`inline-block h-2 w-2 rounded-full ${DOT[st]}`} />
                      {stateLine(s.status)}
                    </div>
                    {s.status && s.status.state !== "ok" && s.status.detail && (
                      <div className="mt-1 leading-snug text-zinc-400">{s.status.detail}</div>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[11px] text-zinc-600">
              {lastChecked ? `Last check ${ist(lastChecked)} IST.` : "No check has run yet."} The page refreshes every minute.
            </p>
          </>
        )}
      </Card>

      <Card title="Down / restored log" hint="Every outage, including short blips that cleared before a mail went out.">
        {incidents.length === 0 ? (
          <p className="text-xs text-zinc-500">No outages recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/8 uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Service</th>
                  <th className="py-2 pr-3 font-medium">Down at (IST)</th>
                  <th className="py-2 pr-3 font-medium">Restored at</th>
                  <th className="py-2 pr-3 font-medium">Down for</th>
                  <th className="py-2 pr-3 font-medium">Mailed</th>
                  <th className="py-2 font-medium">Reason</th>
                </tr>
              </thead>
              <tbody>
                {incidents.map((i) => {
                  const t = incidentTimes(i);
                  return (
                  <tr key={i.id} className="border-b border-white/5 last:border-0 align-top">
                    <td className="py-2 pr-3 text-zinc-200">{labelOf(i.service)}</td>
                    <td className="py-2 pr-3 text-zinc-400" title={t.note}>{t.at}{t.note ? " *" : ""}</td>
                    <td className="py-2 pr-3 text-zinc-400">{i.ended_at ? ist(i.ended_at) : <span className="text-rose-300">still down</span>}</td>
                    <td className="py-2 pr-3 tabular-nums text-zinc-300" title={t.note}>{t.forHow}</td>
                    <td className="py-2 pr-3 text-zinc-500">{i.alerted ? "yes" : "no (blip)"}</td>
                    <td className="py-2 max-w-[28rem] leading-snug text-zinc-500">{i.reason}</td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
            {incidents.some((i) => incidentTimes(i).note) && (
              <p className="mt-2 text-[11px] text-zinc-500">
                * The start is not exact: either it was already down when the monitor first checked it (real start not known,
                so the time shown is the least it was down), or no checks ran for a while before it was found down.
              </p>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
