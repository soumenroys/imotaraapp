// GET   /api/admin/connect/family?status=pending|approved|rejected|suspended — family members (elders) waiting / decided
// PATCH /api/admin/connect/family — { userId, action: "approve" | "reject" | "suspend" | "reinstate", note }
//                                  — { action: "link_prices", linkId, prices: {chat,audio,video} in ₹/min | null (= default) }
// #309 (owner Q5 24 Dec 2026): an elder = an Imotara account + Accept + ONE admin approval.
// Relatives are approved through the normal companion approval (full checks, owner Q4).

import { NextRequest, NextResponse, after } from "next/server";
import { syncFamilySeats } from "@/lib/connect/familySeats";
import { connectAdminAuthorized, requireSuperAdmin } from "@/app/api/admin/_auth";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { currentConsultant } from "@/lib/connect/currentConsultant";
import {
  RELATION_LABEL, type FamilyRelation, getFamilyPrices, effectiveFamilyPrices, pricesFromRupees, pricesToSetting,
} from "@/lib/connect/family";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES = ["pending", "approved", "rejected", "suspended"] as const;
const NEXT: Record<string, { from: string[]; to: string }> = {
  approve:   { from: ["pending"],              to: "approved" },
  reject:    { from: ["pending"],              to: "rejected" },
  suspend:   { from: ["approved"],             to: "suspended" },
  reinstate: { from: ["suspended", "rejected"], to: "approved" },
};

export async function GET(req: NextRequest) {
  if (!(await connectAdminAuthorized(req))) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  const want = req.nextUrl.searchParams.get("status") ?? "pending";
  const status = (STATUSES as readonly string[]).includes(want) ? want : "pending";
  const db = getSupabaseAdmin();
  const defaults = await getFamilyPrices(db);

  const { data: elders, error } = await db.from("connect_family_elders")
    .select("user_id, status, created_at, decided_at, admin_note")
    .eq("status", status)
    .order("created_at", { ascending: true })
    .limit(200);
  if (error) {
    console.error("[admin/connect/family] query failed:", error.message);
    return NextResponse.json({ ok: false, error: "Internal error" }, { status: 500 });
  }

  const rows = await Promise.all((elders ?? []).map(async (e) => {
    const uid = e.user_id as string;
    const [{ data: au }, { data: links }] = await Promise.all([
      db.auth.admin.getUserById(uid),
      db.from("connect_family_links")
        .select("id, relative_id, relation, status, guardian_consent, created_at, family_prices")
        .eq("elder_id", uid).in("status", ["pending", "accepted"]).limit(50),
    ]);
    const meta = (au?.user?.user_metadata ?? {}) as Record<string, unknown>;
    const relatives = await Promise.all((links ?? []).map(async (l) => {
      const { data: c } = await currentConsultant<{ id: string; display_name: string; status: string }>(
        db, l.relative_id as string, "id, display_name, status");
      return {
        linkId: l.id,
        relation: RELATION_LABEL[l.relation as FamilyRelation] ?? "Relative",
        linkStatus: l.status,
        guardianConsent: l.guardian_consent === true,
        companionId: c?.id ?? null,
        name: c?.display_name ?? "(no Connect profile)",
        companionStatus: c?.status ?? null,
        prices: effectiveFamilyPrices(defaults, l.family_prices),
      };
    }));
    return {
      userId: uid,
      status: e.status,
      email: au?.user?.email ?? null,
      name: String(meta.full_name ?? meta.name ?? "").trim() || null,
      under18: meta.connect_age_restricted === true,
      accountCreated: au?.user?.created_at ?? null,
      requestedAt: e.created_at,
      decidedAt: e.decided_at,
      adminNote: e.admin_note,
      relatives,
    };
  }));

  return NextResponse.json({ ok: true, elders: rows, defaults });
}

export async function PATCH(req: NextRequest) {
  // Decisions are owner/admin only — a connect_reviewer can look but not decide (same as companions).
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (auth.admin.role === "connect_reviewer") {
    return NextResponse.json({ ok: false, error: "Insufficient privileges" }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;

  // Owner 24 Dec: a rate for ONE family pair (at approval or later). null ⇒ back to the default.
  if (body?.action === "link_prices") {
    const linkId = String(body.linkId ?? "");
    if (!UUID_RE.test(linkId)) return NextResponse.json({ ok: false, error: "Link not found" }, { status: 400 });
    let value: Record<string, number> | null = null;
    if (body.prices !== null) {
      const { prices, error } = pricesFromRupees(body.prices);
      if (!prices) return NextResponse.json({ ok: false, error }, { status: 400 });
      value = pricesToSetting(prices);
    }
    const db = getSupabaseAdmin();
    const { data, error } = await db.from("connect_family_links")
      .update({ family_prices: value }).eq("id", linkId).in("status", ["pending", "accepted"]).select("id");
    if (error) {
      console.error("[admin/connect/family] link price failed:", error.message);
      return NextResponse.json({ ok: false, error: "Internal error" }, { status: 500 });
    }
    if (!data?.length) return NextResponse.json({ ok: false, error: "Link not found" }, { status: 404 });
    return NextResponse.json({ ok: true, prices: effectiveFamilyPrices(await getFamilyPrices(db), value) });
  }

  const userId = String(body?.userId ?? "");
  const step = NEXT[String(body?.action ?? "")];
  const note = String(body?.note ?? "").trim().slice(0, 500);
  if (!UUID_RE.test(userId) || !step) {
    return NextResponse.json({ ok: false, error: "userId and a valid action are required" }, { status: 400 });
  }
  if ((body?.action === "reject" || body?.action === "suspend") && note.replace(/[^\p{L}]/gu, "").length < 2) {
    return NextResponse.json({ ok: false, error: "Please write a reason." }, { status: 400 });
  }

  const db = getSupabaseAdmin();
  const { data: row } = await db.from("connect_family_elders").select("status").eq("user_id", userId).maybeSingle();
  if (!row) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  if (row.status === step.to) return NextResponse.json({ ok: true, status: step.to });
  if (!step.from.includes(row.status as string)) {
    return NextResponse.json({ ok: false, error: `Cannot do that while the status is ${row.status}` }, { status: 409 });
  }

  const { error } = await db.from("connect_family_elders")
    .update({
      status: step.to,
      decided_at: new Date().toISOString(),
      admin_note: [note, `— ${auth.admin.name || auth.admin.role}`].filter(Boolean).join(" "),
    })
    .eq("user_id", userId).eq("status", row.status as string);
  if (error) {
    console.error("[admin/connect/family] update failed:", error.message);
    return NextResponse.json({ ok: false, error: "Internal error" }, { status: 500 });
  }
  // #309 ⑦: the elder's approval makes links live (or not) ⇒ relatives' care-home seats.
  after(() => syncFamilySeats(db, userId));
  return NextResponse.json({ ok: true, status: step.to });
}
