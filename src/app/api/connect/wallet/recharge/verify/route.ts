// POST /api/connect/wallet/recharge/verify
// Auth required. Verifies Razorpay payment signature and activates the recharge.
// Body: { razorpay_order_id, razorpay_payment_id, razorpay_signature }

export const maxDuration = 30;

import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { createInvoice } from "@/lib/imotara/invoiceUtils";
import { sendRechargeInvoiceEmail } from "@/lib/connect/mailer";

const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET ?? "";

/** "5 min video call" / "10 min chat" — what the person bought; null when not recorded. */
function boughtLabel(r: { bought_mode?: unknown; bought_minutes?: unknown } | null): string | null {
  const n = Number(r?.bought_minutes);
  if (!r || !Number.isInteger(n) || n < 1) return null;
  const what = r.bought_mode === "video" ? "video call" : r.bought_mode === "audio" ? "audio call" : "chat";
  return `${n} min ${what}`;
}

function verifyRazorpaySignature(orderId: string, paymentId: string, signature: string): boolean {
  if (!RAZORPAY_KEY_SECRET) return false;
  const payload = `${orderId}|${paymentId}`;
  const expected = createHmac("sha256", RAZORPAY_KEY_SECRET).update(payload).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return NextResponse.json({ ok: false, error: "Missing payment fields" }, { status: 400 });
  }

  if (!verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)) {
    console.error("[connect/recharge/verify] signature mismatch — possible spoofing attempt");
    return NextResponse.json({ ok: false, error: "Payment verification failed" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();

  // Fetch the pending recharge
  const { data: recharge } = await supabase
    .from("connect_recharges")
    .select("id, user_id, consultant_id, minutes_credited, consultant_credit, amount, currency_code, amount_inr, status")
    .eq("razorpay_order_id", razorpay_order_id)
    .single();

  if (!recharge) {
    return NextResponse.json({ ok: false, error: "Recharge record not found" }, { status: 404 });
  }
  if (recharge.user_id !== user.id) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }
  if (recharge.status === "completed") {
    // Idempotent — already processed
    return NextResponse.json({ ok: true, minutes_credited: recharge.minutes_credited });
  }
  // 🔴 A "failed" row can still be paid: the payment gateway lets the user retry on the
  // SAME order after a failed attempt, and the 30-minute expiry marks slow (UPI) payments
  // failed before they land. The signature above proves this order was paid, so it is
  // completed — refusing it took the money and gave no minutes.
  if (recharge.status !== "pending" && recharge.status !== "failed") {
    return NextResponse.json({ ok: false, error: "Recharge cannot be verified" }, { status: 409 });
  }

  // Mark recharge completed — .eq("status","pending") is the atomic idempotency gate:
  // only the first concurrent verify request wins; the second matches 0 rows and is ignored.
  const { data: markedRows, error: updateError } = await supabase
    .from("connect_recharges")
    .update({
      razorpay_payment_id,
      status:       "completed",
      completed_at: new Date().toISOString(),
    })
    .eq("id", recharge.id)
    .in("status", ["pending", "failed"])
    .select("id");

  if (updateError) {
    console.error("[connect/recharge/verify] mark failed:", updateError.message);
    return NextResponse.json({ ok: false, error: "Verification failed. Please contact info@imotara.com." }, { status: 500 });
  }
  if (!markedRows || markedRows.length === 0) {
    // Another concurrent request already completed this recharge
    return NextResponse.json({ ok: true, minutes_credited: recharge.minutes_credited });
  }

  // Note: connect_wallet is the consultant earnings ledger — do NOT create rows for regular users.
  // The paying user's balance is tracked via connect_recharges, not connect_wallet.

  // Fetch consultant name for invoice and email
  const { data: consultant } = await supabase
    .from("connect_consultants")
    .select("display_name")
    .eq("id", recharge.consultant_id)
    .limit(1)
    .maybeSingle();

  const consultantName = consultant?.display_name ?? "Companion";
  const amount         = Number(recharge.amount ?? 0);
  const currency       = recharge.currency_code ?? "INR";
  const minutes        = Number(recharge.minutes_credited ?? 0);
  // Use the INR equivalent stored at order-creation time. For INR consultants this
  // equals `amount`; for non-INR consultants the rate may have drifted between create
  // and verify — using the locked value ensures the invoice matches the actual charge.
  // Fallback to amount for legacy rows that predate the amount_inr column.
  if (recharge.amount_inr == null && currency !== "INR") {
    console.warn(
      "[connect/recharge/verify] WARN: amount_inr is NULL for non-INR recharge",
      recharge.id, "currency:", currency, "amount:", amount,
      "— invoice amountPaise will use consultant-currency value (likely wrong). Manual refund check required."
    );
  }
  const amountINR      = Number(recharge.amount_inr ?? recharge.amount ?? 0);

  // What was bought (SQL v48) — read separately so a missing column never
  // breaks verification. The invoice used to show the internal balance unit
  // ("8.08 min" for 5 video-call minutes, 22 Dec E2E).
  const { data: boughtRow } = await supabase
    .from("connect_recharges")
    .select("bought_mode, bought_minutes")
    .eq("id", recharge.id)
    .maybeSingle();
  const bought = boughtLabel(boughtRow as { bought_mode?: unknown; bought_minutes?: unknown } | null);

  // Create invoice record
  const invoice = await createInvoice(supabase, {
    userId:         user.id,
    productId:      "connect_session_minutes",
    description:    `Imotara Connect · Session with ${consultantName} · ${bought ?? `${minutes} min`}`,
    paymentGateway: "razorpay",
    gatewayRef:     razorpay_payment_id,
    amountPaise:    Math.round(amountINR * 100),
    currency:       "INR",
  });

  // Send invoice email to user (non-blocking)
  if (user.email) {
    sendRechargeInvoiceEmail({
      userEmail:       user.email,
      consultantName,
      minutesCredited: minutes,
      boughtLabel:     bought ?? undefined,
      amount,
      currency,
      paymentId:       razorpay_payment_id,
      invoiceNumber:   invoice?.invoiceNumber,
    }).catch((err) => console.error("[connect/recharge/verify] email error:", err));
  }

  return NextResponse.json({ ok: true, minutes_credited: recharge.minutes_credited });
}
