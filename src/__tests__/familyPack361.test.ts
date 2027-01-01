// #361 step 24: a token pack bought into a family balance, and the "≈ N min" on the Family tab.
import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
vi.mock("server-only", () => ({}));
import { settleFamilyPack, familyPackInvoiceLabel, FAMILY_TOKENS_PURPOSE } from "@/lib/connect/familyTokens";
import { familyApproxMinutes, familyBalanceLine } from "@/lib/connect/familyTokenView";

function db(familyResult: unknown, ownResult: unknown = "granted") {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  return {
    calls,
    db: {
      rpc: async (fn: string, args: Record<string, unknown>) => {
        calls.push({ fn, args });
        if (fn === "imotara_family_token_grant") return { data: familyResult, error: null };
        if (fn === "imotara_token_grant") return { data: ownResult, error: null };
        return { data: null, error: { m: 1 } };
      },
    } as never,
  };
}
const A = { linkId: "11111111-1111-1111-1111-111111111111", userId: "u1", productId: "tokens_v2_250", paise: 24_900, paymentId: "pay_F1" };

describe("settleFamilyPack", () => {
  it("adds the pack to the link, keyed by the payment id", async () => {
    const { db: d, calls } = db("granted");
    expect(await settleFamilyPack(d, A)).toEqual({ ok: true, granted: true, tokens: 250, personal: false });
    expect(calls[0].args).toMatchObject({ p_link: A.linkId, p_buyer: "u1", p_amount: 250, p_reason: "bought", p_ref: "pay_F1" });
  });
  it("verify and webhook both run ⇒ the second adds nothing", async () => {
    const { db: d } = db("already");
    expect(await settleFamilyPack(d, A)).toMatchObject({ ok: true, granted: false });
  });
  it("amount must match the pack exactly; only token packs", async () => {
    expect(await settleFamilyPack(db("granted").db, { ...A, paise: 100 })).toEqual({ ok: false, reason: "amount_mismatch" });
    expect(await settleFamilyPack(db("granted").db, { ...A, productId: "plus_monthly" })).toEqual({ ok: false, reason: "bad_product" });
    expect(await settleFamilyPack(db("granted").db, { ...A, productId: "nope" })).toEqual({ ok: false, reason: "bad_product" });
  });
  it("link removed meanwhile ⇒ the tokens go to the buyer's own balance (same ref), never lost", async () => {
    const { db: d, calls } = db("no_link");
    expect(await settleFamilyPack(d, A)).toEqual({ ok: true, granted: true, tokens: 250, personal: true });
    expect(calls[1]).toMatchObject({ fn: "imotara_token_grant", args: { p_user: "u1", p_amount: 250, p_kind: "bought", p_reason: "pack", p_ref: "pay_F1" } });
  });
  it("a failed write is not a success (the webhook retries)", async () => {
    expect(await settleFamilyPack(db(null).db, A)).toEqual({ ok: false, reason: "failed" });
  });
  it("invoice label", () => {
    expect(familyPackInvoiceLabel("tokens_v2_1800")).toBe("Imotara Connect · Family tokens · 1,800 tokens");
    expect(FAMILY_TOKENS_PURPOSE).toBe("connect_family_tokens");
  });
});

describe("Family tab numbers (screen 7)", () => {
  it("older rupees used first, then tokens, each at its own rate", () => {
    // 90 tokens + ₹12.50; chat ₹0.50 & 1 token a minute ⇒ 25 + 90
    expect(familyApproxMinutes({ tokens: 90, ratePerMin: 1, balancePaise: 1250, pricePaisePerMin: 50 })).toBe(115);
    expect(familyApproxMinutes({ tokens: 90, ratePerMin: 3, balancePaise: 0, pricePaisePerMin: 200 })).toBe(30);
    expect(familyApproxMinutes({ tokens: 0, ratePerMin: 0, balancePaise: 0, pricePaisePerMin: 0 })).toBe(0);
    expect(familyBalanceLine(90, 1250)).toBe("Family balance: 90 tokens (+ ₹12.50 older balance, used first)");
    expect(familyBalanceLine(90, 0)).toBe("Family balance: 90 tokens");
  });
  it("routes: pack price from the catalogue, purpose checked on verify, webhook safety net", () => {
    const c = readFileSync("src/app/api/connect/family/topup/create/route.ts", "utf8");
    expect(c).toMatch(/tokensEnabled\(\) && \/\^tokens_v2_\\d\+\$\/\.test\(packId\)/);
    expect(c).toMatch(/const paise = pack \? pack\.paise : topUpPaise/);
    const v = readFileSync("src/app/api/connect/family/topup/verify/route.ts", "utf8");
    expect(v).toMatch(/notes\.purpose === FAMILY_TOKENS_PURPOSE/);
    const w = readFileSync("src/app/api/payments/razorpay/webhook/route.ts", "utf8");
    expect(w).toMatch(/purpose === FAMILY_TOKENS_PURPOSE/);
  });
});
