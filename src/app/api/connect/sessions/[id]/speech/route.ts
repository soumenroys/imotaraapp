// POST /api/connect/sessions/[id]/speech — #282 session notes, calls only.
// Body: { text: string, seconds: number } — ONE spoken turn of the caller,
// already turned into text by /api/voice/transcribe (the audio is never kept).
// Accepted only while the call is active and BOTH people said yes to notes.
// The seconds are what speech-to-text cost; the server caps them.

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { isCallMode } from "@/lib/connect/callPricing";
import { acceptedSpeechSeconds, notesAgreed } from "@/lib/connect/notesPricing";

const MAX_SPEECH_TEXT = 4000;

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getConnectUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text) return NextResponse.json({ ok: false, error: "text required" }, { status: 400 });
  if (text.length > MAX_SPEECH_TEXT) return NextResponse.json({ ok: false, error: "text too long" }, { status: 413 });

  const supabase = getSupabaseAdmin();
  const { data: s } = await supabase
    .from("connect_sessions")
    .select("id, user_id, consultant_id, status, mode, started_at, user_lang, consultant_lang, notes_user_ok, notes_companion_ok, notes_speech_seconds")
    .eq("id", id)
    .maybeSingle();
  if (!s) return NextResponse.json({ ok: false, error: "Session not found" }, { status: 404 });

  const { data: c } = await supabase.from("connect_consultants").select("user_id").eq("id", s.consultant_id).maybeSingle();
  const speaker = s.user_id === user.id ? "user" : c?.user_id === user.id ? "companion" : null;
  if (!speaker) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });

  if (s.status !== "active" || !isCallMode(s.mode)) {
    return NextResponse.json({ ok: false, error: "Not in a call" }, { status: 409 });
  }
  if (!notesAgreed(s)) {
    return NextResponse.json({ ok: false, error: "Session notes are off" }, { status: 409 });
  }

  const startedMs = s.started_at ? Date.parse(String(s.started_at)) : NaN;
  const sinceStartSec = Number.isFinite(startedMs) ? (Date.now() - startedMs) / 1000 : 0;
  let seconds = acceptedSpeechSeconds(body?.seconds, sinceStartSec + 5);
  // Both people together can never speak more than twice the call's length.
  const used = Number(s.notes_speech_seconds) || 0;
  seconds = Math.max(0, Math.min(seconds, 2 * sinceStartSec + 10 - used));
  seconds = +seconds.toFixed(1);

  const lang = speaker === "user" ? s.user_lang : s.consultant_lang;
  const { error: insErr } = await supabase
    .from("connect_session_speech")
    .insert({ session_id: id, speaker, lang: lang ?? null, text, seconds });
  if (insErr) {
    console.error("[sessions/speech] save failed:", insErr.message, "session:", id);
    return NextResponse.json({ ok: false, error: "Could not save" }, { status: 500 });
  }

  // Add the seconds (optimistic lock on the old total; one retry on a race).
  for (let attempt = 0; attempt < 2 && seconds > 0; attempt++) {
    const { data: cur } = await supabase.from("connect_sessions").select("notes_speech_seconds").eq("id", id).maybeSingle();
    const before = Number(cur?.notes_speech_seconds) || 0;
    const { data: rows } = await supabase
      .from("connect_sessions")
      .update({ notes_speech_seconds: +(before + seconds).toFixed(1) })
      .eq("id", id)
      .eq("notes_speech_seconds", before)
      .select("id");
    if (rows && rows.length > 0) break;
  }

  return NextResponse.json({ ok: true });
}
