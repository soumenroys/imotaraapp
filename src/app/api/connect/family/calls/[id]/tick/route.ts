// POST /api/connect/family/calls/[id]/tick — "still here", about once a minute, from either screen.
// #309: bills the seconds since the last bill by the SERVER clock (familyCalls.billFamilyCall);
// ends the call when the shared balance runs out or nobody was there for a while.

export const maxDuration = 30;

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { loadCall, billFamilyCall, endFamilyCall, balanceOf, liveLinkFor, callMinutesLeft } from "@/lib/connect/familyCalls";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getConnectUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  const db = getSupabaseAdmin();
  const call = await loadCall(db, id, user.id);
  if (!call) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  if (call.status !== "active") return NextResponse.json({ ok: true, status: call.status });

  // The link was removed, or an admin suspended one of them, during the call ⇒ bill
  // what was used and end it (review 24 Dec: it kept going and charging before).
  if (!(await liveLinkFor(db, call.link_id, user.id))) {
    await endFamilyCall(db, call, null, "link_not_live");
    return NextResponse.json({ ok: true, status: "ended", reason: "link_not_live" });
  }

  const r = await billFamilyCall(db, call);
  if (r.balanceOut || r.stale) {
    // Already billed (or nothing left to bill) — just end it.
    await endFamilyCall(db, call, null, r.balanceOut ? "balance" : "left", { skipBill: true });
    return NextResponse.json({ ok: true, status: "ended", reason: r.balanceOut ? "balance" : "left" });
  }
  const balancePaise = r.balance ?? (await balanceOf(db, call.link_id));
  // #361 step 21: token-mode calls say "≈ N minutes" and warn 2 minutes before the end.
  const m = await callMinutesLeft(db, call, { balancePaise, tokens: r.tokensLeft ?? null });
  return NextResponse.json({
    ok: true, status: "active", balancePaise,
    ...(m && { minutesLeft: m.minutesLeft, warn: m.warn, tokens: m.tokens }),
  });
}
