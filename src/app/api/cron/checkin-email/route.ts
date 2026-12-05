// src/app/api/cron/checkin-email/route.ts
// GET /api/cron/checkin-email — hourly. #184 next-day check-in email ⇒ lib/checkinEmail.
//
// ⛔ OFF unless IMOTARA_CHECKIN_EMAIL=on. The owner's rule (5 Dec 2026): nothing is sent
//    until the privacy paragraph is live AND the owner has seen a test email.
// Sender: Imotara <social@imotara.com>, replies to social@ (Suchismita has left; no mail
// in anyone's personal name). No CC on these: they are private to the person.

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { markCronFired } from "@/lib/cron/heartbeat";
import { sendOne, isResendConfigured } from "@/lib/broadcast/resendClient";
import { unsubscribeHeaders, unsubscribeUrl } from "@/lib/broadcast/unsubscribe";
import { sweepCheckinEmails } from "@/lib/checkinEmail/sweep";
import { CHECKIN_EMAIL_ID } from "@/lib/checkinEmail/rules";

export const maxDuration = 60;

const FROM = "Imotara <social@imotara.com>";
const SITE = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || "https://www.imotara.com";

export async function GET(req: NextRequest) {
  const CRON_SECRET = process.env.CRON_SECRET ?? "";
  const bearer = req.headers.get("authorization") ?? "";
  const secret = (bearer.startsWith("Bearer ") ? bearer.slice(7) : "") || req.headers.get("x-cron-secret") || "";
  if (!CRON_SECRET || secret !== CRON_SECRET) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  void markCronFired("/api/cron/checkin-email");

  if (process.env.IMOTARA_CHECKIN_EMAIL !== "on") {
    return NextResponse.json({ ok: true, enabled: false });
  }
  if (!isResendConfigured()) {
    return NextResponse.json({ ok: false, error: "Resend not configured" });
  }

  const db = getSupabaseAdmin();
  const out = await sweepCheckinEmails(db, {
    now: new Date(),
    openUrl: `${SITE}/chat`,
    unsubscribeUrl: (email) => unsubscribeUrl(email, CHECKIN_EMAIL_ID),
    unsubscribeHeaders: (email) => unsubscribeHeaders("broadcast", email, CHECKIN_EMAIL_ID),
    isAnonymous: async (userId) => {
      const { data } = await db.auth.admin.getUserById(userId);
      // Unknown user ⇒ treat as a guest: no email.
      return !data?.user || !!data.user.is_anonymous;
    },
    send: async (m) => (await sendOne({ from: FROM, replyTo: "social@imotara.com", ...m })).ok,
  });
  if (out.errors.length) console.error("[checkin-email]", out.errors.slice(0, 5));
  return NextResponse.json({ ok: out.errors.length === 0, enabled: true, ...out });
}
