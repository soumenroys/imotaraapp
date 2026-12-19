// src/lib/auth/verifiedUser.ts
// ⚡ #231 (owner 19 Dec 2026, "both (a) and (b)"): who sent this request, checked WITHOUT a network trip
// when Supabase signs sessions with its new asymmetric keys.
//
// Before: every reply asked Supabase Auth over the network (`auth.getUser`) — live 18–19 Dec that
// alone took 0.25–1.2 s (functions in gru1/bom1/sin1, the database in Seoul).
// Now: `auth.getClaims` checks the token's signature here, against Supabase's public keys (JWKS),
// which this module keeps for 10 minutes (Supabase: never cache longer than 20). Tokens still signed
// with the old shared secret (HS256 — every token until the owner rotates the keys in the dashboard)
// fall back to exactly the old network check inside getClaims, so behaviour only changes after the
// rotation.
//
// ⚖️ Trade-off the owner accepted: a token that was signed out stays usable until it expires (≤ 1 h).
// ⛔ Only `sub` and `is_anonymous` are taken from the token; nothing else is trusted from it.

import { getSupabaseAdmin } from "@/lib/supabaseServer";

type Jwk = { kid?: string; [k: string]: unknown };

const JWKS_TTL_MS = 10 * 60 * 1000;
let jwksCache: { keys: Jwk[]; at: number } | null = null;
let jwksInFlight: Promise<{ keys: Jwk[] } | undefined> | null = null;

function supabaseUrl(): string {
    return (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
}

/** The project's public signing keys, at most 10 minutes old. Undefined ⇒ let getClaims decide. */
async function cachedJwks(kid: string | undefined): Promise<{ keys: Jwk[] } | undefined> {
    const now = Date.now();
    if (jwksCache && now - jwksCache.at < JWKS_TTL_MS && (!kid || jwksCache.keys.some((k) => k.kid === kid))) {
        return { keys: jwksCache.keys };
    }
    if (!jwksInFlight) {
        jwksInFlight = (async () => {
            try {
                const url = supabaseUrl();
                if (!url) return undefined;
                const r = await fetch(`${url}/auth/v1/.well-known/jwks.json`, { cache: "no-store" });
                if (!r.ok) return undefined;
                const j = (await r.json()) as { keys?: Jwk[] };
                const keys = Array.isArray(j?.keys) ? j.keys : [];
                jwksCache = { keys, at: Date.now() };
                return { keys };
            } catch {
                return undefined;
            } finally {
                jwksInFlight = null;
            }
        })();
    }
    return jwksInFlight;
}

function headerKid(token: string): { alg?: string; kid?: string } {
    try {
        const part = token.split(".")[0] ?? "";
        const json = Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
        const h = JSON.parse(json) as { alg?: string; kid?: string };
        return { alg: typeof h.alg === "string" ? h.alg : undefined, kid: typeof h.kid === "string" ? h.kid : undefined };
    } catch {
        return {};
    }
}

export type VerifiedUser = { id: string; isAnonymous: boolean };

/** True for a token signed with Supabase's NEW asymmetric keys (has a key id, not HS*). */
export function isAsymmetricToken(token: string): boolean {
    const { alg, kid } = headerKid(token);
    return !!alg && !alg.startsWith("HS") && !!kid;
}

/** The exact check every reply used before 19 Dec: Supabase Auth over the network. */
async function networkCheck(token: string): Promise<VerifiedUser | null> {
    const { data } = await getSupabaseAdmin().auth.getUser(token);
    return data?.user?.id ? { id: data.user.id, isAnonymous: data.user.is_anonymous === true } : null;
}

/** Signature + expiry checked here against the cached public keys; null if it does not pass. */
async function localCheck(token: string): Promise<VerifiedUser | null> {
    try {
        const jwks = await cachedJwks(headerKid(token).kid);
        const { data, error } = await getSupabaseAdmin().auth.getClaims(token, jwks ? { jwks: jwks as never } : undefined);
        if (error || !data?.claims) return null;
        const c = data.claims as { sub?: unknown; role?: unknown; is_anonymous?: unknown };
        if (typeof c.sub !== "string" || !c.sub) return null;
        // A person's session says "authenticated" (guests too — flagged is_anonymous); the public
        // anon key or a service key is not a person.
        if (c.role !== "authenticated") return null;
        return { id: c.sub, isAnonymous: c.is_anonymous === true };
    } catch {
        return null;
    }
}

/**
 * The person behind a Supabase access token, or null.
 * • Old token (shared secret — every token until the owner rotates): exactly the old network check.
 * • New-key token: checked locally (no trip); if that does not pass, the network check decides —
 *   never a wrong "no", only a slower answer.
 * Throws only where the old getUser call threw (network failure), so callers behave as before.
 */
export async function verifiedUserFromToken(token: string): Promise<VerifiedUser | null> {
    if (!token) return null;
    if (isAsymmetricToken(token)) {
        const local = await localCheck(token);
        if (local) return local;
    }
    return networkCheck(token);
}

/**
 * The person signed in by COOKIE (website). New-key session ⇒ local check of its token; otherwise
 * exactly the old `auth.getUser()` on the cookie client.
 */
export async function verifiedUserFromCookieClient(client: {
    auth: { getUser: () => Promise<{ data: { user: { id?: string; is_anonymous?: boolean } | null } }>; getSession?: () => Promise<{ data: { session: { access_token?: string } | null } }> };
}): Promise<VerifiedUser | null> {
    try {
        const s = client.auth.getSession ? await client.auth.getSession() : null;
        const token = s?.data?.session?.access_token ?? "";
        if (token && isAsymmetricToken(token)) {
            const local = await localCheck(token);
            if (local) return local;
        }
    } catch {
        // fall through to the old check
    }
    const { data } = await client.auth.getUser();
    return data?.user?.id ? { id: data.user.id, isAnonymous: data.user.is_anonymous === true } : null;
}

/** Test hook: forget the cached keys. */
export function __resetJwksCacheForTests(): void {
    jwksCache = null;
    jwksInFlight = null;
}

/**
 * For routes that keep their OWN old check (/api/tts, /api/voice/transcribe): the person from a
 * new-key token checked locally, or null — null means "run your old check exactly as before".
 * Returned in Supabase's User shape for the two fields those routes read (id, is_anonymous).
 */
export async function fastUserFromToken(token: string | null | undefined): Promise<{ id: string; is_anonymous: boolean } | null> {
    if (!token || !isAsymmetricToken(token)) return null;
    const u = await localCheck(token);
    return u ? { id: u.id, is_anonymous: u.isAnonymous } : null;
}

/** Same for a website cookie session: local only for a new-key session token, else null. */
export async function fastUserFromCookieClient(client: { auth: { getSession?: () => Promise<{ data: { session: { access_token?: string } | null } }> } }): Promise<{ id: string; is_anonymous: boolean } | null> {
    try {
        const s = client.auth.getSession ? await client.auth.getSession() : null;
        return fastUserFromToken(s?.data?.session?.access_token);
    } catch {
        return null;
    }
}
