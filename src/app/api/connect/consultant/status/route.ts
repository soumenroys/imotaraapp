
// PATCH /api/connect/consultant/status
// Auth required. Approved consultants toggle their is_online status.
// Body: { is_online: boolean }

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { currentConsultant } from "@/lib/connect/currentConsultant";

export async function PATCH(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (body === null || typeof body.is_online !== "boolean") {
    return NextResponse.json({ ok: false, error: "is_online (boolean) required" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();

  // #305: the current entry — an account may also hold old deleted ones.
  const { data: consultant } = await currentConsultant<{ id: string; status: string }>(supabase, user.id, "id, status");

  if (!consultant) {
    return NextResponse.json({ ok: false, error: "Consultant profile not found" }, { status: 404 });
  }
  if (consultant.status !== "approved") {
    return NextResponse.json({ ok: false, error: "Account not approved yet" }, { status: 403 });
  }

  const { error } = await supabase
    .from("connect_consultants")
    .update({ is_online: body.is_online })
    .eq("id", consultant.id);

  if (error) {
    console.error("[consultant/status PATCH] update error:", error.message);
    return NextResponse.json({ ok: false, error: "Failed to update status. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, is_online: body.is_online });
}
