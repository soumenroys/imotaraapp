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
  const feeRate = feePercentToRate(body?.platform_fee_percent);
  if (feeRate === null) {
    return NextResponse.json({ ok: false, error: "Platform fee must be a number from 0 to 30 (%)" }, { status: 400 });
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
      platform_fee_rate: feeRate,
      updated_at:        new Date().toISOString(),
      updated_by:        authResult.admin.email ?? authResult.admin.id,
    }, { onConflict: "consultant_id" });
  if (error) {
    console.error("[admin/connect/fee] upsert failed:", error.message, "consultant:", id);
    return NextResponse.json({ ok: false, error: "Could not save the platform fee. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, platform_fee_percent: Math.round(feeRate * 1000) / 10 });
}
