// #361 Phase 2 step 13: the token ledger — wrapper behaviour + the SQL's safety rules.
// The SQL's own behaviour (all-or-nothing spend, no double charge, refund only bought) is proven
// LIVE on an internal account after the owner-approved apply (scratch ledgerproof.mjs).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { grantTokens, spendTokens, refundTokens, tokenBalances, DEFAULT_SPEND_ORDER } from "@/lib/imotara/tokenLedger";

const U = "11111111-2222-4333-8444-555555555555";
function db(answer: unknown, opts: { error?: boolean; throws?: boolean } = {}) {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  return {
    calls,
    client: {
      rpc: async (fn: string, args: Record<string, unknown>) => {
        calls.push({ fn, args });
        if (opts.throws) throw new Error("network");
        return opts.error ? { data: null, error: { message: "missing" } } : { data: answer, error: null };
      },
    } as never,
  };
}

describe("tokenLedger wrappers", () => {
  it("spend: default order is free first, bought last; ref trimmed", async () => {
    const d = db("spent");
    expect(await spendTokens(d.client, { userId: U, amount: 6, reason: "reply", ref: "  m-1  " })).toBe("spent");
    expect(d.calls[0]).toEqual({ fn: "imotara_token_spend", args: { p_user: U, p_amount: 6, p_reason: "reply", p_ref: "m-1", p_order: [...DEFAULT_SPEND_ORDER] } });
    expect(DEFAULT_SPEND_ORDER[0]).toBe("free");
    expect(DEFAULT_SPEND_ORDER[DEFAULT_SPEND_ORDER.length - 1]).toBe("bought");
  });
  it("spend: insufficient / already pass through", async () => {
    expect(await spendTokens(db("insufficient").client, { userId: U, amount: 6, reason: "reply" })).toBe("insufficient");
    expect(await spendTokens(db("already").client, { userId: U, amount: 6, reason: "reply", ref: "m" })).toBe("already");
  });
  it("⛔ bad input never reaches the database", async () => {
    const d = db("spent");
    expect(await spendTokens(d.client, { userId: U, amount: 0, reason: "reply" })).toBeNull();
    expect(await spendTokens(d.client, { userId: U, amount: 2.5, reason: "reply" })).toBeNull();
    expect(await spendTokens(d.client, { userId: U, amount: 6, reason: "Reply!" })).toBeNull();
    expect(await spendTokens(d.client, { userId: U, amount: 6, reason: "reply", order: ["cash" as never] })).toBeNull();
    expect(await grantTokens(d.client, { userId: U, amount: -5, kind: "gift", reason: "welcome" })).toBeNull();
    expect(await grantTokens(d.client, { userId: U, amount: 5, kind: "money" as never, reason: "welcome" })).toBeNull();
    expect(await refundTokens(d.client, { userId: U, paymentRef: "  " })).toBeNull();
    expect(d.calls).toEqual([]);
  });
  it("⛔ missing function / error / throw / odd answer ⇒ null, never a guess", async () => {
    expect(await spendTokens(db(null, { error: true }).client, { userId: U, amount: 6, reason: "reply" })).toBeNull();
    expect(await grantTokens(db(null, { throws: true }).client, { userId: U, amount: 60, kind: "gift", reason: "welcome" })).toBeNull();
    expect(await refundTokens(db("ok").client, { userId: U, paymentRef: "pay_1" })).toBeNull();
    expect(await tokenBalances(db(null, { error: true }).client, U)).toBeNull();
    expect(await tokenBalances(db([{ kind: "cash", balance: 5 }]).client, U)).toBeNull();
  });
  it("grant + refund pass the right arguments", async () => {
    const g = db("granted");
    expect(await grantTokens(g.client, { userId: U, amount: 500, kind: "bought", reason: "purchase", ref: "GPA.1" })).toBe("granted");
    expect(g.calls[0].args).toMatchObject({ p_amount: 500, p_kind: "bought", p_reason: "purchase", p_ref: "GPA.1" });
    const r = db("refunded");
    expect(await refundTokens(r.client, { userId: U, paymentRef: "GPA.1" })).toBe("refunded");
    expect(r.calls[0].args).toEqual({ p_user: U, p_payment_ref: "GPA.1", p_reason: "refund" });
  });
  it("balances add up by kind", async () => {
    expect(await tokenBalances(db([{ kind: "gift", balance: 54 }, { kind: "bought", balance: 500 }]).client, U))
      .toEqual({ gift: 54, bought: 500, total: 554 });
    expect(await tokenBalances(db([]).client, U)).toEqual({ total: 0 });
  });
});

describe("tokens_p2_ledger.sql safety rules", () => {
  const sql = readFileSync(join(process.cwd(), "docs/sql/tokens_p2_ledger.sql"), "utf8");
  it("closed to the public key: RLS on, table + every function revoked, service_role only", () => {
    expect(sql).toMatch(/alter table public\.token_ledger enable row level security;/);
    expect(sql).toMatch(/revoke all on table public\.token_ledger from public, anon, authenticated;/);
    for (const fn of ["imotara_token_balances", "imotara_token_grant", "imotara_token_spend", "imotara_token_refund"]) {
      expect(sql).toMatch(new RegExp(`revoke all on function public\\.${fn}\\([^)]*\\) from public, anon, authenticated;`));
      expect(sql).toMatch(new RegExp(`grant execute on function public\\.${fn}\\([^)]*\\) to service_role;`));
    }
    expect(sql).not.toMatch(/create policy/i);
  });
  it("every write takes the same per-person lock", () => {
    expect((sql.match(/pg_advisory_xact_lock\(hashtextextended\('imotara_tokens:' \|\| p_user::text, 0\)\)/g) ?? []).length).toBe(3);
  });
  it("spend is all-or-nothing and never charges one message twice", () => {
    expect(sql).toMatch(/if v_total < p_amount then\s+return 'insufficient';/);
    expect(sql).toMatch(/create unique index if not exists token_ledger_once_uidx/);
    expect(sql).toMatch(/return 'already';/);
  });
  it("refund takes back only bought tokens, never below what is left", () => {
    expect(sql).toMatch(/v_take := least\(v_granted, greatest\(v_bought, 0\)\);/);
    expect(sql).toMatch(/kind = 'bought' and ref = v_ref and delta > 0/);
  });
  it("additive only: no existing table is altered or dropped", () => {
    const body = sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
    expect(body).not.toMatch(/alter table public\.(licenses|usage_events|payment_licenses)/);
    expect(body).not.toMatch(/\bdrop\b/i);
    expect(body).not.toMatch(/\bupdate\s+public\./i);
  });
});
