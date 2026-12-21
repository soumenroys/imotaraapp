/**
 * #281 calling service (100ms) — server side. Locks: tokens signed HS256
 * with the right claims and NO personal data; rooms in the INDIA region with
 * recording OFF; ending a room that has no live call is fine; join tokens
 * only while billing is alive.
 */
import { describe, it, expect, vi } from "vitest";
import { createHmac } from "node:crypto";
import { signHs256, appToken, managementToken, createRoom, endRoom, type HmsEnv } from "@/lib/connect/hms";
import { isCallBillingFresh } from "@/lib/connect/billingFresh";

const env: HmsEnv = { accessKey: "ak_test", appSecret: "secret_test", templateId: "tpl_test" };
const SID = "12345678-aaaa-bbbb-cccc-1234567890ab";

function decode(jwt: string) {
  const [h, b, sig] = jwt.split(".");
  const expected = createHmac("sha256", env.appSecret).update(`${h}.${b}`).digest("base64")
    .replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  return {
    header: JSON.parse(Buffer.from(h, "base64url").toString()),
    body: JSON.parse(Buffer.from(b, "base64url").toString()),
    validSig: sig === expected,
  };
}

describe("tokens", () => {
  it("signHs256 makes a verifiable JWT", () => {
    const t = decode(signHs256({ a: 1 }, env.appSecret));
    expect(t.header).toEqual({ alg: "HS256", typ: "JWT" });
    expect(t.validSig).toBe(true);
  });
  it("join token: app type, version 2, role, room, 15 min, neutral id", () => {
    const t = decode(appToken(env, { roomId: "room1", role: "guest", sessionId: SID }, 1000));
    expect(t.validSig).toBe(true);
    expect(t.body).toMatchObject({ access_key: "ak_test", room_id: "room1", role: "guest", type: "app", version: 2, iat: 1000, nbf: 1000, exp: 1000 + 900 });
    expect(t.body.user_id).toBe("client-12345678");
    expect(typeof t.body.jti).toBe("string");
    const host = decode(appToken(env, { roomId: "room1", role: "host", sessionId: SID }));
    expect(host.body.user_id).toBe("counsellor-12345678");
  });
  it("management token: management type, short-lived", () => {
    const t = decode(managementToken(env, 50));
    expect(t.body).toMatchObject({ type: "management", version: 2, exp: 650 });
  });
});

describe("rooms", () => {
  it("created in India, recording off, named by session", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ id: "r_1" }), { status: 200 }));
    const id = await createRoom(env, SID, f as unknown as typeof fetch);
    expect(id).toBe("r_1");
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.100ms.live/v2/rooms");
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ name: `imotara-${SID}`, template_id: "tpl_test", region: "in", recording_info: { enabled: false } });
  });
  it("a failed create returns null (no guessing)", async () => {
    const f = vi.fn(async () => new Response("no", { status: 500 }));
    expect(await createRoom(env, SID, f as unknown as typeof fetch)).toBeNull();
  });
  it("ending a room with no live call (404) is fine; lock is passed", async () => {
    const f = vi.fn(async () => new Response("{}", { status: 404 }));
    expect(await endRoom(env, "r_1", true, f as unknown as typeof fetch)).toBe(true);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.100ms.live/v2/active-rooms/r_1/end-room");
    expect(JSON.parse(String(init.body)).lock).toBe(true);
  });
});

describe("join tokens only while billing is alive", () => {
  const now = Date.parse("2026-12-21T12:00:00Z");
  it("fresh tick ⇒ yes; stale tick ⇒ no", () => {
    expect(isCallBillingFresh({ nowMs: now, lastTickAt: "2026-12-21T11:58:00Z", startedAt: null })).toBe(true);
    expect(isCallBillingFresh({ nowMs: now, lastTickAt: "2026-12-21T11:57:00Z", startedAt: null })).toBe(false);
  });
  it("no tick yet: only in the first 150 s after start", () => {
    expect(isCallBillingFresh({ nowMs: now, lastTickAt: null, startedAt: "2026-12-21T11:59:00Z" })).toBe(true);
    expect(isCallBillingFresh({ nowMs: now, lastTickAt: null, startedAt: "2026-12-21T11:50:00Z" })).toBe(false);
    expect(isCallBillingFresh({ nowMs: now, lastTickAt: null, startedAt: null })).toBe(false);
  });
});
