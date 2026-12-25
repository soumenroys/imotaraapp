// GET /api/cron/connect-scheduled
// Called by Vercel Cron every hour (connect-orphans runs the same sweep every 10 min).
// #331: cancels scheduled requests nobody confirmed once their time passed, and
// confirmed bookings nobody started once their start window closed.

export const maxDuration = 60;

import { NextRequest, NextResponse, after } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { markCronFired } from "@/lib/cron/heartbeat";
import { expireScheduledBookings, notifyExpiredBookings } from "@/lib/connect/scheduled";

const CRON_SECRET = process.env.CRON_SECRET ?? "";

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  if (!CRON_SECRET || authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  // 🔵 It fired. Recorded before the work, so a job that crashes
  // half-way still proves Vercel invoked it. Never throws.
  void markCronFired("/api/cron/connect-scheduled");

  const supabase = getSupabaseAdmin();
  const expired = await expireScheduledBookings(supabase);
  if (expired.length > 0) after(() => notifyExpiredBookings(supabase, expired));

  console.log(`[connect-scheduled] expired ${expired.length} scheduled booking(s)`);
  return NextResponse.json({ ok: true, expired: expired.length });
}
