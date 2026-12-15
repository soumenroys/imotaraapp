// PATCH /api/admin/connect/payouts/[id]
// Update payout status: pending → processing → completed | failed
// Body: { status: "processing"|"completed"|"failed"; admin_note?: string }
// Auth: admin or owner.

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { requireSuperAdmin } from "@/app/api/admin/_auth";

const VALID_STATUSES = ["processing", "completed", "failed"] as const;

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const authResult = await requireSuperAdmin(req);
  if (!authResult.ok) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (authResult.admin.role === "connect_reviewer") {
    return NextResponse.json({ ok: false, error: "Insufficient privileges to approve payouts" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const status = body?.status;
  const admin_note: string | undefined = body?.admin_note;

  if (!VALID_STATUSES.includes(status)) {
    return NextResponse.json({ ok: false, error: "status must be processing, completed, or failed" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();

  const { data: payout } = await supabase
    .from("connect_payouts")
    .select("id, status, consultant_user_id, amount")
    .eq("id", id)
    .single();

  if (!payout) return NextResponse.json({ ok: false, error: "Payout not found" }, { status: 404 });

  if (Number(payout.amount) <= 0) {
    return NextResponse.json({ ok: false, error: "Payout amount must be positive" }, { status: 422 });
  }

  if (payout.status === "completed") {
    return NextResponse.json({ ok: false, error: "Payout already completed" }, { status: 409 });
  }
  // #261 F5: 'failed' is final too. Its hold was already released
  // (decrement_pending_payout); moving it on to 'completed' would debit the
  // wallet for money never sent, and 'failed' twice released the hold twice.
  // The counsellor simply requests a new payout.
  if (payout.status === "failed") {
    return NextResponse.json({ ok: false, error: "Payout already failed — ask the companion to request a new payout" }, { status: 409 });
  }
  if (payout.status === status) {
    return NextResponse.json({ ok: false, error: `Payout is already ${status}` }, { status: 409 });
  }

  const update: Record<string, unknown> = { status };
  if (admin_note) update.admin_note = admin_note;
  if (status === "completed") update.processed_at = new Date().toISOString();

  // Optimistic lock: only update if not already completed, preventing a concurrent
  // double-complete race from decrementing pending_payout twice.
  const { data: wonRows, error } = await supabase
    .from("connect_payouts")
    .update(update)
    .eq("id", id)
    .eq("status", payout.status) // optimistic lock on the exact status we checked
    .select("id");

  if (error) {
    console.error("[admin/connect/payouts PATCH] DB update failed:", error.message, "payout:", id);
    return NextResponse.json({ ok: false, error: "Internal error" }, { status: 500 });
  }
  if (!wonRows || wonRows.length === 0) {
    return NextResponse.json({ ok: false, error: "Payout changed meanwhile — reload and try again" }, { status: 409 });
  }

  // Wallet accounting on terminal transitions (connect_v38):
  // - completed → finalize_completed_payout: debits BOTH earned_amount and
  //   pending_payout atomically. Debiting earned_amount is essential — the
  //   available balance is (earned - pending), so releasing only the hold
  //   would make the same lifetime earnings withdrawable again after every
  //   completed payout (the v38 accounting-hole fix).
  // - failed → decrement_pending_payout: the money was never sent, so only
  //   the hold is released and earnings are preserved. Without this, the
  //   consultant's pending_payout stays inflated permanently, making
  //   available = earned - pending_payout = 0 for future requests.
  if (status === "completed" || status === "failed") {
    const rpcName = status === "completed" ? "finalize_completed_payout" : "decrement_pending_payout";
    const { error: decrementErr } = await supabase
      .rpc(rpcName, {
        p_user_id: payout.consultant_user_id,
        p_amount:  Number(payout.amount),
      });
    if (decrementErr) {
      const errorContext = status === "completed"
        ? "Payout marked complete but wallet finalization failed — contact engineering before retrying"
        : "Payout marked failed but pending_payout decrement failed — consultant may be permanently unable to request payout";
      console.error(`[admin/connect/payouts PATCH] CRITICAL: ${rpcName} failed:`, decrementErr.message, "payout:", id);
      return NextResponse.json({ ok: false, error: errorContext }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true });
}
