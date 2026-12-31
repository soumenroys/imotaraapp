// src/lib/account/paidValue.ts
//
// #361 Phase 2 step 16 (31 Dec 2026): money rules for the clean-up jobs.
//
// 1. The 24-month inactivity clean-up SKIPS any account that still holds something PAID FOR: bought or
//    converted (old paid credits) tokens in the ledger, family money in the ledger, or old credits in
//    licenses.token_balance. Erasing it would erase money. If a read fails we also skip (keep) — never
//    erase on a guess.
// 2. The anonymised token ledger is kept 8 years (tax records), then old UNLINKED lines are removed.
//    Lines still linked to a person are never removed by age (that would change a live balance).

import type { SupabaseClient } from "@supabase/supabase-js";
import { tokenBalances } from "@/lib/imotara/tokenLedger";

const PAID_KINDS = ["bought", "converted", "family"] as const;

/** true ⇒ keep this account (holds paid value, or we could not tell). */
export async function holdsPaidValue(db: SupabaseClient, userId: string): Promise<boolean> {
  const b = await tokenBalances(db, userId);
  if (b === null) return true;
  if (PAID_KINDS.some((k) => (b[k] ?? 0) > 0)) return true;
  try {
    const { data, error } = await db.from("licenses").select("token_balance").eq("user_id", userId).maybeSingle();
    if (error) return true;
    return Number(data?.token_balance ?? 0) > 0;
  } catch {
    return true;
  }
}

export const LEDGER_KEEP_YEARS = 8;

/** The instant before which unlinked ledger lines may go. */
export function ledgerKeepCutoff(now: Date = new Date()): Date {
  const d = new Date(now);
  d.setUTCFullYear(d.getUTCFullYear() - LEDGER_KEEP_YEARS);
  return d;
}

/** Remove UNLINKED ledger lines older than 8 years. Returns how many, or null on failure. */
export async function purgeOldUnlinkedLedger(db: SupabaseClient, now: Date = new Date()): Promise<number | null> {
  try {
    const { data, error } = await db
      .from("token_ledger")
      .delete()
      .is("user_id", null)
      .lt("created_at", ledgerKeepCutoff(now).toISOString())
      .select("id");
    if (error) return null;
    return Array.isArray(data) ? data.length : 0;
  } catch {
    return null;
  }
}
