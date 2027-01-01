// src/lib/imotara/orgTokens.ts
//
// #361 Phase 3 step 22 (01 Jan 2027): the organisation token pool — docs/sql/tokens_p3_org_pool.sql.
// 500 tokens per seat a month (admin price list), pro-rata for seats added mid-month, unused tokens roll
// over. Members' chat replies past their 12 free a day use personal free/gift/converted tokens first,
// then the pool, then their own bought tokens — that order lives inside the chat-charge functions.
//
// ⛔ The daily job runs only with the tokens switch on. Every helper returns null on ANY failure.

import type { SupabaseClient } from "@supabase/supabase-js";

export interface OrgAccrual { orgId: string; granted: number; seats: number }

/** The daily job: each active organisation gets each month's pool tokens once. null = failed. */
export async function accrueOrgTokens(db: SupabaseClient, perSeat: number, now: Date = new Date()): Promise<OrgAccrual[] | null> {
  if (!Number.isInteger(perSeat) || perSeat <= 0) return null;
  try {
    const { data, error } = await db.rpc("imotara_org_tokens_accrue", { p_per_seat: perSeat, p_now: now.toISOString() });
    if (error || !Array.isArray(data)) return null;
    return (data as { org_id?: unknown; granted?: unknown; seats?: unknown }[]).map((r) => ({
      orgId: String(r.org_id), granted: Number(r.granted) || 0, seats: Number(r.seats) || 0,
    }));
  } catch {
    return null;
  }
}

/** The pool balance, or null when it can't be read. */
export async function orgPoolBalance(db: SupabaseClient, orgId: string): Promise<number | null> {
  try {
    const { data, error } = await db.rpc("imotara_org_pool_balance", { p_org: orgId });
    if (error) return null;
    const n = Number(data);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export type OrgGrantOutcome = "granted" | "already" | "no_org";
/** Tokens bought / invoiced by an organisation (topup) or given by Imotara (gift). */
export async function grantOrgTokens(
  db: SupabaseClient,
  a: { orgId: string; amount: number; reason: "topup" | "gift"; ref?: string | null; meta?: Record<string, unknown> },
): Promise<OrgGrantOutcome | null> {
  if (!Number.isInteger(a.amount) || a.amount <= 0) return null;
  try {
    const { data, error } = await db.rpc("imotara_org_token_grant", {
      p_org: a.orgId, p_amount: a.amount, p_reason: a.reason, p_ref: a.ref ?? null, p_meta: a.meta ?? {},
    });
    if (error) return null;
    return data === "granted" || data === "already" || data === "no_org" ? data : null;
  } catch {
    return null;
  }
}
