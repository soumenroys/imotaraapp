// PATCH /api/admin/connect/[id]/fee
// Owner/admin only (not connect_reviewer). Changes a counsellor's platform fee.
// Body: { platform_fee_percent: number }  — 0 to 30.
// #261 (owner, 15 Dec 2026): set at approval, editable later; a change applies
// to NEW sessions only (each session snapshots its fee in connect_session_terms).
// ⛔ Never shown to the counsellor or users.

import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/app/api/admin/_auth";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { feePercentToRate } from "@/lib/connect/money";
import { callFeePercentToRate } from "@/lib/connect/callPricing";
import { callsEnabled } from "@/lib/connect/callsEnabled";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireSuperAdmin(req);
  if (!authResult.ok) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (authResult.admin.role === "connect_reviewer") {
    return NextResponse.json({ ok: false, error: "Insufficient privileges to change the platform fee" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => null);
  // Either fee may be sent alone (#281 adds the audio/video fee, 0–35 %).
  const hasChat = body?.platform_fee_percent !== undefined;
  const hasCall = callsEnabled() && body?.call_fee_percent !== undefined;
  const feeRate = hasChat ? feePercentToRate(body?.platform_fee_percent) : null;
  const callFeeRate = hasCall ? callFeePercentToRate(body?.call_fee_percent) : null;
  if (!hasChat && !hasCall) {
    return NextResponse.json({ ok: false, error: "Nothing to change" }, { status: 400 });
  }
  if (hasChat && feeRate === null) {
    return NextResponse.json({ ok: false, error: "Platform fee must be a number from 0 to 30 (%)" }, { status: 400 });
  }
  if (hasCall && callFeeRate === null) {
    return NextResponse.json({ ok: false, error: "Audio/video fee must be a number from 0 to 35 (%)" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  const { data: consultant } = await supabase
    .from("connect_consultants")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (!consultant) {
    return NextResponse.json({ ok: false, error: "Consultant not found" }, { status: 404 });
  }

  const { error } = await supabase
    .from("connect_consultant_terms")
    .upsert({
      consultant_id:     id,
      ...(feeRate !== null ? { platform_fee_rate: feeRate } : {}),
      ...(callFeeRate !== null ? { call_fee_rate: callFeeRate } : {}),
      updated_at:        new Date().toISOString(),
      updated_by:        authResult.admin.email ?? authResult.admin.id,
    }, { onConflict: "consultant_id" });
  if (error) {
    console.error("[admin/connect/fee] upsert failed:", error.message, "consultant:", id);
    return NextResponse.json({ ok: false, error: "Could not save the platform fee. Please try again." }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    ...(feeRate !== null ? { platform_fee_percent: Math.round(feeRate * 1000) / 10 } : {}),
    ...(callFeeRate !== null ? { call_fee_percent: Math.round(callFeeRate * 1000) / 10 } : {}),
  });
}
