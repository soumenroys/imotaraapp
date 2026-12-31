// POST /api/payments/apple/notifications — App Store Server Notifications (version 2).
//
// #361 Phase 2 step 16 (31 Dec 2026): Apple tells us when a purchase is REFUNDED or REVOKED; the bought
// tokens from that payment are taken back and the refund recorded (lib/imotara/paymentRefund.ts).
//
// ⛔ The message is never trusted on its own. Its signature is checked, it must be for THIS app, and then
//    Apple's own server is asked about the transaction (verifyAppleTransaction): only if Apple says it
//    is revoked does anything change. A forged or replayed message can therefore do nothing.
// Every other notification type is answered 200 and ignored (subscription renewals stay with the daily
// sweep). 5xx only when Apple could not be asked — Apple then sends the message again.
//
// The URL is set in App Store Connect → App Information → App Store Server Notifications (owner step).

import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { APPLE_BUNDLE_ID, APPLE_TRANSACTION_ID, verifyAppleJWS, verifyAppleTransaction } from "@/lib/apple/storeServer";
import { recordRefund } from "@/lib/imotara/paymentRefund";

export const dynamic = "force-dynamic";

const REFUND_TYPES = new Set(["REFUND", "REVOKE"]);

function decode(jws: string): Record<string, unknown> | null {
  try {
    return JSON.parse(Buffer.from(jws.split(".")[1] ?? "", "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

const ok = (extra: Record<string, unknown> = {}) => NextResponse.json({ ok: true, ...extra });

export async function POST(req: Request) {
  let body: { signedPayload?: unknown } | null = null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const signed = body?.signedPayload;
  if (typeof signed !== "string" || signed.length > 200_000 || !verifyAppleJWS(signed)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const payload = decode(signed);
  const data = (payload?.data ?? null) as Record<string, unknown> | null;
  if (!payload || !data || data.bundleId !== APPLE_BUNDLE_ID) return ok({ ignored: "other_app" });
  if (!REFUND_TYPES.has(String(payload.notificationType ?? ""))) return ok({ ignored: "type" });

  const txJws = typeof data.signedTransactionInfo === "string" ? data.signedTransactionInfo : "";
  if (!txJws || !verifyAppleJWS(txJws)) return NextResponse.json({ ok: false }, { status: 400 });
  const tx = decode(txJws);
  const transactionId = String(tx?.transactionId ?? "");
  if (!APPLE_TRANSACTION_ID.test(transactionId)) return NextResponse.json({ ok: false }, { status: 400 });

  // Ask Apple itself.
  const check = await verifyAppleTransaction(transactionId);
  if (!check.ok) return NextResponse.json({ ok: false, error: "apple_unreachable" }, { status: 503 });
  if (!check.revoked) return ok({ ignored: "not_revoked" });

  const revokedMs = Number(tx?.revocationDate);
  const result = await recordRefund(getSupabaseAdmin(), {
    paymentId: transactionId,
    source: "apple",
    refundedAt: Number.isFinite(revokedMs) && revokedMs > 0 ? new Date(revokedMs).toISOString() : null,
  });
  if (result.outcome === "error") return NextResponse.json({ ok: false }, { status: 503 });
  return ok({ refund: result.outcome });
}
