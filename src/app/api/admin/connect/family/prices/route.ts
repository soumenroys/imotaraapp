// GET /api/admin/connect/family/prices — the DEFAULT family rates (paise per minute)
// PUT /api/admin/connect/family/prices — { chat, audio, video } in RUPEES per minute
// #309 owner 24 Dec 2026: admin sets ONE default that everyone sees; a link may have its own.
// Changing the default never changes a call already running (its rate is locked at start).

import { NextRequest, NextResponse } from "next/server";
import { connectAdminAuthorized, requireSuperAdmin } from "@/app/api/admin/_auth";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getFamilyPrices, pricesFromRupees, pricesToSetting } from "@/lib/connect/family";

export async function GET(req: NextRequest) {
  if (!(await connectAdminAuthorized(req))) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ ok: true, prices: await getFamilyPrices(getSupabaseAdmin()) });
}

export async function PUT(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (auth.admin.role === "connect_reviewer") return NextResponse.json({ ok: false, error: "Insufficient privileges" }, { status: 403 });

  const body = await req.json().catch(() => null);
  const { prices, error } = pricesFromRupees(body);
  if (!prices) return NextResponse.json({ ok: false, error }, { status: 400 });

  const { error: dbErr } = await getSupabaseAdmin().from("app_settings")
    .upsert({ key: "connect_family_prices", value: pricesToSetting(prices) }, { onConflict: "key" });
  if (dbErr) {
    console.error("[admin/family/prices] save failed:", dbErr.message);
    return NextResponse.json({ ok: false, error: "Could not save." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, prices });
}
