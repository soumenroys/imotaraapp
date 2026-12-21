/**
 * #281 calling service — server side (src/lib/connect/acs.ts + callRoom.ts).
 * Locks: rooms are time-boxed with phone dial-out OFF; identities are
 * anonymous (nothing about the person is sent); tokens are voice/video only,
 * 60 minutes; a room or identity that is already gone counts as done; a
 * racing second room is closed; ending a session takes both people out,
 * closes the room and revokes tokens, while a billing pause only takes them
 * out; join tokens only while billing is alive.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

const roomsApi = {
  createRoom: vi.fn(),
  deleteRoom: vi.fn(),
  addOrUpdateParticipants: vi.fn(),
  removeParticipants: vi.fn(),
};
const identityApi = {
  createUser: vi.fn(),
  getToken: vi.fn(),
  revokeTokens: vi.fn(),
};
vi.mock("@azure/communication-rooms", () => ({
  RoomsClient: vi.fn(function () { return roomsApi; }),
}));
vi.mock("@azure/communication-identity", () => ({
  CommunicationIdentityClient: vi.fn(function () { return identityApi; }),
}));

import {
  acsEnv, createRoom, deleteRoom, createIdentity, addToRoom, removeFromRoom, tokenFor, ROOM_LIFETIME_MS,
} from "@/lib/connect/acs";
import { getOrCreateRoom, endCallRoomForSession, prepareCallFor } from "@/lib/connect/callRoom";
import { isCallBillingFresh } from "@/lib/connect/billingFresh";

const env = { connectionString: "test-connection-string" };
const SID = "12345678-aaaa-bbbb-cccc-1234567890ab";
const notFound = Object.assign(new Error("gone"), { statusCode: 404 });

/** A tiny stand-in for the one connect_sessions row these helpers touch. */
function fakeDb(row: Record<string, unknown>) {
  const updates: Array<Record<string, unknown>> = [];
  const supabase = {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { ...row }, error: null }) }) }),
      update: (patch: Record<string, unknown>) => ({
        eq: () => ({
          is: async (col: string) => {
            updates.push(patch);
            if (row[col] == null) Object.assign(row, patch);
            return { error: null };
          },
        }),
      }),
    }),
  };
  return { supabase: supabase as never, row, updates };
}

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.ACS_CONNECTION_STRING;
});

describe("service calls", () => {
  it("no key ⇒ no calls", () => {
    expect(acsEnv()).toBeNull();
    process.env.ACS_CONNECTION_STRING = "  ";
    expect(acsEnv()).toBeNull();
  });
  it("room: time-boxed to 8 h, phone dial-out off", async () => {
    roomsApi.createRoom.mockResolvedValue({ id: "room_1" });
    const now = Date.parse("2026-12-22T10:00:00Z");
    expect(await createRoom(env, now)).toBe("room_1");
    const opts = roomsApi.createRoom.mock.calls[0][0];
    expect(opts.pstnDialOutEnabled).toBe(false);
    expect(opts.validUntil.getTime()).toBe(now + ROOM_LIFETIME_MS);
    expect(opts.participants).toBeUndefined();
  });
  it("a failed create returns null (no guessing)", async () => {
    roomsApi.createRoom.mockRejectedValue(new Error("500"));
    expect(await createRoom(env)).toBeNull();
  });
  it("identity is created with NOTHING about the person", async () => {
    identityApi.createUser.mockResolvedValue({ communicationUserId: "8:acs:abc" });
    expect(await createIdentity(env)).toBe("8:acs:abc");
    expect(identityApi.createUser.mock.calls[0]).toEqual([]);
  });
  it("token: voice/video scope only, 60 minutes", async () => {
    identityApi.getToken.mockResolvedValue({ token: "t", expiresOn: new Date("2026-12-22T11:00:00Z") });
    expect(await tokenFor(env, "8:acs:abc")).toEqual({ token: "t", expiresOn: "2026-12-22T11:00:00.000Z" });
    expect(identityApi.getToken).toHaveBeenCalledWith({ communicationUserId: "8:acs:abc" }, ["voip"], { tokenExpiresInMinutes: 60 });
  });
  it("both sides join as Presenter (speak + video)", async () => {
    roomsApi.addOrUpdateParticipants.mockResolvedValue(undefined);
    expect(await addToRoom(env, "room_1", "8:acs:abc")).toBe(true);
    expect(roomsApi.addOrUpdateParticipants).toHaveBeenCalledWith("room_1", [{ id: { communicationUserId: "8:acs:abc" }, role: "Presenter" }]);
  });
  it("already-gone room (404) counts as closed / removed", async () => {
    roomsApi.deleteRoom.mockRejectedValue(notFound);
    roomsApi.removeParticipants.mockRejectedValue(notFound);
    expect(await deleteRoom(env, "room_1")).toBe(true);
    expect(await removeFromRoom(env, "room_1", ["8:acs:abc"])).toBe(true);
    roomsApi.deleteRoom.mockRejectedValue(new Error("500"));
    expect(await deleteRoom(env, "room_1")).toBe(false);
  });
});

describe("session ↔ room", () => {
  it("a racing second room is closed; both callers get the first", async () => {
    const db = fakeDb({ call_room_id: null });
    roomsApi.createRoom.mockImplementation(async () => {
      // another request stored its room while ours was being made
      db.row.call_room_id = "room_first";
      return { id: "room_spare" };
    });
    expect(await getOrCreateRoom(db.supabase, env, SID)).toBe("room_first");
    expect(roomsApi.deleteRoom).toHaveBeenCalledWith("room_spare");
  });
  it("each side keeps ONE identity across rejoins, re-added to the room each time", async () => {
    const db = fakeDb({ call_room_id: "room_1", call_identity_companion: null, call_identity_client: null });
    identityApi.createUser.mockResolvedValueOnce({ communicationUserId: "8:acs:c1" });
    roomsApi.addOrUpdateParticipants.mockResolvedValue(undefined);
    expect(await prepareCallFor(db.supabase, env, SID, "client")).toEqual({ roomId: "room_1", userId: "8:acs:c1" });
    expect(await prepareCallFor(db.supabase, env, SID, "client")).toEqual({ roomId: "room_1", userId: "8:acs:c1" });
    expect(identityApi.createUser).toHaveBeenCalledTimes(1);
    expect(roomsApi.addOrUpdateParticipants).toHaveBeenCalledTimes(2);
    expect(db.row.call_identity_companion).toBeNull();
  });
  it("session over (lock): both out, room closed, tokens revoked", async () => {
    process.env.ACS_CONNECTION_STRING = env.connectionString;
    const db = fakeDb({ call_room_id: "room_1", call_identity_companion: "8:acs:p", call_identity_client: "8:acs:c" });
    await endCallRoomForSession(db.supabase, SID, true);
    expect(roomsApi.removeParticipants).toHaveBeenCalledWith("room_1", [{ communicationUserId: "8:acs:p" }, { communicationUserId: "8:acs:c" }]);
    expect(roomsApi.deleteRoom).toHaveBeenCalledWith("room_1");
    expect(identityApi.revokeTokens).toHaveBeenCalledTimes(2);
  });
  it("billing pause: both out, room kept, tokens kept", async () => {
    process.env.ACS_CONNECTION_STRING = env.connectionString;
    const db = fakeDb({ call_room_id: "room_1", call_identity_companion: "8:acs:p", call_identity_client: null });
    await endCallRoomForSession(db.supabase, SID, false);
    expect(roomsApi.removeParticipants).toHaveBeenCalledWith("room_1", [{ communicationUserId: "8:acs:p" }]);
    expect(roomsApi.deleteRoom).not.toHaveBeenCalled();
    expect(identityApi.revokeTokens).not.toHaveBeenCalled();
  });
  it("never throws, and does nothing without the key or a room", async () => {
    const db = fakeDb({ call_room_id: "room_1" });
    await expect(endCallRoomForSession(db.supabase, SID, true)).resolves.toBeUndefined();
    expect(roomsApi.removeParticipants).not.toHaveBeenCalled();
    process.env.ACS_CONNECTION_STRING = env.connectionString;
    roomsApi.removeParticipants.mockRejectedValue(new Error("boom"));
    await expect(endCallRoomForSession(db.supabase, SID, true)).resolves.toBeUndefined();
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
