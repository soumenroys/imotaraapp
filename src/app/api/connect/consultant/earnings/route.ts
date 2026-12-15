
// GET /api/connect/consultant/earnings
// Auth required. Returns consultant's earnings summary and recent sessions.

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { splitSessionEarnings, getConsultantFeeRate } from "@/lib/connect/money";

export async function GET(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();

  const { data: consultant } = await supabase
    .from("connect_consultants")
    .select("id, rate_per_min, currency_code, status, sessions_completed")
    .eq("user_id", user.id)
    .eq("status", "approved")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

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
  // fee itself is never sent to the counsellor.
  const rows = sessions ?? [];
  const pendingIds = rows.filter((s) => s.consultant_credited == null).map((s) => s.id);
  const feeBySession: Record<string, number> = {};
  if (pendingIds.length > 0) {
    const { data: terms } = await supabase
      .from("connect_session_terms")
      .select("session_id, platform_fee_rate")
      .in("session_id", pendingIds);
    for (const t of terms ?? []) feeBySession[t.session_id] = Number(t.platform_fee_rate);
  }
  const currentFee = pendingIds.length > 0 ? await getConsultantFeeRate(supabase, consultant.id) : 0;

  const sessionsWithEarnings = rows.map((s) => {
    const { consultant_credited, translated_minutes, credit_minutes_used, ...rest } = s;
    let earnings: number;
    if (consultant_credited != null) {
      earnings = Number(consultant_credited);
    } else {
      const lockedRate = s.rate_per_min != null ? Number(s.rate_per_min) : Number(consultant.rate_per_min);
      earnings = splitSessionEarnings(
        Number(s.minutes_used ?? 0), lockedRate, feeBySession[s.id] ?? currentFee,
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
