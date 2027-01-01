// GET  /api/connect/family/calls/[id] — the call, the other person's name, the shared balance
// POST /api/connect/family/calls/[id] — { action: "accept" | "decline" | "end" }
// #309. Only the person called can accept / decline; either can end.

export const maxDuration = 30;

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { currentConsultant } from "@/lib/connect/currentConsultant";
import { loadCall, balanceOf, endFamilyCall, liveLinkFor, callMinutesLeft } from "@/lib/connect/familyCalls";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getConnectUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  const db = getSupabaseAdmin();
  const call = await loadCall(db, id, user.id);
  if (!call) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });

  const otherId = call.caller_id === user.id ? call.callee_id : call.caller_id;
  const { data: c } = await currentConsultant<{ display_name: string }>(db, otherId, "display_name");
  let otherName = c?.display_name ?? null;
  if (!otherName) {
    const { data: au } = await db.auth.admin.getUserById(otherId);
    const meta = (au?.user?.user_metadata ?? {}) as Record<string, unknown>;
    otherName = String(meta.full_name ?? meta.name ?? "").trim().slice(0, 80) || "Your family member";
  }
  const paise = await balanceOf(db, call.link_id);
  const m = await callMinutesLeft(db, call, { balancePaise: paise });
  return NextResponse.json({
    ok: true,
    call: {
      id: call.id, mode: call.mode, status: call.status, incoming: call.callee_id === user.id,
      ratePaiseMin: call.rate_paise_min, startedAt: call.started_at, endedAt: call.ended_at,
      billedSeconds: call.billed_seconds, chargedPaise: call.charged_paise, endReason: call.end_reason,
    },
    otherName,
    balancePaise: paise,
    // #361 step 21: token-mode calls also say "≈ N minutes" and when to warn.
    ...(m && { minutesLeft: m.minutesLeft, warn: m.warn, tokens: m.tokens, rateTokensMin: m.rateTokensMin }),
  });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getConnectUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const action = String(body?.action ?? "");
  const db = getSupabaseAdmin();
  const call = await loadCall(db, id, user.id);
  if (!call) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });

  if (action === "accept" || action === "decline") {
    if (call.callee_id !== user.id || call.status !== "ringing") {
      return NextResponse.json({ ok: false, error: "This call is no longer ringing.", status: call.status }, { status: 409 });
    }
    if (action === "decline") {
      await endFamilyCall(db, call, user.id, "declined");
      return NextResponse.json({ ok: true, status: "declined" });
    }
    // Still allowed, and money for at least one minute?
    if (!(await liveLinkFor(db, call.link_id, user.id))) {
      await endFamilyCall(db, call, null, "link_not_live");
      return NextResponse.json({ ok: false, error: "This family connection is not active now." }, { status: 409 });
    }
    if (call.rate_tokens_min) {
      // #361 step 21: token-mode call — rupees first, then the link's tokens.
      const m = await callMinutesLeft(db, call);
      if (!m || m.minutesLeft < 1) {
        await endFamilyCall(db, call, null, "balance");
        return NextResponse.json({ ok: false, error: "The family balance is too low for one minute. Please add tokens first.", needTokens: true, code: "needs_tokens" }, { status: 402 });
      }
    } else if ((await balanceOf(db, call.link_id)) < call.rate_paise_min) {
      await endFamilyCall(db, call, null, "balance");
      return NextResponse.json({ ok: false, error: "The shared balance is too low for one minute. Please add money first.", needMoney: true }, { status: 402 });
    }
    const now = new Date().toISOString();
    const { data } = await db.from("connect_family_calls")
      .update({ status: "active", started_at: now, last_billed_at: now })
      .eq("id", call.id).eq("status", "ringing").select("id");
    if (!data?.length) return NextResponse.json({ ok: false, error: "This call is no longer ringing." }, { status: 409 });
    return NextResponse.json({ ok: true, status: "active" });
  }

  if (action === "end") {
    await endFamilyCall(db, call, user.id, call.status === "ringing" ? "cancelled" : "hung_up");
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
}
