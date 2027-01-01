// #361 step 24: a bought token pack goes into the token ledger as BOUGHT tokens keyed by the payment id
// (switch on), so a refund of that payment finds exactly those tokens. Switch off ⇒ the old credit grant.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { grantLicense, PRODUCT_CATALOG } from "@/lib/imotara/grantLicense";
import { ledgerPaymentRef } from "@/lib/imotara/tokenLedger";
import { getProductDescription } from "@/lib/imotara/invoiceUtils";

type Call = { fn: string; args: Record<string, unknown> };
function fakeDb(grantResult: unknown = "granted") {
  const calls: Call[] = [];
  const db = {
    rpc: (fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, args });
      const p = run(fn);
      return Object.assign(p, { single: () => p });
    },
  };
  function run(fn: string): Promise<{ data: unknown; error: unknown }> {
      return (async () => {
      if (fn === "imotara_token_grant") return { data: grantResult, error: null };
      if (fn === "imotara_token_balances") return { data: [{ kind: "bought", balance: 100 }, { kind: "gift", balance: 20 }], error: null };
      if (fn === "grant_license_atomic") return { data: { out_tier: "free", out_token_balance: 100, out_expires_at: null }, error: null };
      return { data: null, error: { message: "unknown" } };
      })();
  }
  return { db: db as never, calls };
}

describe("token pack → ledger", () => {
  beforeEach(() => vi.unstubAllEnvs());

  it("the Day-0 packs exist with the approved prices", () => {
    expect(PRODUCT_CATALOG.tokens_v2_100).toMatchObject({ tokens: 100, paise: 9_900 });
    expect(PRODUCT_CATALOG.tokens_v2_250).toMatchObject({ tokens: 250, paise: 24_900 });
    expect(PRODUCT_CATALOG.tokens_v2_600).toMatchObject({ tokens: 600, paise: 59_900 });
    expect(PRODUCT_CATALOG.tokens_v2_1800).toMatchObject({ tokens: 1800, paise: 179_900 });
    expect(getProductDescription("tokens_v2_1800")).toBe("Imotara Tokens · 1,800 tokens");
  });

  it("switch ON + payment id ⇒ bought tokens with that ref, no old credit grant", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    const { db, calls } = fakeDb();
    const r = await grantLicense("u1", "tokens_v2_250", db, "razorpay", null, "pay_ABC");
    expect(r).toMatchObject({ ok: true, tokenBalance: 120 });
    const g = calls.find((c) => c.fn === "imotara_token_grant")!;
    expect(g.args).toMatchObject({ p_user: "u1", p_amount: 250, p_kind: "bought", p_reason: "pack", p_ref: "pay_ABC" });
    expect(calls.some((c) => c.fn === "grant_license_atomic")).toBe(false);
  });

  it("the same payment twice ⇒ 'already', still ok (no double tokens)", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    const { db } = fakeDb("already");
    expect((await grantLicense("u1", "tokens_v2_100", db, "apple", null, "2000000123")).ok).toBe(true);
  });

  it("a failed ledger write is NOT a success (the store is told to retry)", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    const { db } = fakeDb(null);
    expect((await grantLicense("u1", "tokens_v2_100", db, "apple", null, "2000000123")).ok).toBe(false);
  });

  it("switch OFF ⇒ the old credit grant, exactly as before", async () => {
    const { db, calls } = fakeDb();
    await grantLicense("u1", "tokens_100", db, "razorpay", null, "pay_ABC");
    expect(calls.map((c) => c.fn)).toEqual(["grant_license_atomic"]);
  });

  it("a subscription never goes to the ledger", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    const { db, calls } = fakeDb();
    await grantLicense("u1", "plus_monthly", db, "razorpay", null, "pay_ABC");
    expect(calls.some((c) => c.fn === "imotara_token_grant")).toBe(false);
  });

  it("a long Play purchase token is kept as the same hash at grant and at refund", () => {
    const long = "x".repeat(500);
    const k = ledgerPaymentRef(long)!;
    expect(k).toMatch(/^h:[0-9a-f]{64}$/);
    expect(ledgerPaymentRef(` ${long} `)).toBe(k);
    expect(ledgerPaymentRef("pay_short")).toBe("pay_short");
    expect(ledgerPaymentRef("")).toBeNull();
  });
});
