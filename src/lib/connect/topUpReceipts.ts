// src/lib/connect/topUpReceipts.ts
// #332 P10: the invoice + receipt mail for a Connect purchase, shared by the
// browser verify routes AND the payment webhook. Before, a top-up the webhook
// completed (page closed before verify) got no receipt mail, and a family
// top-up got none on either path.
//
// Call it only from the request that WON the completion (the status change
// for a companion recharge, `credited` for a family top-up) — that is what
// makes it once per payment. The invoice itself is one per payment anyway
// (createInvoice looks up gateway_ref first).
import type { getSupabaseAdmin } from "@/lib/supabaseServer";
import { createInvoice } from "@/lib/imotara/invoiceUtils";
import { sendRechargeInvoiceEmail, sendFamilyTopUpReceiptEmail } from "@/lib/connect/mailer";

type SupabaseAdmin = ReturnType<typeof getSupabaseAdmin>;

export function boughtLabel(r: { bought_mode?: unknown; bought_minutes?: unknown } | null): string | null {
  const n = Number(r?.bought_minutes);
  if (!r || !Number.isInteger(n) || n < 1) return null;
  const what = r.bought_mode === "video" ? "video call" : r.bought_mode === "audio" ? "audio call" : "chat";
  return `${n} min ${what}`;
}

async function emailOf(db: SupabaseAdmin, userId: string, known?: string | null): Promise<string | null> {
  if (known) return known;
  try {
    const { data } = await db.auth.admin.getUserById(userId);
    return data?.user?.email ?? null;
  } catch { return null; }
}

/** Companion-minutes recharge: invoice + receipt mail. Never throws. */
export async function finishRechargeReceipt(
  db: SupabaseAdmin,
  args: { rechargeId: string; paymentId: string; userEmail?: string | null; logTag: string },
): Promise<void> {
  try {
    const { data: r } = await db
      .from("connect_recharges")
      .select("id, user_id, consultant_id, amount, amount_inr, currency_code, minutes_credited")
      .eq("id", args.rechargeId)
      .maybeSingle();
    if (!r) return;
    const { data: consultant } = await db
      .from("connect_consultants").select("display_name").eq("id", r.consultant_id).limit(1).maybeSingle();
    const consultantName = consultant?.display_name ?? "Companion";
    const amount   = Number(r.amount ?? 0);
    const currency = r.currency_code ?? "INR";
    const minutes  = Number(r.minutes_credited ?? 0);
    if (r.amount_inr == null && currency !== "INR") {
      console.warn(`${args.logTag} amount_inr is NULL for non-INR recharge`, r.id, "— invoice may use the wrong amount");
    }
    const amountINR = Number(r.amount_inr ?? r.amount ?? 0);
    // What was bought (SQL v48) — read separately so a missing column never breaks this.
    const { data: boughtRow } = await db
      .from("connect_recharges").select("bought_mode, bought_minutes").eq("id", r.id).maybeSingle();
    const bought = boughtLabel(boughtRow as { bought_mode?: unknown; bought_minutes?: unknown } | null);

    const invoice = await createInvoice(db, {
      userId:         r.user_id,
      productId:      "connect_session_minutes",
      description:    `Imotara Connect · Session with ${consultantName} · ${bought ?? `${minutes} min`}`,
      paymentGateway: "razorpay",
      gatewayRef:     args.paymentId,
      amountPaise:    Math.round(amountINR * 100),
      currency:       "INR",
    });
    const to = await emailOf(db, r.user_id, args.userEmail);
    if (to) {
      await sendRechargeInvoiceEmail({
        userEmail: to, consultantName, minutesCredited: minutes, boughtLabel: bought ?? undefined,
        amount, currency, paymentId: args.paymentId, invoiceNumber: invoice?.invoiceNumber,
      });
    }
  } catch (e) {
    console.error(`${args.logTag} receipt failed:`, e);
  }
}

/** Family shared-balance top-up: invoice + receipt mail. Never throws. */
export async function finishFamilyTopUpReceipt(
  db: SupabaseAdmin,
  // #361 step 24: a token pack bought into the family balance names the pack on the invoice.
  args: { userId: string; paise: number; paymentId: string; userEmail?: string | null; logTag: string; productId?: string; description?: string },
): Promise<void> {
  try {
    const invoice = await createInvoice(db, {
      userId: args.userId,
      productId: args.productId ?? "connect_family_balance",
      description: args.description ?? "Imotara Connect · Family balance",
      paymentGateway: "razorpay",
      gatewayRef: args.paymentId,
      amountPaise: args.paise,
      currency: "INR",
    });
    const to = await emailOf(db, args.userId, args.userEmail);
    if (to) {
      await sendFamilyTopUpReceiptEmail({
        userEmail: to, amount: args.paise / 100, currency: "INR",
        paymentId: args.paymentId, invoiceNumber: invoice?.invoiceNumber,
      });
    }
  } catch (e) {
    console.error(`${args.logTag} receipt failed:`, e);
  }
}
