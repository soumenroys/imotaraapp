// src/lib/connect/callRoom.ts
// #281: the session ↔ calling-room link (connect_sessions.call_room_id plus
// one anonymous calling identity per side: call_identity_companion /
// call_identity_client). Reads tolerate missing v46 columns (→ "no room"), so
// chat paths that call endCallRoomForSession() never fail because of them.

import type { getSupabaseAdmin } from "@/lib/supabaseServer";
import {
  acsEnv,
  addToRoom,
  createIdentity,
  createRoom,
  deleteRoom,
  removeFromRoom,
  revokeTokens,
  type AcsEnv,
} from "@/lib/connect/acs";

type SupabaseAdmin = ReturnType<typeof getSupabaseAdmin>;

export type CallSide = "companion" | "client";

export interface CallLink {
  roomId: string | null;
  companion: string | null;
  client: string | null;
}

const COLUMN: Record<CallSide, "call_identity_companion" | "call_identity_client"> = {
  companion: "call_identity_companion",
  client: "call_identity_client",
};

const str = (v: unknown) => (typeof v === "string" && v ? v : null);

export async function readCallLink(supabase: SupabaseAdmin, sessionId: string): Promise<CallLink> {
  const { data, error } = await supabase
    .from("connect_sessions")
    .select("call_room_id, call_identity_companion, call_identity_client")
    .eq("id", sessionId)
    .maybeSingle();
  if (error || !data) return { roomId: null, companion: null, client: null };
  const d = data as Record<string, unknown>;
  return { roomId: str(d.call_room_id), companion: str(d.call_identity_companion), client: str(d.call_identity_client) };
}

/** The session's room, created on first need. Two racing callers end up with the same room. */
export async function getOrCreateRoom(supabase: SupabaseAdmin, env: AcsEnv, sessionId: string): Promise<string | null> {
  const existing = (await readCallLink(supabase, sessionId)).roomId;
  if (existing) return existing;
  const roomId = await createRoom(env);
  if (!roomId) return null;
  // Only the first writer wins; a loser closes its own spare room.
  await supabase.from("connect_sessions").update({ call_room_id: roomId }).eq("id", sessionId).is("call_room_id", null);
  const winner = (await readCallLink(supabase, sessionId)).roomId;
  if (winner && winner !== roomId) {
    await deleteRoom(env, roomId);
    return winner;
  }
  return winner ?? roomId;
}

/** This side's calling identity, created on first need and reused on every rejoin. */
export async function getOrCreateIdentity(
  supabase: SupabaseAdmin,
  env: AcsEnv,
  sessionId: string,
  side: CallSide,
): Promise<string | null> {
  const existing = (await readCallLink(supabase, sessionId))[side];
  if (existing) return existing;
  const userId = await createIdentity(env);
  if (!userId) return null;
  const col = COLUMN[side];
  await supabase.from("connect_sessions").update({ [col]: userId }).eq("id", sessionId).is(col, null);
  return (await readCallLink(supabase, sessionId))[side] ?? userId;
}

/** Room + identity + room membership for one side. null ⇒ the call cannot start. */
export async function prepareCallFor(
  supabase: SupabaseAdmin,
  env: AcsEnv,
  sessionId: string,
  side: CallSide,
): Promise<{ roomId: string; userId: string } | null> {
  const roomId = await getOrCreateRoom(supabase, env, sessionId);
  if (!roomId) return null;
  const userId = await getOrCreateIdentity(supabase, env, sessionId, side);
  if (!userId) return null;
  // Re-added on every token request: after a billing pause the cron took both
  // people out of the room, and this is how they get back in.
  if (!(await addToRoom(env, roomId, userId))) return null;
  return { roomId, userId };
}

/**
 * Stop the call for a session, if it has one. Never throws.
 *  lock=true  — the session is over: take both out, close the room, and make
 *               every token given out for it useless.
 *  lock=false — billing has paused: take both out of the room; the next token
 *               request (allowed again only once billing ticks) puts them back.
 */
export async function endCallRoomForSession(supabase: SupabaseAdmin, sessionId: string, lock: boolean): Promise<void> {
  try {
    const env = acsEnv();
    if (!env) return;
    const link = await readCallLink(supabase, sessionId);
    if (!link.roomId) return;
    const people = [link.companion, link.client].filter((x): x is string => !!x);
    await removeFromRoom(env, link.roomId, people);
    if (lock) {
      await deleteRoom(env, link.roomId);
      for (const p of people) await revokeTokens(env, p);
    }
  } catch (e) {
    console.error("[callRoom] end failed:", e instanceof Error ? e.message : e, "session:", sessionId);
  }
}
