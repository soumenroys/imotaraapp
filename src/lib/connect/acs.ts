// src/lib/connect/acs.ts
// #281: the calling service — server side only (owner 21 Dec 2026: the
// first provider needed a credit card; we use the cloud calling service in
// our existing cloud subscription instead).
//   • one ROOM per session: only the two people we add can join it
//   • one anonymous calling identity per side (companion / client), reused
//     when they rejoin; the browser gets a 60-minute token for it, minted
//     only by our server, and only while the session's billing is alive
//   • nothing is recorded (no recording is ever started)
//   • the room is closed on every completion path
// Key (Vercel env): ACS_CONNECTION_STRING — from the "Communication Services"
// resource, data location India.
// ⛔ Nothing here sends a name, email or Imotara user id to the service:
// identities are anonymous ids the service itself creates.

import { CommunicationIdentityClient } from "@azure/communication-identity";
import { RoomsClient } from "@azure/communication-rooms";

export interface AcsEnv {
  connectionString: string;
}

export function acsEnv(): AcsEnv | null {
  const connectionString = (process.env.ACS_CONNECTION_STRING ?? "").trim();
  if (!connectionString) return null;
  return { connectionString };
}

/** A room lives at most this long (a session is billed per minute; 8 h is far past any real one). */
export const ROOM_LIFETIME_MS = 8 * 60 * 60 * 1000;

const rooms = (env: AcsEnv) => new RoomsClient(env.connectionString);
const identities = (env: AcsEnv) => new CommunicationIdentityClient(env.connectionString);

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const status = (e: unknown) =>
  typeof e === "object" && e && "statusCode" in e ? Number((e as { statusCode: unknown }).statusCode) : 0;

/** A new room for one session. */
export async function createRoom(env: AcsEnv, nowMs = Date.now()): Promise<string | null> {
  try {
    const room = await rooms(env).createRoom({
      validUntil: new Date(nowMs + ROOM_LIFETIME_MS),
      pstnDialOutEnabled: false,
    });
    return typeof room?.id === "string" && room.id ? room.id : null;
  } catch (e) {
    console.error("[acs] create room failed:", msg(e));
    return null;
  }
}

/** Close a room for good. A room that is already gone counts as closed. */
export async function deleteRoom(env: AcsEnv, roomId: string): Promise<boolean> {
  try {
    await rooms(env).deleteRoom(roomId);
    return true;
  } catch (e) {
    if (status(e) === 404) return true;
    console.error("[acs] delete room failed:", msg(e));
    return false;
  }
}

/** A new anonymous calling identity (no name, no email). */
export async function createIdentity(env: AcsEnv): Promise<string | null> {
  try {
    const u = await identities(env).createUser();
    return typeof u?.communicationUserId === "string" && u.communicationUserId ? u.communicationUserId : null;
  } catch (e) {
    console.error("[acs] create identity failed:", msg(e));
    return null;
  }
}

/** Let this identity into the room (both sides may speak and show video). */
/**
 * 🔴 22 Dec 2026 E2E: when both people press Join at the same moment, the
 * service refuses one of the two room updates ("The room has been modified
 * since the last request", 409/412). That person's call failed — on a rejoin
 * after a billing pause the user was never let back in while billing ran.
 * A refused-because-concurrent update is simply tried again.
 */
export const ADD_TO_ROOM_TRIES = 5;
export function isConcurrentRoomEdit(e: unknown): boolean {
  const s = status(e);
  return s === 409 || s === 412 || /modified since the last request/i.test(msg(e));
}
export async function addToRoom(env: AcsEnv, roomId: string, userId: string): Promise<boolean> {
  for (let attempt = 1; attempt <= ADD_TO_ROOM_TRIES; attempt++) {
    try {
      await rooms(env).addOrUpdateParticipants(roomId, [{ id: { communicationUserId: userId }, role: "Presenter" }]);
      return true;
    } catch (e) {
      if (attempt < ADD_TO_ROOM_TRIES && isConcurrentRoomEdit(e)) {
        await new Promise((r) => setTimeout(r, 150 + Math.random() * 350 * attempt));
        continue;
      }
      console.error("[acs] add participant failed:", msg(e), `(attempt ${attempt})`);
      return false;
    }
  }
  return false;
}

/** Take identities out of the room — they can no longer join it. */
export async function removeFromRoom(env: AcsEnv, roomId: string, userIds: string[]): Promise<boolean> {
  if (userIds.length === 0) return true;
  try {
    await rooms(env).removeParticipants(roomId, userIds.map((communicationUserId) => ({ communicationUserId })));
    return true;
  } catch (e) {
    if (status(e) === 404) return true;
    console.error("[acs] remove participants failed:", msg(e));
    return false;
  }
}

/** A voice/video token for this identity, valid 60 minutes (the service's minimum). */
export async function tokenFor(env: AcsEnv, userId: string): Promise<{ token: string; expiresOn: string } | null> {
  try {
    const t = await identities(env).getToken({ communicationUserId: userId }, ["voip"], { tokenExpiresInMinutes: 60 });
    return t?.token ? { token: t.token, expiresOn: new Date(t.expiresOn).toISOString() } : null;
  } catch (e) {
    console.error("[acs] token failed:", msg(e));
    return null;
  }
}

/** Make every token already given to this identity useless. */
export async function revokeTokens(env: AcsEnv, userId: string): Promise<void> {
  try {
    await identities(env).revokeTokens({ communicationUserId: userId });
  } catch (e) {
    if (status(e) !== 404) console.error("[acs] revoke failed:", msg(e));
  }
}
