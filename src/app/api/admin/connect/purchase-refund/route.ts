// GET  /api/admin/connect/purchase-refund?userEmail=… | ?linkId=… | ?pending=1 (removed links still holding money)
//      → the person's companion-minute purchases (with what is still unused),
//        or a family link's balance and the payments it can go back to.
// POST /api/admin/connect/purchase-refund
//      { kind: "recharge", rechargeId }                    — full refund, all minutes unused
//      { kind: "family",   linkId, amountPaise? (null = all) }
// #332 P11: the refund tool the refund policy needs ("balance refundable on
// request"). Money moves ⇒ OWNER session only (not reviewers, not the emergency key).

export const maxDuration = 60;

import { NextRequest, NextResponse } from "next/server";
import { requireOwner } from "@/app/api/admin/_auth";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { refundRecharge, refundFamilyBalance, refundablePayments } from "@/lib/connect/refunds";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: NextRequest) {
  const a = await requireOwner(req);
  if (!a.ok) return a.response;
  const db = getSupabaseAdmin();
  // #332 F8 (owner 26 Dec: admin decides each time): removed family links that still hold money.
  if (req.nextUrl.searchParams.get("pending") === "1") {
    const { data: wallets } = await db.from("connect_family_wallet").select("link_id, balance_paise").gt("balance_paise", 0).limit(500);
    const ids = (wallets ?? []).map((w) => w.link_id as string);
    const { data: links } = ids.length
      ? await db.from("connect_family_links").select("id, removed_at").in("id", ids).eq("status", "removed")
      : { data: [] as { id: string; removed_at: string | null }[] };
    const bal = new Map((wallets ?? []).map((w) => [w.link_id as string, Number(w.balance_paise) || 0]));
    const pending = (links ?? [])
      .map((l) => ({ linkId: l.id as string, removedAt: (l.removed_at as string | null) ?? null, balancePaise: bal.get(l.id as string) ?? 0 }))
      .sort((a, b) => String(a.removedAt).localeCompare(String(b.removedAt)));
    return NextResponse.json({ ok: true, pending });
  }
  const linkId = req.nextUrl.searchParams.get("linkId") ?? "";
  const email = (req.nextUrl.searchParams.get("userEmail") ?? "").trim().toLowerCase();

  if (linkId) {
    if (!UUID.test(linkId)) return NextResponse.json({ ok: false, error: "Bad link id" }, { status: 400 });
    const { data: w } = await db.from("connect_family_wallet").select("balance_paise").eq("link_id", linkId).maybeSingle();
    return NextResponse.json({ ok: true, balancePaise: Number(w?.balance_paise ?? 0), payments: await refundablePayments(db, linkId) });
  }
  if (!email || !email.includes("@")) return NextResponse.json({ ok: false, error: "userEmail or linkId required" }, { status: 400 });

  // Find the account by email (paged — the admin list stops at 1,000 per page).
  let userId: string | null = null;
  for (let page = 1; page <= 50 && !userId; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data?.users?.length) break;
    userId = data.users.find((u) => (u.email ?? "").toLowerCase() === email)?.id ?? null;
    if (data.users.length < 1000) break;
  }
  if (!userId) return NextResponse.json({ ok: false, error: "No account with that email" }, { status: 404 });

  const { data: rows } = await db.from("connect_recharges")
    .select("id, consultant_id, status, amount, amount_inr, currency_code, minutes_credited, created_at, completed_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  const unused: Record<string, number> = {};
  for (const cid of new Set((rows ?? []).map((r) => r.consultant_id as string))) {
    const { data: b } = await db.rpc("get_session_balance", { p_user_id: userId, p_consultant_id: cid });
    unused[cid] = Number(b ?? 0);
  }
  return NextResponse.json({ ok: true, userId, purchases: rows ?? [], unusedByCompanion: unused });
}

export async function POST(req: NextRequest) {
  const a = await requireOwner(req);
  if (!a.ok) return a.response;
  const body = await req.json().catch(() => null) as { kind?: unknown; rechargeId?: unknown; linkId?: unknown; amountPaise?: unknown } | null;
  const db = getSupabaseAdmin();

  if (body?.kind === "recharge") {
    if (typeof body.rechargeId !== "string" || !UUID.test(body.rechargeId)) {
      return NextResponse.json({ ok: false, error: "rechargeId required" }, { status: 400 });
    }
    const r = await refundRecharge(db, body.rechargeId);
    console.log("[admin/purchase-refund] recharge", body.rechargeId, "by", a.admin.id, r.ok ? "refunded" : `refused: ${r.error}`);
    return NextResponse.json(r, { status: r.ok ? 200 : 409 });
  }
  if (body?.kind === "family") {
    if (typeof body.linkId !== "string" || !UUID.test(body.linkId)) {
      return NextResponse.json({ ok: false, error: "linkId required" }, { status: 400 });
    }
    const amt = body.amountPaise == null ? null : Number(body.amountPaise);
    if (amt != null && (!Number.isInteger(amt) || amt < 100)) {
      return NextResponse.json({ ok: false, error: "amountPaise must be a whole number ≥ 100, or empty for all" }, { status: 400 });
    }
    const r = await refundFamilyBalance(db, body.linkId, amt, "admin");
    console.log("[admin/purchase-refund] family", body.linkId, "by", a.admin.id, r.ok ? `refunded ${r.refundedPaise}` : `refused: ${r.error}`);
    return NextResponse.json(r, { status: r.ok ? 200 : 409 });
  }
  return NextResponse.json({ ok: false, error: "kind must be recharge or family" }, { status: 400 });
}
