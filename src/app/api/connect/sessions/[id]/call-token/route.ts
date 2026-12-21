// POST /api/connect/sessions/[id]/call-token
// #281: a 60-minute calling token for this session's audio/video call.
// Only the session's user or its companion; only while the session is
// active and its per-minute billing is alive (the user's screen ticks). The
// room and this side's anonymous identity are created on first need and the
// identity is (re-)added to the room. The browser also calls this to refresh
// its token — the same checks apply, so a paused or ended session gets none.
// Returns { ok, token, expiresOn, roomId, userId, side, mode }.

export const maxDuration = 30;

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { acsEnv, tokenFor } from "@/lib/connect/acs";
import { prepareCallFor } from "@/lib/connect/callRoom";
import { isCallBillingFresh, BILLING_PAUSED_MESSAGE } from "@/lib/connect/billingFresh";
import { isCallMode } from "@/lib/connect/callPricing";
import { callsEnabled } from "@/lib/connect/callsEnabled";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: sessionId } = await params;
  const user = await getConnectUser(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId)) {
    return NextResponse.json({ ok: false, error: "Session not found" }, { status: 404 });
  }

  const env = acsEnv();
  if (!env || !callsEnabled()) {
    return NextResponse.json({ ok: false, error: "Calls are not available yet." }, { status: 503 });
  }

  const supabase = getSupabaseAdmin();
  const { data: session, error } = await supabase
    .from("connect_sessions")
    .select("id, user_id, consultant_id, status, mode, last_tick_at, started_at")
    .eq("id", sessionId)
    .maybeSingle();
  if (error || !session) {
    return NextResponse.json({ ok: false, error: "Session not found" }, { status: 404 });
  }

  const { data: consultant } = await supabase
    .from("connect_consultants")
    .select("user_id")
    .eq("id", session.consultant_id)
    .maybeSingle();
  const isConsultant = consultant?.user_id === user.id;
  const isUser = session.user_id === user.id;
  if (!isConsultant && !isUser) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  if (!isCallMode(session.mode)) {
    return NextResponse.json({ ok: false, error: "This is a chat session." }, { status: 400 });
  }
  if (session.status !== "active") {
    return NextResponse.json({ ok: false, error: "This session is not active." }, { status: 409 });
  }
  if (!isCallBillingFresh({ nowMs: Date.now(), lastTickAt: session.last_tick_at, startedAt: session.started_at })) {
    return NextResponse.json({ ok: false, error: BILLING_PAUSED_MESSAGE, reconnecting: true }, { status: 409 });
  }

  const side = isConsultant ? "companion" : "client";
  const call = await prepareCallFor(supabase, env, sessionId, side);
  const tok = call ? await tokenFor(env, call.userId) : null;
  if (!call || !tok) {
    return NextResponse.json({ ok: false, error: "The call could not be started. Please try again." }, { status: 502 });
  }

  return NextResponse.json({
    ok: true,
    token: tok.token,
    expiresOn: tok.expiresOn,
    roomId: call.roomId,
    userId: call.userId,
    side,
    mode: session.mode,
  });
}
