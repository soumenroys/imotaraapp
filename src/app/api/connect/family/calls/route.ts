// GET  /api/connect/family/calls — my open family calls (ringing / active), as caller or callee
// POST /api/connect/family/calls — { linkId, mode: "chat" | "audio" | "video" } — start one (it rings)
// #309. Either person on a LIVE link can start; the pair's rate is locked now.

export const maxDuration = 30;

import { NextRequest, NextResponse, after } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { callsEnabled } from "@/lib/connect/callsEnabled";
import { isFamilyMode } from "@/lib/connect/family";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import { familyTokenRate, familyTokenBalance, familyMinutesLeftAll } from "@/lib/connect/familyTokens";
import { callCols, UUID_RE, liveLinkFor, balanceOf, expireIfUnanswered, ringFamilyCallee, familyPersonName, type FamilyCall } from "@/lib/connect/familyCalls";

export async function GET(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  const db = getSupabaseAdmin();
  const { data } = await db.from("connect_family_calls").select(callCols())
    .or(`caller_id.eq.${user.id},callee_id.eq.${user.id}`)
    .in("status", ["ringing", "active"]).order("created_at", { ascending: false }).limit(20);
  const calls = await Promise.all(((data ?? []) as unknown as FamilyCall[]).map((c) => expireIfUnanswered(db, c)));
  const open = calls.filter((c) => c.status === "ringing" || c.status === "active");
  // #332 F1: the app rings app-wide (any screen, TV too) — it asks only while
  // the person has family (hasFamily), and shows who is calling.
  const wantFamily = req.nextUrl.searchParams.get("ring") === "1";
  let hasFamily: boolean | undefined;
  if (wantFamily) {
    const { count } = await db.from("connect_family_links").select("id", { count: "exact", head: true })
      .or(`elder_id.eq.${user.id},relative_id.eq.${user.id}`).eq("status", "accepted");
    hasFamily = (count ?? 0) > 0;
  }
  // Who is calling — looked up only for an incoming ringing call (rare), so
  // the 15-second check stays light.
  const names = new Map<string, string>();
  for (const c of open) if (c.callee_id === user.id && c.status === "ringing" && !names.has(c.caller_id)) {
    names.set(c.caller_id, await familyPersonName(db, c.caller_id));
  }
  return NextResponse.json({
    ok: true,
    ...(hasFamily !== undefined && { hasFamily }),
    calls: open.map((c) => ({
      id: c.id, linkId: c.link_id, mode: c.mode, status: c.status,
      incoming: c.callee_id === user.id, createdAt: c.created_at,
      ...(names.has(c.caller_id) && c.callee_id === user.id && { fromName: names.get(c.caller_id) }),
    })),
  });
}

export async function POST(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const linkId = String(body?.linkId ?? "");
  const mode = body?.mode;
  if (!UUID_RE.test(linkId) || !isFamilyMode(mode)) return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  if (mode !== "chat" && !callsEnabled()) {
    return NextResponse.json({ ok: false, error: "Audio and video are not available yet." }, { status: 400 });
  }

  const db = getSupabaseAdmin();
  const link = await liveLinkFor(db, linkId, user.id);
  if (!link) return NextResponse.json({ ok: false, error: "You can talk once you are both connected." }, { status: 409 });

  const rate = link.prices[mode];
  // #361 step 21: in token mode the call also carries its token rate (1 / 2 / 3 a minute); the old
  // rupee balance is still spent first, so either one may cover the first minute.
  let rateTokens: number | null = null;
  if (tokensEnabled()) {
    rateTokens = await familyTokenRate(db, mode);
    const [paise, tokens] = await Promise.all([balanceOf(db, linkId), familyTokenBalance(db, linkId)]);
    if (tokens == null) return NextResponse.json({ ok: false, error: "Could not start. Please try again." }, { status: 503 });
    if (familyMinutesLeftAll(paise, rate, tokens, rateTokens) < 1) {
      return NextResponse.json({ ok: false, error: "The family balance is too low for one minute. Please add tokens first.", needTokens: true, code: "needs_tokens" }, { status: 402 });
    }
  } else if ((await balanceOf(db, linkId)) < rate) {
    return NextResponse.json({ ok: false, error: "The shared balance is too low for one minute. Please add money first.", needMoney: true }, { status: 402 });
  }

  const { data, error } = await db.from("connect_family_calls").insert({
    link_id: linkId, caller_id: user.id, callee_id: link.other, mode, rate_paise_min: rate, status: "ringing",
    ...(rateTokens != null && { rate_tokens_min: rateTokens }),
  }).select("id").single();
  if (error) {
    if (error.code === "23505") {
      // One open call per pair: an old unanswered one may be past its time — tidy and say so.
      const { data: open } = await db.from("connect_family_calls").select(callCols()).eq("link_id", linkId).in("status", ["ringing", "active"]).maybeSingle();
      if (open) await expireIfUnanswered(db, open as unknown as FamilyCall);
      return NextResponse.json({ ok: false, error: "A call with this person is already open. Please try again in a moment." }, { status: 409 });
    }
    console.error("[family/calls] start failed:", error.message);
    return NextResponse.json({ ok: false, error: "Could not start. Please try again." }, { status: 500 });
  }
  // Ring the other person's phone (app closed too) — after the reply, never delays it.
  after(() => ringFamilyCallee(db, { id: data.id, caller_id: user.id, callee_id: link.other, mode }));
  return NextResponse.json({ ok: true, id: data.id });
}
