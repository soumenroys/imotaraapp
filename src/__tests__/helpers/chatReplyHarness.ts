// Test harness for /api/chat-reply: runs the REAL route with the model, the
// database and rate limits faked, and returns the exact system prompt it
// would have sent. Used to prove a change leaves the prompt byte-identical.
import { vi } from "vitest";

export const HARNESS_USER = "0b6f3c3e-1d2a-4c5b-9e8f-112233445566";
export const HARNESS_NOW = Date.UTC(2026, 11, 3, 10, 0, 0);

export const captured: { system: string; maxTokens?: number; temperature?: number }[] = [];
/** Rows the fake database returns, by table name (select ... maybeSingle / single / plain await). */
export const fakeRows: Record<string, unknown> = {};
export const fakeWrites: { table: string; op: string; row: unknown }[] = [];
/** Every table the route touched, in order. */
export const fakeTables: string[] = [];
/** Delay (ms) before a table's read resolves — to test timeouts. */
export const fakeDelayMs: Record<string, number> = {};
/** Every .eq(column, value) filter, in order: [table, column, value]. */
export const fakeFilters: [string, string, unknown][] = [];
/** Order of events: "from:<table>" when a read starts, "auth:done" when sign-in check ends. */
export const fakeEvents: string[] = [];
/** Delay (ms) of the sign-in check (auth.getUser). */
export const fakeAuth = { delayMs: 0 };
/** A JWT-shaped bearer token whose (unverified) sub claim is `sub`. */
export const jwtFor = (sub: string) => `h.${btoa(JSON.stringify({ sub }))}.s`;

/** A query builder that accepts any chain and resolves to the table's fake row. */
function builder(table: string): unknown {
  const result = () => {
    const row = fakeRows[table];
    return { data: row ?? null, error: null, count: 0 };
  };
  const b: Record<string | symbol, unknown> = {};
  const self = new Proxy(b, {
    get(_t, prop) {
      if (prop === "then") return (res: (v: unknown) => void) => {
        const d = fakeDelayMs[table] ?? 0;
        if (d > 0) setTimeout(() => res(result()), d); else res(result());
      };
      if (prop === "eq") return (col: string, val: unknown) => { fakeFilters.push([table, col, val]); return self; };
      if (prop === "upsert" || prop === "insert" || prop === "update" || prop === "delete")
        return (row: unknown) => { fakeWrites.push({ table, op: String(prop), row }); return self; };
      return () => self;
    },
  });
  return self;
}

export function fakeAdmin() {
  return {
    from: (t: string) => { fakeTables.push(t); fakeEvents.push(`from:${t}`); return builder(t); },
    rpc: () => builder("__rpc"),
    auth: {
      // "user-token" and any JWT-shaped token (h.<payload>.s) verify as HARNESS_USER — whatever
      // the token's sub claim says (a forged claim decodes, but the check returns the real user).
      getUser: async (token: string) => {
        if (fakeAuth.delayMs > 0) await new Promise((r) => setTimeout(r, fakeAuth.delayMs));
        fakeEvents.push("auth:done");
        return token === "user-token" || /^h\.[^.]+\.s$/.test(token)
          ? { data: { user: { id: HARNESS_USER, is_anonymous: false } }, error: null }
          : { data: { user: null }, error: null };
      },
      admin: { getUserById: async () => ({ data: { user: null }, error: null }) },
    },
  };
}

// Mock modules — the test file wires them with top-level vi.mock (hoisted):
//   vi.mock("@/lib/imotara/aiClient", async () => (await import("./helpers/chatReplyHarness")).aiClientMock);
export const aiClientMock = {
  callImotaraAI: async (_u: string, opts: { system: string; maxTokens?: number; temperature?: number }) => {
    captured.push({ system: opts.system, maxTokens: opts.maxTokens, temperature: opts.temperature });
    return { text: replyText.value, meta: { from: "openai", model: "test" } };
  },
  streamImotaraAI: async () => { throw new Error("stream not used in harness"); },
};
export const replyText = { value: "That sounds heavy. I'm here with you." };
export const ipRateLimitMock = { getClientIp: () => "1.1.1.1", checkPersistentIpRateLimit: async () => true };
export const supabaseServerMock = {
  getSupabaseAdmin: () => fakeAdmin(),
  getSupabaseUserServerClient: async () => ({ auth: { getUser: async () => ({ data: { user: null }, error: null }) } }),
};

/** POST to the real route; returns the captured system prompt ("" if the model was not called). */
export async function runChatReply(body: Record<string, unknown>, opts: { signedIn?: boolean; bearer?: string } = {}): Promise<{ status: number; system: string; json: unknown }> {
  const { POST } = await import("@/app/api/chat-reply/route");
  captured.length = 0;
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (opts.signedIn) headers.Authorization = `Bearer ${opts.bearer ?? "user-token"}`;
  const res = await POST(new Request("https://x/api/chat-reply", { method: "POST", headers, body: JSON.stringify(body) }));
  let json: unknown = null;
  try { json = await res.json(); } catch { /* stream or empty */ }
  return { status: res.status, system: captured[0]?.system ?? "", json };
}
