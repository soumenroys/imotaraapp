// /api/admin/paid-services — #359 part 2: what Imotara pays for, and payment problems.
// GET → { services, events } · POST { table, row } upsert · DELETE ?table=&id=
//
// ⛔ OWNER ONLY. Amounts, vendors and card endings are the owner's business;
// other admins see the service tiles but not this.

import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/app/api/admin/_auth";
import { getSupabaseAdmin } from "@/lib/supabaseServer";

const TABLES = {
  services: { name: "paid_services", fields: ["name", "used_for", "how_paid", "amount", "last_paid_on", "next_due_on", "due_note", "status", "status_note", "service_id", "sort"] },
  events: { name: "payment_events", fields: ["name", "what", "happened_on", "status", "resolution"] },
} as const;
type TableKey = keyof typeof TABLES;

async function ownerOnly(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return { ok: false as const, response: auth.response };
  if (auth.admin.role !== "owner") {
    return { ok: false as const, response: NextResponse.json({ error: "Owner only." }, { status: 403 }) };
  }
  return { ok: true as const };
}

export async function GET(req: NextRequest) {
  const gate = await ownerOnly(req);
  if (!gate.ok) return gate.response;
  const db = getSupabaseAdmin();
  const [s, e] = await Promise.all([
    db.from("paid_services").select("*").order("sort").order("name"),
    db.from("payment_events").select("*").order("happened_on", { ascending: false }).limit(50),
  ]);
  if (s.error || e.error) {
    return NextResponse.json({ error: `Could not read the payment tables (${(s.error ?? e.error)?.message}). Run docs/sql/service_health.sql.` }, { status: 500 });
  }
  return NextResponse.json({ services: s.data ?? [], events: e.data ?? [] });
}

export async function POST(req: NextRequest) {
  const gate = await ownerOnly(req);
  if (!gate.ok) return gate.response;
  const body = await req.json().catch(() => null) as { table?: string; row?: Record<string, unknown> } | null;
  const key = body?.table as TableKey;
  if (!body?.row || !(key in TABLES)) return NextResponse.json({ error: "table and row are required" }, { status: 400 });
  const t = TABLES[key];
  const row: Record<string, unknown> = {};
  for (const f of t.fields) if (f in body.row) row[f] = body.row[f] === "" ? null : body.row[f];
  if (!row.name) return NextResponse.json({ error: "name is required" }, { status: 400 });
  const id = Number(body.row.id);
  const db = getSupabaseAdmin();
  const q = Number.isFinite(id) && id > 0
    ? db.from(t.name).update(key === "services" ? { ...row, updated_at: new Date().toISOString() } : row).eq("id", id).select().single()
    : db.from(t.name).insert(row).select().single();
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ row: data });
}

export async function DELETE(req: NextRequest) {
  const gate = await ownerOnly(req);
  if (!gate.ok) return gate.response;
  const key = req.nextUrl.searchParams.get("table") as TableKey;
  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!(key in TABLES) || !(id > 0)) return NextResponse.json({ error: "table and id are required" }, { status: 400 });
  const { error } = await getSupabaseAdmin().from(TABLES[key].name).delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
