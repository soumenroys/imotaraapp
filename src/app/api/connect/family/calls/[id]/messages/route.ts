// GET  /api/connect/family/calls/[id]/messages?after=<iso> — the call's chat messages
// POST /api/connect/family/calls/[id]/messages — { body } (only while the call is active)
// #309. Only the two people on the call. Kept like Connect session messages.

export const maxDuration = 30;

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { loadCall } from "@/lib/connect/familyCalls";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getConnectUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  const db = getSupabaseAdmin();
  const call = await loadCall(db, id, user.id);
  if (!call) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  const after = req.nextUrl.searchParams.get("after");
  let q = db.from("connect_family_messages").select("id, sender_id, body, created_at")
    .eq("call_id", call.id).order("created_at", { ascending: true }).limit(300);
  if (after && !Number.isNaN(Date.parse(after))) q = q.gt("created_at", after);
  const { data } = await q;
  return NextResponse.json({
    ok: true,
    messages: (data ?? []).map((m) => ({ id: m.id, mine: m.sender_id === user.id, body: m.body, createdAt: m.created_at })),
  });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getConnectUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const text = String(body?.body ?? "").trim();
  if (!text || text.length > 4000) return NextResponse.json({ ok: false, error: "Message is empty or too long." }, { status: 400 });
  const db = getSupabaseAdmin();
  const call = await loadCall(db, id, user.id);
  if (!call) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });
  if (call.status !== "active") return NextResponse.json({ ok: false, error: "This conversation has ended." }, { status: 409 });
  const { data, error } = await db.from("connect_family_messages")
    .insert({ call_id: call.id, sender_id: user.id, body: text }).select("id, created_at").single();
  if (error) return NextResponse.json({ ok: false, error: "Could not send. Please try again." }, { status: 500 });
  return NextResponse.json({ ok: true, id: data.id, createdAt: data.created_at });
}
