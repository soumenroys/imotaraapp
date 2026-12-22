
// GET /api/connect/consultant/earnings
// Auth required. Returns consultant's earnings summary and recent sessions.

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { splitForSession, getSessionPriceTerms, type SessionPriceTerms } from "@/lib/connect/money";
import { currentConsultant } from "@/lib/connect/currentConsultant";

export async function GET(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();

  // #305: the current entry (an account may also hold old deleted ones); approved only.
  const { data: current } = await currentConsultant<{ id: string; rate_per_min: number; currency_code: string; status: string; sessions_completed: number }>(
    supabase, user.id, "id, rate_per_min, currency_code, status, sessions_completed");
  const consultant = current?.status === "approved" ? current : null;

  if (!consultant) {
    return NextResponse.json({ ok: false, error: "Consultant profile not found" }, { status: 404 });
  }

  const { data: wallet } = await supabase
    .from("connect_wallet")
    .select("earned_amount, earned_currency, pending_payout")
    .eq("user_id", user.id)
    .single();

  // Recent completed sessions for this consultant.
  // rate_per_min is locked at session creation — use it, not the consultant's current rate.
  const { data: sessions } = await supabase
    .from("connect_sessions")
    .select("id, user_id, started_at, ended_at, minutes_used, translated_minutes, credit_minutes_used, rate_per_min, consultant_credited, rating, created_at")
    .eq("consultant_id", consultant.id)
    .eq("status", "completed")
    .order("ended_at", { ascending: false })
    .limit(20);

  // #261: earnings = what was actually credited. Before the credit settles
  // (or for old rows) it is worked out with that session's own fee — the
  // fee itself is never sent to the companion.
  const rows = sessions ?? [];
  const pendingIds = rows.filter((s) => s.consultant_credited == null).map((s) => s.id);
  // #281: chat/audio/video — each unsettled session's own price terms (rare:
  // credits normally settle at completion).
  const termsBySession: Record<string, SessionPriceTerms> = {};
  await Promise.all(pendingIds.map(async (sid) => {
    termsBySession[sid] = await getSessionPriceTerms(supabase, sid, consultant.id);
  }));

  const sessionsWithEarnings = rows.map((s) => {
    const { consultant_credited, translated_minutes, credit_minutes_used, ...rest } = s;
    let earnings: number;
    if (consultant_credited != null) {
      earnings = Number(consultant_credited);
    } else {
      const lockedRate = s.rate_per_min != null ? Number(s.rate_per_min) : Number(consultant.rate_per_min);
      earnings = splitForSession(
        termsBySession[s.id], Number(s.minutes_used ?? 0), lockedRate,
        Number(translated_minutes ?? 0),
        credit_minutes_used != null ? Number(credit_minutes_used) : undefined,
      ).consultantCredited;
    }
    return { ...rest, earnings, currency: consultant.currency_code };
  });

  return NextResponse.json({
    ok: true,
    earned_amount:      wallet?.earned_amount  ?? 0,
    earned_currency:    wallet?.earned_currency ?? consultant.currency_code,
    pending_payout:     wallet?.pending_payout  ?? 0,
    sessions_completed: consultant.sessions_completed,
    rate_per_min:       consultant.rate_per_min,
    sessions:           sessionsWithEarnings,
  });
}
