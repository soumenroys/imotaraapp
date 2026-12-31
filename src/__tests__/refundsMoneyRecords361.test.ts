// #361 Phase 2 step 16: refunds (Apple, Play, Razorpay), money records kept unlinked on deletion,
// the inactivity clean-up skips paid value, 8-year unlinked ledger, invoices without GST.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { generateKeyPairSync } from "node:crypto";
import { recordRefund } from "@/lib/imotara/paymentRefund";
import { holdsPaidValue, ledgerKeepCutoff, purgeOldUnlinkedLedger } from "@/lib/account/paidValue";

vi.mock("server-only", () => ({}));

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

type Call = { table?: string; op: string; args: unknown[] };

/** A tiny chainable fake of the Supabase client that records every call. */
function fakeDb(o: {
  payment?: { user_id: string | null; product_id: string } | null;
  lookupError?: boolean;
  refundRpc?: string | null;
  inserted?: boolean;
  balances?: unknown;
  credits?: number | null;
  creditsError?: boolean;
  deleted?: number;
} = {}) {
  const calls: Call[] = [];
  const from = (table: string) => {
    let op = "select";
    const chain: Record<string, unknown> = {};
    const rec = (name: string) => (...args: unknown[]) => {
      calls.push({ table, op: name, args });
      if (["update", "delete", "upsert", "insert"].includes(name)) op = name;
      return chain;
    };
    for (const m of ["select", "eq", "in", "is", "lt", "update", "delete", "upsert"]) chain[m] = rec(m);
    chain.maybeSingle = async () => {
      if (table === "payment_licenses") return o.lookupError ? { data: null, error: { message: "x" } } : { data: o.payment ?? null, error: null };
      if (table === "licenses") return o.creditsError ? { data: null, error: { message: "x" } } : { data: o.credits == null ? null : { token_balance: o.credits }, error: null };
      return { data: null, error: null };
    };
    chain.then = (res: (v: unknown) => unknown) => {
      if (table === "payment_refunds" && op === "upsert") return Promise.resolve({ data: o.inserted === false ? [] : [{ payment_id: "x" }], error: null }).then(res);
      if (table === "token_ledger" && op === "delete") return Promise.resolve({ data: Array.from({ length: o.deleted ?? 0 }, (_, i) => ({ id: i })), error: null }).then(res);
      return Promise.resolve({ data: null, error: null }).then(res);
    };
    return chain;
  };
  const db = {
    from,
    rpc: async (fn: string, args: unknown) => {
      calls.push({ op: "rpc:" + fn, args: [args] });
      if (fn === "imotara_token_refund") return { data: o.refundRpc ?? "refunded", error: null };
      if (fn === "imotara_token_balances") return o.balances === "fail" ? { data: null, error: { m: 1 } } : { data: o.balances ?? [], error: null };
      return { data: null, error: null };
    },
  };
  return { db: db as never, calls };
}

describe("recordRefund — one way for every store", () => {
  it("a known payment: takes back its bought tokens, marks the invoice refunded, records it once", async () => {
    const f = fakeDb({ payment: { user_id: "u1", product_id: "tokens_v2_250" }, refundRpc: "refunded" });
    const r = await recordRefund(f.db, { paymentId: "pay_ABC", source: "razorpay", refundedAt: "2027-01-05T00:00:00.000Z", amountMinor: 24900, currency: "INR" });
    expect(r).toEqual({ outcome: "recorded", known: true, ledger: "refunded" });
    expect(f.calls.find((c) => c.op === "rpc:imotara_token_refund")?.args[0]).toEqual({ p_user: "u1", p_payment_ref: "pay_ABC", p_reason: "refund" });
    const inv = f.calls.filter((c) => c.table === "payment_invoices");
    expect(inv.find((c) => c.op === "update")?.args[0]).toMatchObject({ status: "refunded" });
    expect(inv).toContainEqual({ table: "payment_invoices", op: "eq", args: ["payment_gateway", "razorpay"] });
    expect(inv).toContainEqual({ table: "payment_invoices", op: "eq", args: ["status", "paid"] });
    const up = f.calls.find((c) => c.table === "payment_refunds" && c.op === "upsert");
    expect(up?.args[0]).toMatchObject({ payment_id: "pay_ABC", source: "razorpay", user_id: "u1", amount_minor: 24900, ledger_outcome: "refunded" });
    expect(up?.args[1]).toEqual({ onConflict: "payment_id", ignoreDuplicates: true });
  });

  it("seen before: 'already', keeps the latest ledger answer", async () => {
    const f = fakeDb({ payment: { user_id: "u1", product_id: "tokens_v2_100" }, refundRpc: "already", inserted: false });
    expect(await recordRefund(f.db, { paymentId: "1000000123", source: "apple" })).toEqual({ outcome: "already", known: true, ledger: "already" });
    expect(f.calls.find((c) => c.table === "payment_refunds" && c.op === "update")?.args[0]).toEqual({ ledger_outcome: "already" });
  });

  it("a payment we never granted (or an erased account): recorded, nothing taken", async () => {
    let f = fakeDb({ payment: null });
    expect(await recordRefund(f.db, { paymentId: "tok_unknown_000000000000", source: "google_play", invoiceRefs: ["GPA.1"] })).toEqual({ outcome: "recorded", known: false, ledger: "no_user" });
    expect(f.calls.some((c) => c.op === "rpc:imotara_token_refund")).toBe(false);
    expect(f.calls).toContainEqual({ table: "payment_invoices", op: "in", args: ["gateway_ref", ["tok_unknown_000000000000", "GPA.1"]] });
    f = fakeDb({ payment: { user_id: null, product_id: "tokens_v2_100" } });
    expect((await recordRefund(f.db, { paymentId: "x1", source: "apple" })).ledger).toBe("no_user");
  });

  it("a failed read or a bad id ⇒ error, nothing written", async () => {
    const f = fakeDb({ lookupError: true });
    expect((await recordRefund(f.db, { paymentId: "pay_1", source: "razorpay" })).outcome).toBe("error");
    expect(f.calls.some((c) => c.op === "upsert" || c.op.startsWith("rpc:"))).toBe(false);
    expect((await recordRefund(f.db, { paymentId: "  ", source: "razorpay" })).outcome).toBe("error");
  });
});

describe("Apple refund messages — never trusted alone", () => {
  const state = { verify: true, ok: true, revoked: true };
  const recordRefundMock = vi.fn(async () => ({ outcome: "recorded", known: true, ledger: "refunded" }));
  beforeEach(() => {
    vi.resetModules();
    Object.assign(state, { verify: true, ok: true, revoked: true });
    recordRefundMock.mockClear();
    vi.doMock("@/lib/supabaseServer", () => ({ getSupabaseAdmin: () => ({}) }));
    vi.doMock("@/lib/imotara/paymentRefund", () => ({ recordRefund: recordRefundMock }));
    vi.doMock("@/lib/apple/storeServer", () => ({
      APPLE_BUNDLE_ID: "com.imotara.imotara",
      APPLE_TRANSACTION_ID: /^\d{1,25}$/,
      verifyAppleJWS: () => state.verify,
      verifyAppleTransaction: async () => (state.ok ? { ok: true, revoked: state.revoked } : { ok: false, error: "x" }),
    }));
  });
  afterEach(() => vi.doUnmock("@/lib/apple/storeServer"));

  const jws = (o: unknown) => `h.${Buffer.from(JSON.stringify(o)).toString("base64url")}.s`;
  const msg = (type: string, bundleId = "com.imotara.imotara") =>
    new Request("http://x/api/payments/apple/notifications", {
      method: "POST",
      body: JSON.stringify({ signedPayload: jws({ notificationType: type, data: { bundleId, signedTransactionInfo: jws({ transactionId: "2000000999", revocationDate: 1798761600000 }) } }) }),
    });
  const post = async (req: Request) => (await import("@/app/api/payments/apple/notifications/route")).POST(req);

  it("a bad signature is refused", async () => {
    state.verify = false;
    expect((await post(msg("REFUND"))).status).toBe(400);
    expect(recordRefundMock).not.toHaveBeenCalled();
  });
  it("other apps and other message types are ignored", async () => {
    expect(await (await post(msg("REFUND", "com.other.app"))).json()).toMatchObject({ ignored: "other_app" });
    expect(await (await post(msg("DID_RENEW"))).json()).toMatchObject({ ignored: "type" });
    expect(recordRefundMock).not.toHaveBeenCalled();
  });
  it("Apple's own server says NOT refunded ⇒ nothing changes (forged/replayed message)", async () => {
    state.revoked = false;
    expect(await (await post(msg("REFUND"))).json()).toMatchObject({ ignored: "not_revoked" });
    expect(recordRefundMock).not.toHaveBeenCalled();
  });
  it("Apple can't be asked ⇒ 503 so Apple sends it again", async () => {
    state.ok = false;
    expect((await post(msg("REFUND"))).status).toBe(503);
  });
  it("a real refund ⇒ recorded with the transaction id", async () => {
    const res = await post(msg("REFUND"));
    expect(res.status).toBe(200);
    expect(recordRefundMock).toHaveBeenCalledWith({}, { paymentId: "2000000999", source: "apple", refundedAt: new Date(1798761600000).toISOString() });
  });
});

describe("Play refunds — Google's voided purchases", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  it("asks Google with type=1 for the last 30 days, follows pages, keeps only sane tokens", async () => {
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    vi.stubEnv("GOOGLE_PLAY_SERVICE_ACCOUNT_JSON", JSON.stringify({ client_email: "svc@example.iam.gserviceaccount.com", private_key: privateKey.export({ type: "pkcs8", format: "pem" }) }));
    const urls: string[] = [];
    const tok = "a".repeat(40);
    vi.stubGlobal("fetch", async (u: string) => {
      urls.push(String(u));
      if (String(u).includes("oauth2")) return new Response(JSON.stringify({ access_token: "t" }));
      if (!String(u).includes("token=p2")) {
        return new Response(JSON.stringify({ voidedPurchases: [{ purchaseToken: tok, orderId: "GPA.1", voidedTimeMillis: "1798761600000", voidedReason: 1 }, { purchaseToken: "bad token!" }], tokenPagination: { nextPageToken: "p2" } }));
      }
      return new Response(JSON.stringify({ voidedPurchases: [{ purchaseToken: "b".repeat(40) }] }));
    });
    const { listVoidedPurchases } = await import("@/lib/googlePlay");
    const now = Date.UTC(2027, 0, 31);
    const list = await listVoidedPurchases("com.imotara.imotara", 30, now);
    expect(list).toEqual([
      { purchaseToken: tok, orderId: "GPA.1", voidedTimeMillis: 1798761600000, voidedReason: 1 },
      { purchaseToken: "b".repeat(40), orderId: null, voidedTimeMillis: null, voidedReason: null },
    ]);
    const first = new URL(urls[1]);
    expect(first.pathname).toBe("/androidpublisher/v3/applications/com.imotara.imotara/purchases/voidedpurchases");
    expect(first.searchParams.get("type")).toBe("1");
    expect(first.searchParams.get("startTime")).toBe(String(now - 30 * 86_400_000));
  });
  it("no service account or a Google error ⇒ null (never a made-up empty list)", async () => {
    vi.stubEnv("GOOGLE_PLAY_SERVICE_ACCOUNT_JSON", "");
    const { listVoidedPurchases } = await import("@/lib/googlePlay");
    expect(await listVoidedPurchases("com.imotara.imotara")).toBeNull();
  });
  it("the daily store job hands each one to recordRefund with the order id for the invoice", () => {
    const s = read("src/app/api/cron/store-renewals/route.ts");
    expect(s).toContain("await listVoidedPurchases(PACKAGE_NAME)");
    expect(s).toMatch(/recordRefund\(db, \{\s*paymentId: v\.purchaseToken,\s*source: "google_play",\s*invoiceRefs: \[v\.orderId\],/);
  });
});

describe("Razorpay refunds", () => {
  it("refund.processed records the refund BEFORE the Connect handling, and never stops it", () => {
    const s = read("src/app/api/payments/razorpay/webhook/route.ts");
    const i = s.indexOf('if (eventType === "refund.processed")');
    const rec = s.indexOf("await recordRefund(getSupabaseAdmin(), {", i);
    const connect = s.indexOf('.from("connect_recharges")', i);
    expect(i).toBeGreaterThan(0);
    expect(rec).toBeGreaterThan(i);
    expect(connect).toBeGreaterThan(rec);
    expect(s.slice(i, connect)).toContain('source: "razorpay"');
    expect(s.slice(i, connect)).toMatch(/catch \(e\) \{\s*console\.error\("\[razorpay\/webhook\] refund record failed:"/);
  });
});

describe("account deletion keeps money records, unlinked", () => {
  it("payment_licenses is unlinked (user_id → null), never deleted — user delete and admin delete", () => {
    const purge = read("src/lib/account/purgeUserData.ts");
    expect(purge).toContain('export const ANONYMISE_TABLES = ["payment_licenses"] as const;');
    expect(purge).toContain(".update({ user_id: null }).eq(\"user_id\", userId)");
    const admin = read("src/app/api/admin/users/[userId]/route.ts");
    expect(admin).toContain('from("payment_licenses").update({ user_id: null }).eq("user_id", userId)');
    expect(admin).not.toContain('from("payment_licenses").delete()');
  });
  it("database: invoices + payments keep their rows when the account goes; refund table closed to the public", () => {
    const s = read("docs/sql/tokens_p2_money_records.sql");
    expect(s).toMatch(/payment_licenses_user_id_fkey\s+foreign key \(user_id\) references auth\.users\(id\) on delete set null/);
    expect(s).toMatch(/payment_invoices_user_id_fkey\s+foreign key \(user_id\) references auth\.users\(id\) on delete set null/);
    expect(s).toContain("alter table public.payment_invoices alter column user_id drop not null;");
    expect(s).toContain("alter table public.payment_refunds enable row level security;");
    expect(s).toContain("revoke all on table public.payment_refunds from public, anon, authenticated;");
    expect(s).not.toMatch(/drop table|delete from|truncate/i);
    // the ledger itself was already built to survive deletion, unlinked
    expect(read("docs/sql/tokens_p2_ledger.sql")).toMatch(/references auth\.users\s*\(id\) on delete set null/);
  });
});

describe("inactivity clean-up never erases paid value; ledger kept 8 years", () => {
  it("bought / converted / family tokens or old credits ⇒ keep; only free/gift ⇒ may go; unknown ⇒ keep", async () => {
    expect(await holdsPaidValue(fakeDb({ balances: [{ kind: "bought", balance: 5 }] }).db, "u")).toBe(true);
    expect(await holdsPaidValue(fakeDb({ balances: [{ kind: "converted", balance: 1 }] }).db, "u")).toBe(true);
    expect(await holdsPaidValue(fakeDb({ balances: [{ kind: "family", balance: 2 }] }).db, "u")).toBe(true);
    expect(await holdsPaidValue(fakeDb({ balances: [{ kind: "gift", balance: 60 }], credits: 0 }).db, "u")).toBe(false);
    expect(await holdsPaidValue(fakeDb({ balances: [], credits: 12 }).db, "u")).toBe(true);
    expect(await holdsPaidValue(fakeDb({ balances: "fail" }).db, "u")).toBe(true);
    expect(await holdsPaidValue(fakeDb({ balances: [], creditsError: true }).db, "u")).toBe(true);
  });
  it("removes only UNLINKED ledger lines older than 8 years", async () => {
    const now = new Date("2035-03-01T00:00:00Z");
    expect(ledgerKeepCutoff(now).toISOString()).toBe("2027-03-01T00:00:00.000Z");
    const f = fakeDb({ deleted: 3 });
    expect(await purgeOldUnlinkedLedger(f.db, now)).toBe(3);
    expect(f.calls).toContainEqual({ table: "token_ledger", op: "is", args: ["user_id", null] });
    expect(f.calls).toContainEqual({ table: "token_ledger", op: "lt", args: ["created_at", "2027-03-01T00:00:00.000Z"] });
  });
  it("the retention job filters candidates and removes old ledger lines only when enforcing", () => {
    const s = read("src/app/api/cron/data-retention/route.ts");
    expect(s).toContain("holdsPaidValue(admin, c.user_id)");
    expect(s).toMatch(/if \(retentionEnforcing\(\)\) \{\s*const n = await purgeOldUnlinkedLedger\(admin\);/);
  });
});

describe("invoices without GST", () => {
  it("no GST line or 'including GST' on invoices (the firm is not GST-registered)", () => {
    for (const p of ["src/lib/imotara/invoiceUtils.ts", "src/lib/imotara/manualInvoice.ts"]) {
      const code = read(p).split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
      expect(code).not.toMatch(/\bGST\b/);
      expect(code).not.toMatch(/including (all )?tax/i);
    }
  });
});
