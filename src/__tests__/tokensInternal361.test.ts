// #361 step 30 (owner 01 Jan 2027): IMOTARA_TOKENS=internal opens the token SCREENS for our internal
// accounts only (App Review demo + test accounts), so Apple can review the new packs in 1.8.2.
// Everyone else — and every charging path — stays exactly as with the switch off.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const state: { user: null | { id: string; app_metadata?: Record<string, unknown> }; reads: number; ledgerReads: number } =
  { user: null, reads: 0, ledgerReads: 0 };

vi.mock("@/lib/imotara/requestUser", () => ({
  requestUser: async () => { state.reads++; return state.user; },
}));
vi.mock("@/lib/supabaseServer", () => ({
  getSupabaseAdmin: () => ({
    from: () => { state.ledgerReads++; throw new Error("no ledger read expected"); },
    auth: { admin: { getUserById: async () => ({ data: { user: state.user }, error: null }) } },
  }),
}));

import { tokensEnabled, tokensMode } from "@/lib/imotara/tokensSwitch";
import { tokensScreensFor, tokensScreensForUserId } from "@/lib/imotara/tokensPreview";
import { GET as onGET } from "@/app/api/tokens/on/route";
import { GET as historyGET } from "@/app/api/tokens/history/route";

const INTERNAL = { id: "u1", app_metadata: { imotara_internal: true } };
const PERSON = { id: "u2", app_metadata: {} };
const req = (path: string) => new Request(`https://www.imotara.com${path}`, { headers: { authorization: "Bearer x" } });

describe("IMOTARA_TOKENS=internal", () => {
  const old = process.env.IMOTARA_TOKENS;
  beforeEach(() => { state.user = null; state.reads = 0; state.ledgerReads = 0; });
  afterEach(() => { if (old === undefined) delete process.env.IMOTARA_TOKENS; else process.env.IMOTARA_TOKENS = old; });

  it("modes: on / internal / anything else off — and internal never turns the real switch on", () => {
    process.env.IMOTARA_TOKENS = "internal";
    expect(tokensMode()).toBe("internal");
    expect(tokensEnabled()).toBe(false); // ⇒ chat charging, calls, family, org, legal pages all stay off
    process.env.IMOTARA_TOKENS = "ON";
    expect(tokensMode()).toBe("on");
    process.env.IMOTARA_TOKENS = "yes";
    expect(tokensMode()).toBe("off");
  });

  it("screens: internal flag only in internal mode; everyone with on; nobody with off", async () => {
    process.env.IMOTARA_TOKENS = "internal";
    expect(tokensScreensFor(INTERNAL)).toBe(true);
    expect(tokensScreensFor(PERSON)).toBe(false);
    expect(tokensScreensFor(null)).toBe(false);
    state.user = INTERNAL;
    expect(await tokensScreensForUserId({ auth: { admin: { getUserById: async () => ({ data: { user: INTERNAL }, error: null }) } } } as never, "u1")).toBe(true);
    expect(await tokensScreensForUserId({ auth: { admin: { getUserById: async () => { throw new Error("x"); } } } } as never, "u1")).toBe(false);
    expect(await tokensScreensForUserId({} as never, null)).toBe(false);
    delete process.env.IMOTARA_TOKENS;
    expect(tokensScreensFor(INTERNAL)).toBe(false);
    process.env.IMOTARA_TOKENS = "on";
    expect(tokensScreensFor(PERSON)).toBe(true);
  });

  it("/api/tokens/on: the plain (cached) URL stays off for everyone; ?me=1 is personal and never cached", async () => {
    process.env.IMOTARA_TOKENS = "internal";
    state.user = INTERNAL;
    const plain = await onGET(req("/api/tokens/on"));
    expect(await plain.json()).toEqual({ on: false, notice: false });
    expect(plain.headers.get("cache-control")).toContain("public");
    expect(state.reads).toBe(0);

    const me = await onGET(req("/api/tokens/on?me=1"));
    expect(await me.json()).toEqual({ on: true, notice: false });
    expect(me.headers.get("cache-control")).toBe("private, no-store");

    state.user = PERSON;
    expect(await (await onGET(req("/api/tokens/on?me=1"))).json()).toEqual({ on: false, notice: false });
  });

  it("/api/tokens/on?me=1 with the switch off reads no account at all", async () => {
    delete process.env.IMOTARA_TOKENS;
    state.user = INTERNAL;
    const r = await onGET(req("/api/tokens/on?me=1"));
    expect(await r.json()).toEqual({ on: false, notice: false });
    expect(state.reads).toBe(0);
  });

  it("history: a normal account in internal mode gets enabled:false with no ledger read", async () => {
    process.env.IMOTARA_TOKENS = "internal";
    state.user = PERSON;
    const r = await historyGET(req("/api/tokens/history"));
    expect(await r.json()).toEqual({ ok: true, enabled: false, lines: [] });
    expect(state.ledgerReads).toBe(0);
  });

  it("source: status and the Plus gate use the internal answer; nothing else was widened", () => {
    const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
    expect(src("src/app/api/tokens/status/route.ts")).toMatch(/tokensEnabled\(\) \|\| \(early !== undefined && tokensScreensFor\(early\)\)/);
    expect(src("src/lib/imotara/serverGate.ts")).toMatch(/tokensMode\(\) === "internal"\s*\n?\s*&& await tokensScreensForUserId/);
    // The real switch still means "on" only.
    expect(src("src/lib/imotara/tokensSwitch.ts")).toMatch(/toLowerCase\(\) === "on";\n\}/);
  });
});
