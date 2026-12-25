// POST /api/connect/sessions/[id]/presence
// #332 P7: the COMPANION's session screen says "still here" about every 30 s
// (COMPANION_PING_MS). The user's billing tick bills a minute only while this
// is fresh (lib/connect/companionPresence.ts). Companion only; any other
// caller gets 403. Returns { ok, status }.

export const maxDuration = 15;

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { markCompanionSeen } from "@/lib/connect/companionPresence";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getConnectUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  if (!UUID.test(id)) return NextResponse.json({ ok: false, error: "Session not found" }, { status: 404 });

  const supabase = getSupabaseAdmin();
  const { data: s } = await supabase
    .from("connect_sessions")
    .select("id, consultant_id, status")
    .eq("id", id)
    .maybeSingle();
  if (!s) return NextResponse.json({ ok: false, error: "Session not found" }, { status: 404 });

  const { data: c } = await supabase
    .from("connect_consultants")
    .select("user_id")
    .eq("id", s.consultant_id)
    .maybeSingle();
  if (c?.user_id !== user.id) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  if (s.status === "active" || s.status === "pending") await markCompanionSeen(supabase, id);
  return NextResponse.json({ ok: true, status: s.status });
}
