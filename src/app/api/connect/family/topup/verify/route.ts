// POST /api/connect/family/topup/verify — { razorpay_order_id, razorpay_payment_id, razorpay_signature }
// #309: after checkout. What was paid, for which link and by whom comes from the ORDER our
// server made (read back from the provider) — never from the browser. Adds once (SQL v50);
// the webhook does the same if the page was closed.

export const maxDuration = 30;

import { NextRequest, NextResponse, after } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { fetchRzpOrder, orderNotes } from "@/lib/imotara/razorpayOrder";
import { finishFamilyTopUpReceipt } from "@/lib/connect/topUpReceipts";
import { creditFamilyTopUp, FAMILY_TOPUP_PURPOSE } from "@/lib/connect/family";
import { FAMILY_TOKENS_PURPOSE, familyPackInvoiceLabel, familyTokenBalance, settleFamilyPack } from "@/lib/connect/familyTokens";

function signatureOk(orderId: string, paymentId: string, signature: string): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET ?? "";
  if (!secret) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex"));
  const got = Buffer.from(signature);
  return expected.length === got.length && timingSafeEqual(expected, got);
}

export async function POST(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const orderId = String(body?.razorpay_order_id ?? "");
  const paymentId = String(body?.razorpay_payment_id ?? "");
  const signature = String(body?.razorpay_signature ?? "");
  if (!orderId || !paymentId || !signature) return NextResponse.json({ ok: false, error: "Missing payment fields" }, { status: 400 });
  if (!signatureOk(orderId, paymentId, signature)) {
    console.error("[family/topup/verify] signature mismatch");
    return NextResponse.json({ ok: false, error: "Payment verification failed" }, { status: 400 });
  }

  const order = await fetchRzpOrder(orderId);
  if (!order) return NextResponse.json({ ok: false, error: "Could not confirm the payment yet. It will be added shortly." }, { status: 503 });
  const notes = orderNotes(order);
  if ((notes.purpose !== FAMILY_TOPUP_PURPOSE && notes.purpose !== FAMILY_TOKENS_PURPOSE) || notes.userId !== user.id || !notes.link_id) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }
  if (String(order.currency).toUpperCase() !== "INR" || order.status !== "paid") {
    return NextResponse.json({ ok: false, error: "Could not confirm the payment yet. It will be added shortly." }, { status: 409 });
  }

  const db = getSupabaseAdmin();
  // #361 step 24: a token pack into the family balance (same receipt path, the pack named on the invoice).
  if (notes.purpose === FAMILY_TOKENS_PURPOSE) {
    const productId = String(notes.productId ?? "");
    const p = await settleFamilyPack(db, { linkId: notes.link_id, userId: user.id, productId, paise: order.amount, paymentId });
    if (!p.ok) {
      console.error("[family/topup/verify] pack not added:", p.reason);
      return NextResponse.json({ ok: false, error: "Payment received but not added yet. Please write to info@imotara.com." }, { status: 500 });
    }
    if (p.granted) {
      after(() => finishFamilyTopUpReceipt(db, { userId: user.id, paise: order.amount, paymentId, userEmail: user.email, logTag: "[family/topup/verify]", productId, description: familyPackInvoiceLabel(productId) }));
    }
    return NextResponse.json({ ok: true, tokensAdded: p.tokens, personal: p.personal, tokens: p.personal ? null : await familyTokenBalance(db, notes.link_id) });
  }
  const r = await creditFamilyTopUp(db, { linkId: notes.link_id, userId: user.id, paise: order.amount, paymentId });
  if (!r.ok) {
    return NextResponse.json({ ok: false, error: "Payment received but not added yet. Please write to social@imotara.com." }, { status: 500 });
  }
  if (r.credited) {
    // Invoice + receipt mail (#332 P10) — the webhook does the same when it adds it first.
    // In after(): the person sees the new balance at once, not after the mail.
    after(() => finishFamilyTopUpReceipt(db, { userId: user.id, paise: order.amount, paymentId, userEmail: user.email, logTag: "[family/topup/verify]" }));
  }
  return NextResponse.json({ ok: true, balance_paise: r.balancePaise });
}
