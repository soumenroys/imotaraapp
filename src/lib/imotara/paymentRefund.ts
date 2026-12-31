// src/lib/imotara/paymentRefund.ts
//
// #361 Phase 2 step 16 (31 Dec 2026): ONE way to handle a refunded payment, whatever store it came from.
//
//   Apple   — App Store Server Notification (REFUND / REVOKE), re-checked with Apple's own API.
//   Play    — the daily voided-purchases sweep (cron store-renewals); Google is asked directly.
//   Razorpay— the signed webhook `refund.processed`.
//
// What it does:
//   1. finds the payment we granted (payment_licenses, keyed by the store's payment id);
//   2. takes back BOUGHT tokens from that payment through the ledger (imotara_token_refund: only that
//      payment's bought tokens still unspent, once — never free/gift tokens, never more than bought);
//   3. marks its invoice "refunded";
//   4. writes one payment_refunds row (docs/sql/tokens_p2_money_records.sql) so admin and the money
//      report see every refund.
// Safe to call any number of times for the same payment.
//
// ⛔ Old credits (licenses.token_balance) and Plus subscriptions are NOT changed here: that is
//    today's behaviour and the owner's call; they are recorded so they can be seen.
// ⛔ Every failure is reported in the result, never thrown.

import type { SupabaseClient } from "@supabase/supabase-js";
import { refundTokens, type RefundOutcome } from "@/lib/imotara/tokenLedger";

export type RefundSource = "apple" | "google_play" | "razorpay";

export type RefundResult = {
  /** recorded = first time; already = seen before (ledger re-tried if it had failed). */
  outcome: "recorded" | "already" | "error";
  known: boolean;
  ledger: RefundOutcome | "failed" | "no_user";
};

export async function recordRefund(
  db: SupabaseClient,
  r: {
    paymentId: string;
    source: RefundSource;
    refundedAt?: string | null;
    amountMinor?: number | null;
    currency?: string | null;
    /** Other references the invoice may carry (Play invoices use the order id). */
    invoiceRefs?: (string | null | undefined)[];
  },
): Promise<RefundResult> {
  const paymentId = String(r.paymentId ?? "").trim();
  if (!paymentId || paymentId.length > 4096) return { outcome: "error", known: false, ledger: "failed" };

  let userId: string | null = null;
  let productId: string | null = null;
  let known = false;
  try {
    const { data, error } = await db.from("payment_licenses").select("user_id, product_id").eq("payment_id", paymentId).maybeSingle();
    if (error) return { outcome: "error", known: false, ledger: "failed" };
    if (data) {
      known = true;
      userId = (data.user_id as string | null) ?? null;
      productId = (data.product_id as string | null) ?? null;
    }
  } catch {
    return { outcome: "error", known: false, ledger: "failed" };
  }

  let ledger: RefundResult["ledger"] = "no_user";
  if (userId) ledger = (await refundTokens(db, { userId, paymentRef: paymentId })) ?? "failed";

  // The invoice shows "refunded" (paid ⇒ refunded only; never touches anything else). Not fatal.
  try {
    const refs = [paymentId, ...(r.invoiceRefs ?? [])].filter((x): x is string => typeof x === "string" && x.length > 0);
    await db
      .from("payment_invoices")
      .update({ status: "refunded", refunded_at: r.refundedAt ?? new Date().toISOString() })
      .eq("payment_gateway", r.source)
      .in("gateway_ref", refs)
      .eq("status", "paid");
  } catch {
    /* recorded below either way */
  }

  try {
    const row = {
      payment_id: paymentId,
      source: r.source,
      user_id: userId,
      product_id: productId,
      refunded_at: r.refundedAt ?? null,
      amount_minor: Number.isInteger(r.amountMinor) ? r.amountMinor : null,
      currency: r.currency ?? null,
      ledger_outcome: ledger,
    };
    const ins = await db.from("payment_refunds").upsert(row, { onConflict: "payment_id", ignoreDuplicates: true }).select("payment_id");
    if (ins.error) return { outcome: "error", known, ledger };
    if (Array.isArray(ins.data) && ins.data.length > 0) return { outcome: "recorded", known, ledger };
    // Seen before: keep the latest ledger answer (a failed take-back that now worked).
    await db.from("payment_refunds").update({ ledger_outcome: ledger }).eq("payment_id", paymentId);
    return { outcome: "already", known, ledger };
  } catch {
    return { outcome: "error", known, ledger };
  }
}
