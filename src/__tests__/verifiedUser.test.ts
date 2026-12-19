// #231 (owner 19 Dec 2026, speed (b)): the reply's sign-in check runs locally for tokens signed with
// Supabase's NEW asymmetric keys, and exactly as before (network getUser) for every other token.
// Real ES256 tokens are minted here with WebCrypto; nothing leaves the machine.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { createClient } from "@supabase/supabase-js";

const { SUPA_URL, net } = vi.hoisted(() => {
  const SUPA_URL = "https://test.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_URL = SUPA_URL;
  return { SUPA_URL, net: { calls: 0, answer: null as null | { id: string; is_anonymous: boolean } } };
});
vi.mock("@/lib/supabaseServer", () => {
  const real = createClient(SUPA_URL, "public-anon-key-for-tests", { auth: { persistSession: false, autoRefreshToken: false } });
  return {
    getSupabaseAdmin: () => ({
      auth: {
        getClaims: real.auth.getClaims.bind(real.auth),
        getUser: async () => { net.calls++; return { data: { user: net.answer }, error: null }; },
      },
    }),
  };
});

import { verifiedUserFromToken, verifiedUserFromCookieClient, isAsymmetricToken, __resetJwksCacheForTests } from "@/lib/auth/verifiedUser";

const b64u = (b: ArrayBuffer | Uint8Array | string) =>
  Buffer.from(typeof b === "string" ? b : b instanceof Uint8Array ? b : new Uint8Array(b)).toString("base64url");

async function keyPair(kid: string) {
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = { ...(await crypto.subtle.exportKey("jwk", kp.publicKey)), kid, alg: "ES256", use: "sig" };
  return { kp, jwk };
}
async function mint(kp: CryptoKeyPair, kid: string, claims: Record<string, unknown>) {
  const head = b64u(JSON.stringify({ alg: "ES256", kid, typ: "JWT" }));
  const body = b64u(JSON.stringify(claims));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, kp.privateKey, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${b64u(sig)}`;
}
const now = () => Math.floor(Date.now() / 1000);
const person = (extra: Record<string, unknown> = {}) =>
  ({ sub: "user-123", role: "authenticated", is_anonymous: false, exp: now() + 3600, ...extra });

let jwksFetches = 0;
let served: { keys: unknown[] } = { keys: [] };
beforeEach(() => {
  __resetJwksCacheForTests();
  net.calls = 0; net.answer = null; jwksFetches = 0;
  vi.stubGlobal("fetch", async (url: string) => {
    if (String(url).endsWith("/auth/v1/.well-known/jwks.json")) { jwksFetches++; return new Response(JSON.stringify(served), { status: 200 }); }
    throw new Error(`unexpected network call in test: ${url}`);
  });
});

describe("new-key tokens are checked locally (no network trip)", () => {
  it("a valid session token ⇒ the person, without asking Supabase Auth", async () => {
    const { kp, jwk } = await keyPair("k1"); served = { keys: [jwk] };
    const u = await verifiedUserFromToken(await mint(kp, "k1", person()));
    expect(u).toEqual({ id: "user-123", isAnonymous: false });
    expect(net.calls).toBe(0);
  });
  it("a guest's token keeps its anonymous flag", async () => {
    const { kp, jwk } = await keyPair("k1"); served = { keys: [jwk] };
    expect(await verifiedUserFromToken(await mint(kp, "k1", person({ is_anonymous: true })))).toEqual({ id: "user-123", isAnonymous: true });
  });
  it("the public keys are fetched once and reused", async () => {
    const { kp, jwk } = await keyPair("k1"); served = { keys: [jwk] };
    for (let i = 0; i < 5; i++) await verifiedUserFromToken(await mint(kp, "k1", person()));
    expect(jwksFetches).toBe(1);
  });
});

describe("anything that does not pass locally is decided by the old network check — never trusted", () => {
  it("a forged signature (another key with the same id) ⇒ network decides (here: nobody)", async () => {
    const real = await keyPair("k1"); const forger = await keyPair("k1"); served = { keys: [real.jwk] };
    expect(await verifiedUserFromToken(await mint(forger.kp, "k1", person({ sub: "victim" })))).toBeNull();
    expect(net.calls).toBe(1);
  });
  it("an expired token ⇒ network decides", async () => {
    const { kp, jwk } = await keyPair("k1"); served = { keys: [jwk] };
    expect(await verifiedUserFromToken(await mint(kp, "k1", person({ exp: now() - 10 })))).toBeNull();
    expect(net.calls).toBe(1);
  });
  it("a token whose role is not 'authenticated' (e.g. the public key) is not a person", async () => {
    const { kp, jwk } = await keyPair("k1"); served = { keys: [jwk] };
    expect(await verifiedUserFromToken(await mint(kp, "k1", person({ role: "anon" })))).toBeNull();
  });
});

describe("old shared-secret tokens: exactly the old check", () => {
  const hs = `${b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64u(JSON.stringify(person()))}.sig`;
  it("HS256 ⇒ network getUser, its answer used as-is", async () => {
    expect(isAsymmetricToken(hs)).toBe(false);
    net.answer = { id: "user-123", is_anonymous: false };
    expect(await verifiedUserFromToken(hs)).toEqual({ id: "user-123", isAnonymous: false });
    expect(net.calls).toBe(1);
    expect(jwksFetches).toBe(0);
  });
  it("a non-JWT string ⇒ network getUser (as before)", async () => {
    expect(await verifiedUserFromToken("not-a-jwt")).toBeNull();
    expect(net.calls).toBe(1);
  });
  it("empty ⇒ nobody, no call", async () => {
    expect(await verifiedUserFromToken("")).toBeNull();
    expect(net.calls).toBe(0);
  });
});

describe("website cookie sessions", () => {
  it("new-key session ⇒ local; the cookie client's getUser is not called", async () => {
    const { kp, jwk } = await keyPair("k1"); served = { keys: [jwk] };
    const token = await mint(kp, "k1", person());
    let getUserCalls = 0;
    const client = { auth: { getSession: async () => ({ data: { session: { access_token: token } } }), getUser: async () => { getUserCalls++; return { data: { user: null } }; } } };
    expect(await verifiedUserFromCookieClient(client)).toEqual({ id: "user-123", isAnonymous: false });
    expect(getUserCalls).toBe(0);
  });
  it("old session ⇒ exactly the old cookie getUser", async () => {
    const client = { auth: { getSession: async () => ({ data: { session: { access_token: "a.b.c" } } }), getUser: async () => ({ data: { user: { id: "u9", is_anonymous: false } } }) } };
    expect(await verifiedUserFromCookieClient(client)).toEqual({ id: "u9", isAnonymous: false });
  });
  it("no session ⇒ the old getUser says nobody", async () => {
    const client = { auth: { getSession: async () => ({ data: { session: null } }), getUser: async () => ({ data: { user: null } }) } };
    expect(await verifiedUserFromCookieClient(client)).toBeNull();
  });
});
