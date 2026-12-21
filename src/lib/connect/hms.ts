// src/lib/connect/hms.ts
// #281: the calling service (100ms) — server side only.
//   • one room per session, created in the INDIA region, recording OFF
//   • a short-lived join token per participant, minted only by our server
//   • the room is ended on every completion path (and when billing stops)
// Keys (Vercel env, owner creates the account from info@imotara.com):
//   HMS_ACCESS_KEY · HMS_APP_SECRET · HMS_TEMPLATE_ID
// ⛔ Nothing here sends a name, email or Imotara user id to the service: peers
// join as "counsellor" / "client" with neutral ids.

import { createHmac, randomUUID } from "node:crypto";

const API = "https://api.100ms.live/v2";

export type HmsRole = "host" | "guest";

export interface HmsEnv {
  accessKey: string;
  appSecret: string;
  templateId: string;
}

export function hmsEnv(): HmsEnv | null {
  const accessKey = process.env.HMS_ACCESS_KEY ?? "";
  const appSecret = process.env.HMS_APP_SECRET ?? "";
  const templateId = process.env.HMS_TEMPLATE_ID ?? "";
  if (!accessKey || !appSecret || !templateId) return null;
  return { accessKey, appSecret, templateId };
}

const b64url = (buf: Buffer | string) =>
  Buffer.from(buf).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

/** HS256 JWT (exported for tests). */
export function signHs256(payload: Record<string, unknown>, secret: string): string {
  const head = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64url(JSON.stringify(payload));
  const sig = b64url(createHmac("sha256", secret).update(`${head}.${body}`).digest());
  return `${head}.${body}.${sig}`;
}

export function managementToken(env: HmsEnv, nowSec = Math.floor(Date.now() / 1000)): string {
  return signHs256(
    { access_key: env.accessKey, type: "management", version: 2, jti: randomUUID(), iat: nowSec, nbf: nowSec, exp: nowSec + 600 },
    env.appSecret,
  );
}

/** Join token: valid 15 minutes — only for JOINING; the server re-checks billing each time. */
export function appToken(
  env: HmsEnv,
  args: { roomId: string; role: HmsRole; sessionId: string },
  nowSec = Math.floor(Date.now() / 1000),
): string {
  const neutralId = `${args.role === "host" ? "counsellor" : "client"}-${args.sessionId.slice(0, 8)}`;
  return signHs256(
    {
      access_key: env.accessKey,
      room_id: args.roomId,
      user_id: neutralId,
      role: args.role,
      type: "app",
      version: 2,
      jti: randomUUID(),
      iat: nowSec,
      nbf: nowSec,
      exp: nowSec + 15 * 60,
    },
    env.appSecret,
  );
}

type FetchLike = typeof fetch;

/** Room for one session: India region, recording off, at most 8 hours. */
export async function createRoom(env: HmsEnv, sessionId: string, f: FetchLike = fetch): Promise<string | null> {
  try {
    const res = await f(`${API}/rooms`, {
      method: "POST",
      headers: { Authorization: `Bearer ${managementToken(env)}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `imotara-${sessionId}`,
        template_id: env.templateId,
        region: "in",
        recording_info: { enabled: false },
        max_duration_seconds: 8 * 60 * 60,
      }),
    });
    if (!res.ok) {
      console.error("[hms] create room failed:", res.status);
      return null;
    }
    const j = (await res.json()) as { id?: unknown };
    return typeof j.id === "string" && j.id ? j.id : null;
  } catch (e) {
    console.error("[hms] create room error:", e instanceof Error ? e.message : e);
    return null;
  }
}

/** End the live call. lock=true when the session is over (nobody can rejoin). */
export async function endRoom(env: HmsEnv, roomId: string, lock: boolean, f: FetchLike = fetch): Promise<boolean> {
  try {
    const res = await f(`${API}/active-rooms/${encodeURIComponent(roomId)}/end-room`, {
      method: "POST",
      headers: { Authorization: `Bearer ${managementToken(env)}`, "Content-Type": "application/json" },
      body: JSON.stringify({ reason: lock ? "session ended" : "reconnecting", lock }),
    });
    // 404 = no live call in the room right now — nothing to end.
    if (!res.ok && res.status !== 404) {
      console.error("[hms] end room failed:", res.status);
      return false;
    }
    return true;
  } catch (e) {
    console.error("[hms] end room error:", e instanceof Error ? e.message : e);
    return false;
  }
}
