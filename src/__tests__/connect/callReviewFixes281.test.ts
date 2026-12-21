/**
 * #281 pre-test review fixes (22 Dec 2026). Locks:
 *  • v47: every call and billing column is locked against browser writes
 *  • a missing companion price can never be booked or bought as ₹0
 *  • the companion card offers only call types that have a price
 *  • a call link without a price falls back to chat on the booking page
 *  • a passing read error is retried; the per-minute tick refuses rather
 *    than billing a call as chat
 */
import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { getSessionPriceTerms } from "@/lib/connect/money";
import { parseCallRate } from "@/lib/connect/callPricing";

const read = (p: string) => readFileSync(p, "utf8");

describe("v47 column lock", () => {
  const sql = read("docs/sql/connect_v47_lock_call_and_billing_columns.sql");
  const body = sql.slice(sql.indexOf("create or replace function"), sql.indexOf("$$;"));
  const mustLock = [
    // kept from v43
    "status", "amount_charged", "platform_fee", "consultant_credited", "rating", "translation_enabled",
    "rate_per_min", "user_lang", "consultant_lang",
    // call columns
    "mode", "mode_rate_per_min", "call_charge_per_min", "call_room_id", "call_identity_companion", "call_identity_client",
    // billing / identity
    "user_id", "consultant_id", "currency_code", "base_rate_per_min", "started_at", "ended_at", "last_tick_at",
    "minutes_used", "credit_minutes_used", "translated_minutes",
  ];
  it.each(mustLock)("locks %s", (col) => {
    expect(body).toMatch(new RegExp(`new\\.${col} is distinct from old\\.${col}`));
  });
  it("still lets our server (BYPASSRLS) write everything", () => {
    expect(body).toMatch(/rolbypassrls[\s\S]*return new;/);
  });
});

describe("no ₹0 call price", () => {
  it("a missing or zero price is not a price", () => {
    expect(parseCallRate(null)).toBeNull();
    expect(parseCallRate(undefined)).toBeNull();
    expect(parseCallRate(0)).toBeNull();
    expect(parseCallRate(15)).toBe(15);
  });
  it("booking and buying both use parseCallRate (not Number())", () => {
    for (const p of ["src/app/api/connect/sessions/route.ts", "src/app/api/connect/wallet/recharge/create/route.ts"]) {
      const src = read(p);
      expect(src).toMatch(/parseCallRate\((mode|buyMode) === "video"/);
      expect(src).not.toMatch(/Number\((mode|buyMode) === "video" \? consultant\.rate_per_min_video/);
    }
  });
  it("the card shows call buttons from call_modes (priced), not session_types", () => {
    const card = read("src/components/connect/ConsultantCard.tsx");
    expect(card).toMatch(/consultant\.call_modes \?\? \[\]\)\.includes\(m\)/);
    const list = read("src/app/api/connect/consultants/route.ts");
    expect(list).toMatch(/c\.call_modes = \[\]/);
    expect(list).toMatch(/callsEnabled\(\) && consultants\.length > 0/);
  });
  it("a call link without a price falls back to chat", () => {
    const page = read("src/app/connect/session/new/page.tsx");
    expect(page).toMatch(/if \(isCall && !callPrices\?\.\[mode as "audio" \| "video"\]\) \{\s*setMode\("chat"\)/);
  });
});

describe("price terms read", () => {
  function sb(results: Array<{ data: unknown; error: { code?: string; message: string } | null }>) {
    let i = 0;
    const select = vi.fn(() => ({
      eq: () => ({ maybeSingle: async () => results[Math.min(i++, results.length - 1)] }),
    }));
    const from = vi.fn((table: string) => {
      if (table === "connect_sessions") return { select };
      // fee + terms lookups: nothing stored ⇒ defaults
      return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) };
    });
    return { client: { from } as never, select };
  }
  const video = { data: { mode: "video", mode_rate_per_min: 15, call_charge_per_min: 1.12 }, error: null };
  const boom = { data: null, error: { code: "08006", message: "connection reset" } };

  it("a passing error is retried and the call is billed as a call", async () => {
    const { client, select } = sb([boom, video]);
    const t = await getSessionPriceTerms(client, "s1", "c1");
    expect(t.mode).toBe("video");
    expect(t.callCharge).toBeCloseTo(1.12, 4);
    expect(select).toHaveBeenCalledTimes(2);
  });
  it("strict (the tick) refuses instead of billing as chat", async () => {
    const { client } = sb([boom, boom, boom]);
    await expect(getSessionPriceTerms(client, "s1", "c1", { strict: true })).rejects.toThrow();
  });
  it("a missing column (v46 not run) is chat, no retry", async () => {
    const { client, select } = sb([{ data: null, error: { code: "42703", message: "column does not exist" } }]);
    const t = await getSessionPriceTerms(client, "s1", "c1", { strict: true });
    expect(t.mode).toBe("chat");
    expect(select).toHaveBeenCalledTimes(1);
  });
});
