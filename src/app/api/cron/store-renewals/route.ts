// src/app/api/cron/store-renewals/route.ts
// GET /api/cron/store-renewals — daily.
//
// Asks Google about every Play subscription we have granted and extends the
// ones still active to Google's own expiry ⇒ lib/imotara/playRenewal.ts.
//
// 🔴 Why a sweep and not Google's push: Real-time developer notifications are
// OFF in Play Console (seen 6 Nov 2026) and need a Pub/Sub topic. A daily
// question needs nothing new, and catches a missed push too.
//
// 🔑 Apple too (6 Nov 2026): a renewal there gets a NEW transaction id the app
// sends only when the upgrade sheet restores purchases ⇒ sweepAppleRenewals.

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { markCronFired } from "@/lib/cron/heartbeat";
import { verifyGooglePlaySubscription, listVoidedPurchases } from "@/lib/googlePlay";
import { recordRefund } from "@/lib/imotara/paymentRefund";
import { sweepPlayRenewals, sweepAppleRenewals } from "@/lib/imotara/playRenewal";
import { appleSubscriptionExpiry } from "@/lib/apple/storeServer";
import { notifyGraceOnce } from "@/lib/imotara/billingIssue";
import { sendOne, fromAddress, isResendConfigured } from "@/lib/broadcast/resendClient";

export const maxDuration = 60;

const PACKAGE_NAME = process.env.GOOGLE_PLAY_PACKAGE_NAME ?? "com.imotara.imotara";

export async function GET(req: NextRequest) {
  const CRON_SECRET = process.env.CRON_SECRET ?? "";
  const bearer = req.headers.get("authorization") ?? "";
  const secret = (bearer.startsWith("Bearer ") ? bearer.slice(7) : "") || req.headers.get("x-cron-secret") || "";
  if (!CRON_SECRET || secret !== CRON_SECRET) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  void markCronFired("/api/cron/store-renewals");

  const out = await sweepPlayRenewals(getSupabaseAdmin(), {
    verify: (productId, token) => verifyGooglePlaySubscription(PACKAGE_NAME, productId, token),
  });
  const hasApple = !!(process.env.APPLE_IAP_ISSUER_ID && process.env.APPLE_IAP_KEY_ID && process.env.APPLE_IAP_PRIVATE_KEY);
  const apple = hasApple
    ? await sweepAppleRenewals(getSupabaseAdmin(), { expiry: (id) => appleSubscriptionExpiry(id) })
    : { checked: 0, extended: 0, errors: ["Apple IAP credentials not configured"] };
  // 🔑 Anyone newly in a billing grace period gets ONE email ⇒ lib/imotara/billingIssue.ts.
  const db = getSupabaseAdmin();
  const notified = isResendConfigured()
    ? await notifyGraceOnce(db, {
        emailOf: async (userId) => (await db.auth.admin.getUserById(userId)).data.user?.email ?? null,
        // #85: the email goes out in the language the person chose (profile sync ⇒ user_memory).
        langOf: async (userId) =>
          ((await db.from("user_memory").select("value").eq("user_id", userId).eq("type", "identity").eq("key", "preferred_lang").maybeSingle()).data?.value as string | undefined) ?? null,
        send: async (m) => (await sendOne({ from: fromAddress("Imotara"), replyTo: "social@imotara.com", ...m })).ok,
      })
    : { sent: 0, errors: ["Resend not configured — grace emails not sent"] };
  // #361 step 16: Play refunds — Google's voided purchases of the last 30 days, each handled once
  // (bought tokens from that payment taken back, refund recorded). Payments we never granted change nothing.
  const voided = { checked: 0, newRefunds: 0, errors: [] as string[] };
  const list = await listVoidedPurchases(PACKAGE_NAME);
  if (list === null) voided.errors.push("play voided purchases: could not ask Google");
  else {
    for (const v of list) {
      voided.checked++;
      const r = await recordRefund(db, {
        paymentId: v.purchaseToken,
        source: "google_play",
        invoiceRefs: [v.orderId],
        refundedAt: v.voidedTimeMillis ? new Date(v.voidedTimeMillis).toISOString() : null,
      });
      if (r.outcome === "recorded") voided.newRefunds++;
      if (r.outcome === "error") voided.errors.push(`play refund ${v.orderId ?? "?"}: not recorded`);
    }
  }
  const errors = [...out.errors, ...apple.errors, ...notified.errors, ...voided.errors];
  if (errors.length) console.error("[store-renewals]", errors.slice(0, 5));
  return NextResponse.json({
    ok: errors.length === 0,
    play: { checked: out.checked, extended: out.extended },
    apple: { checked: apple.checked, extended: apple.extended },
    graceEmails: notified.sent,
    playRefunds: { checked: voided.checked, new: voided.newRefunds },
    errors: errors.length,
  });
}
