// GET    /api/connect/sessions/[id]/summary — #282 session notes for THIS person:
//        their own version of the summary + the transcript (chat messages and
//        call speech). Only the session's user and companion; never anyone else.
// DELETE /api/connect/sessions/[id]/summary — the USER deletes the summary and
//        the call speech text (chat messages stay, as before).

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { buildTranscript } from "@/lib/connect/sessionNotes";

async function load(req: NextRequest, id: string) {
  const user = await getConnectUser(req);
  if (!user) return { err: NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 }) };
  const supabase = getSupabaseAdmin();
  const { data: s } = await supabase
    .from("connect_sessions")
    .select("id, user_id, consultant_id, status, notes_status, notes_charge, notes_user_ok, notes_companion_ok")
    .eq("id", id)
    .maybeSingle();
  if (!s) return { err: NextResponse.json({ ok: false, error: "Session not found" }, { status: 404 }) };
  const { data: c } = await supabase.from("connect_consultants").select("user_id").eq("id", s.consultant_id).maybeSingle();
  const role = s.user_id === user.id ? "user" : c?.user_id === user.id ? "companion" : null;
  if (!role) return { err: NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 }) };
  return { supabase, s, role: role as "user" | "companion" };
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await load(req, id);
  if ("err" in r) return r.err;
  const { supabase, s, role } = r;

  const status = String(s.notes_status ?? "off");
  if (status === "off" || status === "deleted") {
    return NextResponse.json({ ok: true, status, summary: null, transcript: [] });
  }

  const [{ data: sum }, transcript] = await Promise.all([
    supabase
      .from("connect_session_summaries")
      .select("summary_user, summary_companion, safety_flag, created_at")
      .eq("session_id", id)
      .maybeSingle(),
    buildTranscript(supabase, { id: s.id, user_id: s.user_id }),
  ]);

  return NextResponse.json({
    ok: true,
    status,
    summary: sum ? (role === "user" ? sum.summary_user : sum.summary_companion) : null,
    // The companion sees the care flag; the person sees help options on the page instead.
    safety: sum ? sum.safety_flag === true : false,
    created_at: sum?.created_at ?? null,
    charge: role === "user" ? s.notes_charge ?? null : undefined,
    transcript: transcript.map((l) => ({ at: l.at, who: l.speaker === role ? "me" : "other", kind: l.kind, text: l.text, translated: l.translated ?? null })),
  });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await load(req, id);
  if ("err" in r) return r.err;
  const { supabase, s, role } = r;
  if (role !== "user") return NextResponse.json({ ok: false, error: "Only the person can delete the notes" }, { status: 403 });
  if (s.status === "active" || s.status === "pending") {
    return NextResponse.json({ ok: false, error: "Wait until the session has ended" }, { status: 409 });
  }
  const [a, b] = await Promise.all([
    supabase.from("connect_session_summaries").delete().eq("session_id", id),
    supabase.from("connect_session_speech").delete().eq("session_id", id),
  ]);
  if (a.error || b.error) {
    console.error("[sessions/summary] delete failed:", a.error?.message ?? b.error?.message, "session:", id);
    return NextResponse.json({ ok: false, error: "Could not delete" }, { status: 500 });
  }
  await supabase.from("connect_sessions").update({ notes_status: "deleted" }).eq("id", id);
  return NextResponse.json({ ok: true, status: "deleted" });
}
