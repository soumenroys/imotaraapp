// POST /api/connect/family/calls/[id]/call-token — a call pass for an ACTIVE family audio/video call.
// #309. Same calling service as Connect sessions; billing must be ticking (no free calls).

export const maxDuration = 30;

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { acsEnv, tokenFor } from "@/lib/connect/acs";
import { callsEnabled } from "@/lib/connect/callsEnabled";
import { loadCall, prepareFamilyCall } from "@/lib/connect/familyCalls";
import { FAMILY_MAX_TICK_SECONDS } from "@/lib/connect/family";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getConnectUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  const env = acsEnv();
  if (!env || !callsEnabled()) return NextResponse.json({ ok: false, error: "Calls are not available yet." }, { status: 503 });

  const db = getSupabaseAdmin();
  const call = await loadCall(db, id, user.id);
  if (!call) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  if (call.mode === "chat") return NextResponse.json({ ok: false, error: "This is a chat." }, { status: 400 });
  if (call.status !== "active") return NextResponse.json({ ok: false, error: "This call is not active." }, { status: 409 });
  const last = Date.parse(call.last_billed_at ?? call.started_at ?? "");
  if (!Number.isFinite(last) || Date.now() - last > FAMILY_MAX_TICK_SECONDS * 1000) {
    return NextResponse.json({ ok: false, error: "Reconnecting…", reconnecting: true }, { status: 409 });
  }

  const side = call.caller_id === user.id ? "caller" : "callee";
  const prepared = await prepareFamilyCall(db, env, call.id, side);
  const tok = prepared ? await tokenFor(env, prepared.userId) : null;
  if (!prepared || !tok) return NextResponse.json({ ok: false, error: "The call could not be started. Please try again." }, { status: 502 });
  return NextResponse.json({ ok: true, token: tok.token, expiresOn: tok.expiresOn, roomId: prepared.roomId, userId: prepared.userId, side, mode: call.mode });
}
