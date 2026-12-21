// src/lib/connect/callRoom.ts
// #281: the session ↔ calling-room link (connect_sessions.hms_room_id).
// Reads tolerate a missing v46 column (→ "no room"), so chat paths that call
// endCallRoomForSession() never fail because of it.

import type { getSupabaseAdmin } from "@/lib/supabaseServer";
import { createRoom, endRoom, hmsEnv, type HmsEnv } from "@/lib/connect/hms";

type SupabaseAdmin = ReturnType<typeof getSupabaseAdmin>;

async function readRoomId(supabase: SupabaseAdmin, sessionId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from("connect_sessions")
    .select("hms_room_id")
    .eq("id", sessionId)
    .maybeSingle();
  if (error || !data) return null;
  const id = (data as { hms_room_id?: unknown }).hms_room_id;
  return typeof id === "string" && id ? id : null;
}

/** The session's room, created on first need. Two racing callers end up with the same room. */
export async function getOrCreateRoom(supabase: SupabaseAdmin, env: HmsEnv, sessionId: string): Promise<string | null> {
  const existing = await readRoomId(supabase, sessionId);
  if (existing) return existing;
  // The room name is derived from the session id, and the service returns the
  // SAME room for the same name — so a race creates one room, not two.
  const roomId = await createRoom(env, sessionId);
  if (!roomId) return null;
  await supabase
    .from("connect_sessions")
    .update({ hms_room_id: roomId })
    .eq("id", sessionId)
    .is("hms_room_id", null);
  return (await readRoomId(supabase, sessionId)) ?? roomId;
}

/** End the live call for a session, if it has one. Never throws. */
export async function endCallRoomForSession(supabase: SupabaseAdmin, sessionId: string, lock: boolean): Promise<void> {
  try {
    const env = hmsEnv();
    if (!env) return;
    const roomId = await readRoomId(supabase, sessionId);
    if (!roomId) return;
    await endRoom(env, roomId, lock);
  } catch (e) {
    console.error("[callRoom] end failed:", e instanceof Error ? e.message : e, "session:", sessionId);
  }
}
