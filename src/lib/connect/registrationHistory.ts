// #305 — what the admin sees when someone signs up as a companion again.
//
// Earlier entries are never hard-deleted (admin delete = status 'deleted'), so the
// history is read from connect_consultants itself:
//   • previous: the same account's earlier entries — when each was made, what
//     happened to it (deleted / rejected / …) and when, and the reason if any;
//   • sameContact: entries on OTHER accounts with the same contact email or
//     phone — the same person may have signed up again with a new login.

import type { SupabaseClient } from "@supabase/supabase-js";

export type HistoryRow = {
  id: string;
  user_id: string;
  status: string;
  display_name: string | null;
  created_at: string;
  updated_at: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  rejection_reason?: string | null;
};

export type PastEntry = {
  id: string;
  status: string;
  display_name: string | null;
  created_at: string;
  /** when it was deleted / rejected (last change), null while still active */
  ended_at: string | null;
  reason: string | null;
};

export type SameContactEntry = PastEntry & { match: ("email" | "phone")[] };

export type RegistrationHistory = { previous: PastEntry[]; sameContact: SameContactEntry[] };

const ENDED = new Set(["deleted", "rejected"]);

export function normEmail(e: string | null | undefined): string {
  return String(e ?? "").trim().toLowerCase();
}

/** digits only, last 10 — "+91 70039 69936" and "7003969936" are the same phone */
export function normPhone(p: string | null | undefined): string {
  const d = String(p ?? "").replace(/\D/g, "");
  return d.length >= 10 ? d.slice(-10) : "";
}

function toPast(r: HistoryRow): PastEntry {
  return {
    id: r.id,
    status: r.status,
    display_name: r.display_name,
    created_at: r.created_at,
    ended_at: ENDED.has(r.status) ? (r.updated_at ?? null) : null,
    reason: r.rejection_reason ?? null,
  };
}

/** Pure: history for each target entry, from all companion entries. */
export function buildRegistrationHistory(all: HistoryRow[], targets: HistoryRow[]): Record<string, RegistrationHistory> {
  const out: Record<string, RegistrationHistory> = {};
  const byTime = [...all].sort((a, b) => a.created_at.localeCompare(b.created_at));
  for (const t of targets) {
    const email = normEmail(t.contact_email);
    const phone = normPhone(t.contact_phone);
    const previous = byTime
      .filter((r) => r.user_id === t.user_id && r.id !== t.id && r.created_at < t.created_at)
      .map(toPast);
    const sameContact: SameContactEntry[] = [];
    for (const r of byTime) {
      if (r.user_id === t.user_id) continue;
      const match: ("email" | "phone")[] = [];
      if (email && normEmail(r.contact_email) === email) match.push("email");
      if (phone && normPhone(r.contact_phone) === phone) match.push("phone");
      if (match.length) sameContact.push({ ...toPast(r), match });
    }
    if (previous.length || sameContact.length) out[t.id] = { previous, sameContact };
  }
  return out;
}

const COLS = "id, user_id, status, display_name, created_at, updated_at, contact_email, contact_phone, rejection_reason";

/** Reads every companion entry (paged — a select stops at 1,000 rows) and builds the history. */
export async function registrationHistoryFor(
  supabase: SupabaseClient,
  targets: HistoryRow[],
): Promise<Record<string, RegistrationHistory>> {
  if (!targets.length) return {};
  const all: HistoryRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("connect_consultants").select(COLS).order("created_at").range(from, from + 999);
    if (error) { console.error("[registrationHistory] read failed:", error.message); return {}; }
    all.push(...((data ?? []) as unknown as HistoryRow[]));
    if (!data || data.length < 1000) break;
  }
  return buildRegistrationHistory(all, targets);
}

/** One line per earlier entry, for the admin email. */
export function historyLines(h: RegistrationHistory | undefined): string[] {
  if (!h) return [];
  const d = (s: string | null) => (s ? new Date(s).toISOString().slice(0, 10) : "—");
  const lines: string[] = [];
  if (h.previous.length) {
    lines.push(`SIGNED UP AGAIN — ${h.previous.length} earlier entr${h.previous.length === 1 ? "y" : "ies"} on this account:`);
    for (const p of h.previous) lines.push(`  • ${d(p.created_at)} as "${p.display_name ?? "—"}" — ${p.status}${p.ended_at ? ` on ${d(p.ended_at)}` : ""}${p.reason ? ` (reason: ${p.reason})` : ""}`);
  }
  if (h.sameContact.length) {
    lines.push(`SAME CONTACT on another account — ${h.sameContact.length}:`);
    for (const p of h.sameContact) lines.push(`  • ${d(p.created_at)} as "${p.display_name ?? "—"}" — ${p.status} (same ${p.match.join(" + ")})`);
  }
  return lines;
}
