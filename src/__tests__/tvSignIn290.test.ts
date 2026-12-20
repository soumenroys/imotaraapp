// #290 (owner 20 Dec 2026): sign in on the TV with your phone. The whole flow against an in-memory
// table: code → approve (real account only) → the TV's poll gets ONE token, once.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

type Row = Record<string, unknown> & { id: string };
const db = vi.hoisted(() => ({
    rows: [] as Array<Record<string, unknown> & { id: string }>,
    users: {} as Record<string, { id: string; email?: string; is_anonymous?: boolean }>,
    tokens: {} as Record<string, string>, // access token → user id
    links: 0,
}));

vi.mock("@/lib/imotara/ipRateLimit", () => ({
    getClientIp: () => "1.2.3.4",
    checkPersistentIpRateLimit: async () => true,
}));

vi.mock("@/lib/supabaseServer", () => {
    type Filter = (r: Record<string, unknown>) => boolean;
    function builder() {
        let op: "select" | "update" | "delete" | null = null;
        let patch: Record<string, unknown> = {};
        const filters: Filter[] = [];
        const run = () => {
            const hit = db.rows.filter((r) => filters.every((f) => f(r)));
            if (op === "update") hit.forEach((r) => Object.assign(r, patch));
            if (op === "delete") db.rows = db.rows.filter((r) => !hit.includes(r));
            return hit.map((r) => ({ ...r }));
        };
        const q = {
            select() { if (!op) op = "select"; return q; },
            update(p: Record<string, unknown>) { op = "update"; patch = p; return q; },
            delete() { op = "delete"; return q; },
            eq(k: string, v: unknown) { filters.push((r) => r[k] === v); return q; },
            is(k: string, v: unknown) { filters.push((r) => (r[k] ?? null) === v); return q; },
            gt(k: string, v: string) { filters.push((r) => String(r[k]) > v); return q; },
            lt(k: string, v: string) { filters.push((r) => String(r[k]) < v); return q; },
            maybeSingle: async () => { const d = run(); return { data: d[0] ?? null, error: null }; },
            then(res: (v: { data: unknown; error: null }) => unknown) { return Promise.resolve({ data: run(), error: null }).then(res); },
            insert: async (row: Record<string, unknown>) => {
                if (db.rows.some((r) => r.user_code === row.user_code || r.device_code_hash === row.device_code_hash)) {
                    return { error: { message: "duplicate key value violates unique constraint" } };
                }
                db.rows.push({ id: `row${db.rows.length + 1}`, approved_user_id: null, consumed_at: null, ...row });
                return { error: null };
            },
        };
        return q;
    }
    return {
        getSupabaseAdmin: () => ({
            from: () => builder(),
            auth: {
                getUser: async (token: string) => {
                    const id = db.tokens[token];
                    return id ? { data: { user: db.users[id] }, error: null } : { data: { user: null }, error: { message: "bad jwt" } };
                },
                admin: {
                    getUserById: async (id: string) => ({ data: { user: db.users[id] ?? null }, error: null }),
                    generateLink: async () => { db.links++; return { data: { properties: { hashed_token: `th-${db.links}` } }, error: null }; },
                },
            },
        }),
    };
});

import { makeUserCode, normalizeUserCode, hashDeviceCode } from "@/lib/auth/tvSignIn";
import { POST as codePOST } from "@/app/api/tv/code/route";
import { POST as approvePOST } from "@/app/api/tv/approve/route";
import { POST as tokenPOST } from "@/app/api/tv/token/route";
import { TV_PAGE_TEXT } from "@/lib/auth/tvPageText";

const req = (path: string, body: unknown, token?: string) =>
    new NextRequest(`https://www.imotara.com${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(body),
    });

async function newCode() {
    const r = await codePOST(req("/api/tv/code", {}));
    expect(r.status).toBe(200);
    return (await r.json()) as { deviceCode: string; userCode: string; verifyUrl: string; qrPng: string; interval: number; expiresIn: number };
}

beforeEach(() => {
    db.rows = [];
    db.links = 0;
    db.users = {
        real: { id: "real", email: "person@example.com", is_anonymous: false },
        guest: { id: "guest", is_anonymous: true },
    };
    db.tokens = { "tok-real": "real", "tok-guest": "guest" };
});

describe("short codes", () => {
    it("are XXXX-XXXX from an alphabet without look-alikes", () => {
        for (let i = 0; i < 200; i++) {
            const c = makeUserCode();
            expect(c).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
            expect(c).not.toMatch(/[01OILS5]/);
        }
    });
    it("accept what people type (lower case, spaces, no dash) and refuse anything else", () => {
        expect(normalizeUserCode("kq7m 4xpd")).toBe("KQ7M-4XPD");
        expect(normalizeUserCode("KQ7M4XPD")).toBe("KQ7M-4XPD");
        expect(normalizeUserCode("KQ7M-4XP")).toBeNull();
        expect(normalizeUserCode("KQ7M-4XP0")).toBeNull(); // 0 is never made
        expect(normalizeUserCode(42)).toBeNull();
    });
});

describe("TV sign-in flow", () => {
    it("code → pending → approved once → never again", async () => {
        const c = await newCode();
        expect(c.verifyUrl).toBe("https://www.imotara.com/tv");
        expect(c.qrPng.startsWith("data:image/png;base64,")).toBe(true);
        expect(c.expiresIn).toBe(600);
        // the secret is stored only as a hash
        expect(db.rows[0].device_code_hash).toBe(hashDeviceCode(c.deviceCode));
        expect(JSON.stringify(db.rows)).not.toContain(c.deviceCode);

        expect(await (await tokenPOST(req("/api/tv/token", { deviceCode: c.deviceCode }))).json()).toEqual({ status: "pending" });

        const a = await approvePOST(req("/api/tv/approve", { code: c.userCode.toLowerCase() }, "tok-real"));
        expect(a.status).toBe(200);

        expect(await (await tokenPOST(req("/api/tv/token", { deviceCode: c.deviceCode }))).json()).toEqual({ status: "approved", tokenHash: "th-1" });
        // single use
        expect(await (await tokenPOST(req("/api/tv/token", { deviceCode: c.deviceCode }))).json()).toEqual({ status: "expired" });
        expect(db.links).toBe(1);
    });

    it("approving needs a signed-in REAL account", async () => {
        const c = await newCode();
        expect((await approvePOST(req("/api/tv/approve", { code: c.userCode }))).status).toBe(401);
        expect((await approvePOST(req("/api/tv/approve", { code: c.userCode }, "tok-forged"))).status).toBe(401);
        expect((await approvePOST(req("/api/tv/approve", { code: c.userCode }, "tok-guest"))).status).toBe(403);
        expect(await (await tokenPOST(req("/api/tv/token", { deviceCode: c.deviceCode }))).json()).toEqual({ status: "pending" });
    });

    it("a code can be approved once, and not after it expires", async () => {
        const c = await newCode();
        expect((await approvePOST(req("/api/tv/approve", { code: c.userCode }, "tok-real"))).status).toBe(200);
        expect((await approvePOST(req("/api/tv/approve", { code: c.userCode }, "tok-real"))).status).toBe(404);

        const d = await newCode();
        db.rows.find((r: Row) => r.user_code === d.userCode)!.expires_at = new Date(Date.now() - 1000).toISOString();
        expect((await approvePOST(req("/api/tv/approve", { code: d.userCode }, "tok-real"))).status).toBe(404);
        expect(await (await tokenPOST(req("/api/tv/token", { deviceCode: d.deviceCode }))).json()).toEqual({ status: "expired" });
    });

    it("an unknown or malformed device code is simply expired (no hint)", async () => {
        expect(await (await tokenPOST(req("/api/tv/token", { deviceCode: "x".repeat(43) }))).json()).toEqual({ status: "expired" });
        expect(await (await tokenPOST(req("/api/tv/token", { deviceCode: "short" }))).json()).toEqual({ status: "expired" });
    });
});

describe("imotara.com/tv words", () => {
    const LANGS = ["en", "hi", "bn", "mr", "ta", "te", "gu", "pa", "kn", "ml", "or", "ur", "ar", "he", "ru", "zh", "ja", "es", "fr", "de", "pt", "id"];
    it("exist in all 22 languages, every line filled, no 'AI'", () => {
        expect(Object.keys(TV_PAGE_TEXT).sort()).toEqual([...LANGS].sort());
        const keys = Object.keys(TV_PAGE_TEXT.en);
        for (const l of LANGS) {
            expect(Object.keys(TV_PAGE_TEXT[l]).sort()).toEqual([...keys].sort());
            for (const k of keys) {
                const v = (TV_PAGE_TEXT[l] as Record<string, string>)[k];
                expect(v.trim().length, `${l}.${k}`).toBeGreaterThan(0);
                expect(v, `${l}.${k}`).not.toMatch(/\bAI\b/);
            }
            if (l !== "en") expect(TV_PAGE_TEXT[l].approve).not.toBe(TV_PAGE_TEXT.en.approve);
        }
    });
});
