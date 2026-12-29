// GET /api/cron/payment-reminders — #359 part 2, daily 08:45 IST.
// Mails info@ + SERVICE_ALERT_TO 7 days and 1 day before each paid service's
// next due date, so a declined card is fixed before the vendor switches it off
// (Azure 29 Dec, Supabase 6–7 Dec 2026).

import { NextRequest, NextResponse } from "next/server";
import { cronAuthorised } from "@/app/api/admin/social/_guard";
import { markCronFired } from "@/lib/cron/heartbeat";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { remindersDue, reminderMail, todayInIst, type DueRow } from "@/lib/serviceHealth/reminders";
import { sendServiceMail } from "@/lib/serviceHealth/run";

export async function GET(req: NextRequest) {
  const auth = cronAuthorised(req);
  if (!auth.ok) return NextResponse.json({ error: auth.reason }, { status: 401 });
  void markCronFired("/api/cron/payment-reminders");

  const db = getSupabaseAdmin();
  const [rows, sent] = await Promise.all([
    db.from("paid_services").select("id, name, next_due_on, amount, how_paid, status, status_note").not("next_due_on", "is", null),
    db.from("payment_reminders_sent").select("paid_service_id, due_on, kind"),
  ]);
  if (rows.error || sent.error) return NextResponse.json({ error: (rows.error ?? sent.error)?.message }, { status: 500 });

  const already = new Set((sent.data ?? []).map((s) => `${s.paid_service_id}|${s.due_on}|${s.kind}`));
  const due = remindersDue((rows.data ?? []) as DueRow[], todayInIst(), already);
  if (due.length === 0) return NextResponse.json({ ok: true, mailed: 0 });

  const okSent = await sendServiceMail(reminderMail(due));
  if (okSent) {
    await db.from("payment_reminders_sent").upsert(
      due.map((d) => ({ paid_service_id: d.row.id, due_on: d.row.next_due_on, kind: d.kind })),
    );
  }
  return NextResponse.json({ ok: okSent, mailed: due.length });
}
