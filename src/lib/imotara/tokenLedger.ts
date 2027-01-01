// src/lib/imotara/tokenLedger.ts
//
// #361 Phase 2 step 13 (31 Dec 2026): the token ledger — docs/sql/tokens_p2_ledger.sql.
// One line per token movement; a balance is the sum of a person's lines, kept apart by kind.
//
// ⛔ Nothing calls this yet: the tokens switch (IMOTARA_TOKENS) is built and turned on later.
// ⛔ Every helper returns null on ANY failure (function missing, network, bad answer) — the caller
//    decides what that means; nothing here throws or guesses.

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

export const TOKEN_KINDS = ["free", "gift", "bought", "converted", "organisation", "family"] as const;
export type TokenKind = (typeof TOKEN_KINDS)[number];

/** Free first, bought last — a refund can then take back bought tokens that are still there. */
export const DEFAULT_SPEND_ORDER: readonly TokenKind[] = ["free", "gift", "converted", "family", "organisation", "bought"];

export type GrantOutcome = "granted" | "already";
export type SpendOutcome = "spent" | "already" | "insufficient";
export type RefundOutcome = "refunded" | "already" | "not_found";
export type Balances = Partial<Record<TokenKind, number>> & { total: number };

const REASON = /^[a-z_]{2,40}$/;
const isKind = (k: unknown): k is TokenKind => (TOKEN_KINDS as readonly string[]).includes(String(k));
const cleanRef = (r: unknown): string | null => {
  if (r == null) return null;
  const s = String(r).trim();
  return s.length >= 1 && s.length <= 200 ? s : null;
};

/**
 * #361 step 24: a store payment id as the ledger keeps it. Play purchase tokens can be longer than the
 * ledger's 200-character ref, so a long id is kept as "h:" + its SHA-256 — the SAME function is used when
 * the pack is granted (grantLicense) and when the payment is refunded (refundTokens), so both find the
 * same lines. Short ids (Apple transaction ids, Razorpay/Stripe ids) are kept as they are.
 */
export function ledgerPaymentRef(r: unknown): string | null {
  if (r == null) return null;
  const s = String(r).trim();
  if (!s || s.length > 4096) return null;
  return s.length <= 200 ? s : "h:" + createHash("sha256").update(s).digest("hex");
}

async function call<T extends string>(db: SupabaseClient, fn: string, args: Record<string, unknown>, ok: readonly T[]): Promise<T | null> {
  try {
    const { data, error } = await db.rpc(fn, args);
    if (error) return null;
    return (ok as readonly string[]).includes(String(data)) ? (data as T) : null;
  } catch {
    return null;
  }
}

export async function grantTokens(
  db: SupabaseClient,
  a: { userId: string; amount: number; kind: TokenKind; reason: string; ref?: string | null; meta?: Record<string, unknown> },
): Promise<GrantOutcome | null> {
  if (!Number.isInteger(a.amount) || a.amount <= 0 || !isKind(a.kind) || !REASON.test(a.reason)) return null;
  return call(db, "imotara_token_grant", {
    p_user: a.userId, p_amount: a.amount, p_kind: a.kind, p_reason: a.reason, p_ref: cleanRef(a.ref), p_meta: a.meta ?? {},
  }, ["granted", "already"] as const);
}

export async function spendTokens(
  db: SupabaseClient,
  a: { userId: string; amount: number; reason: string; ref?: string | null; order?: readonly TokenKind[] },
): Promise<SpendOutcome | null> {
  if (!Number.isInteger(a.amount) || a.amount <= 0 || !REASON.test(a.reason)) return null;
  const order = a.order ?? DEFAULT_SPEND_ORDER;
  if (!order.length || !order.every(isKind)) return null;
  return call(db, "imotara_token_spend", {
    p_user: a.userId, p_amount: a.amount, p_reason: a.reason, p_ref: cleanRef(a.ref), p_order: [...order],
  }, ["spent", "already", "insufficient"] as const);
}

export async function refundTokens(
  db: SupabaseClient,
  a: { userId: string; paymentRef: string; reason?: string },
): Promise<RefundOutcome | null> {
  const ref = ledgerPaymentRef(a.paymentRef);
  const reason = a.reason ?? "refund";
  if (!ref || !REASON.test(reason)) return null;
  return call(db, "imotara_token_refund", { p_user: a.userId, p_payment_ref: ref, p_reason: reason }, ["refunded", "already", "not_found"] as const);
}

export async function tokenBalances(db: SupabaseClient, userId: string): Promise<Balances | null> {
  try {
    const { data, error } = await db.rpc("imotara_token_balances", { p_user: userId });
    if (error || !Array.isArray(data)) return null;
    const out: Balances = { total: 0 };
    for (const row of data as { kind?: unknown; balance?: unknown }[]) {
      const n = Number(row?.balance);
      if (!isKind(row?.kind) || !Number.isFinite(n)) return null;
      out[row.kind] = n;
      out.total += n;
    }
    return out;
  } catch {
    return null;
  }
}

// ── #361 Phase 2 step 17: old credits → tokens, 1 for 1 (docs/sql/tokens_p2_convert_credits.sql) ──
// Returns how many credits became tokens now (0 = none left), or null on any failure.
// Only called with the tokens switch on; the bulk run on Day 0 is imotara_convert_all_old_credits().
export async function convertOldCredits(db: SupabaseClient, userId: string): Promise<number | null> {
  if (!userId) return null;
  try {
    const { data, error } = await db.rpc("imotara_convert_old_credits", { p_user: userId });
    if (error) return null;
    const n = Number(data);
    return Number.isInteger(n) && n >= 0 ? n : null;
  } catch {
    return null;
  }
}

/** Rollback for one account: unspent converted tokens go back to old credits. null on failure. */
export async function unconvertOldCredits(db: SupabaseClient, userId: string): Promise<number | null> {
  if (!userId) return null;
  try {
    const { data, error } = await db.rpc("imotara_unconvert_old_credits", { p_user: userId });
    if (error) return null;
    const n = Number(data);
    return Number.isInteger(n) && n >= 0 ? n : null;
  } catch {
    return null;
  }
}
