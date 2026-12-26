/**
 * #332 (owner OK 25 Dec 2026) — Connect payments, doctors and family gaps.
 * P7 has its own file (companionPresence332.test.ts).
 */

import { describe, it, expect, vi, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { refundablePayments, refundFamilyBalance, refundRecharge, providerRefund } from "@/lib/connect/refunds";
import { hasLicenceDocument, eligibilityRequired } from "@/lib/connect/doctors";
import { removePushToken, addPushToken } from "@/lib/connect/pushTokens";
import { boughtLabel } from "@/lib/connect/topUpReceipts";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

// ── a tiny fake database for the refund helpers ──────────────────────────────
type Row = Record<string, unknown>;
function fakeDb(state: { wallet: number; ledger: Row[]; recharges?: Row[]; balance?: number; sessions?: Row[] }) {
  const calls: { rpc: string; args: Row }[] = [];
  const q = (table: string) => {
    const filters: [string, unknown][] = [];
    let patch: Row | null = null;
    const rows = () => {
      if (table === "connect_family_ledger") return state.ledger;
      if (table === "connect_recharges") return state.recharges ?? [];
      if (table === "connect_family_wallet") return [{ balance_paise: state.wallet }];
      if (table === "connect_sessions") return state.sessions ?? [];
      return [];
    };
    // one link per test: the link_id filter is not modelled
    const match = () => rows().filter((r) => filters.every(([k, v]) => k === "link_id" || (Array.isArray(v) ? v.includes(r[k]) : r[k] === v)));
    const api: Record<string, unknown> = {
      select: () => api,
      eq: (k: string, v: unknown) => { filters.push([k, v]); return api; },
      in: (k: string, v: unknown[]) => { filters.push([k, v]); return api; },
      order: () => api,
      limit: () => api,
      update: (p: Row) => { patch = p; return api; },
      maybeSingle: async () => ({ data: match()[0] ?? null, error: null }),
      then: (res: (v: unknown) => void) => {
        if (patch) { const m = match(); m.forEach((r) => Object.assign(r, patch)); return res({ data: m.map((r) => ({ id: r.id })), error: null }); }
        return res({ data: match(), error: null });
      },
    };
    return api;
  };
  return {
    calls,
    from: q,
    rpc: async (name: string, args: Row) => {
      calls.push({ rpc: name, args });
      if (name === "get_session_balance") return { data: state.balance ?? 0, error: null };
      if (name === "connect_family_wallet_move") {
        const d = Number(args.p_delta_paise);
        if (state.wallet + d < 0) return { data: null, error: null };
        state.wallet += d;
        state.ledger.unshift({ reason: args.p_reason, delta_paise: d, ref_id: args.p_ref, user_id: args.p_user_id });
        return { data: state.wallet, error: null };
      }
      return { data: null, error: null };
    },
  } as never;
}

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
function stubProvider(okFor: (url: string) => boolean = () => true, failWith: 400 | 500 | "timeout" = 400) {
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_x");
  vi.stubEnv("RAZORPAY_KEY_SECRET", "s");
  const f = vi.fn(async (url: string, init?: RequestInit) => {
    if (okFor(url)) {
      const asked = JSON.parse(String(init?.body ?? "{}")) as { amount?: number };
      // No amount ⇒ the provider refunds the whole payment (here 9,999 paise).
      return new Response(JSON.stringify({ id: `rfnd_${Math.random().toString(36).slice(2, 8)}`, amount: asked.amount ?? 9999 }), { status: 200 });
    }
    if (failWith === "timeout") throw new Error("timeout");
    return failWith === 500
      ? new Response("upstream error", { status: 500 })
      : new Response(JSON.stringify({ error: { description: "refused" } }), { status: 400 });
  });
  vi.stubGlobal("fetch", f);
  return f;
}

describe("P11/F8 family balance refunds", () => {
  it("each payment gives back at most what it paid, newest first, net of earlier refunds", async () => {
    const db = fakeDb({ wallet: 0, ledger: [
      { reason: "refund", delta_paise: -2000, ref_id: "pay_B" },
      { reason: "top_up", delta_paise: 5000, ref_id: "pay_B", user_id: "u2" },
      { reason: "charge", delta_paise: -300, ref_id: "call1" },
      { reason: "top_up", delta_paise: 10000, ref_id: "pay_A", user_id: "u1" },
    ] });
    expect(await refundablePayments(db, "L")).toEqual([
      { paymentId: "pay_B", paise: 3000, userId: "u2" },
      { paymentId: "pay_A", paise: 10000, userId: "u1" },
    ]);
  });

  it("the whole balance goes back across payments; the balance ends at 0", async () => {
    const state = { wallet: 9000, ledger: [
      { reason: "top_up", delta_paise: 5000, ref_id: "pay_B", user_id: "u2" },
      { reason: "top_up", delta_paise: 10000, ref_id: "pay_A", user_id: "u1" },
    ] as Row[] };
    const f = stubProvider();
    const r = await refundFamilyBalance(fakeDb(state), "L", null, "link_removed");
    expect(r).toMatchObject({ ok: true, refundedPaise: 9000 });
    expect(state.wallet).toBe(0);
    const bodies = f.mock.calls.map((c) => [String(c[0]), JSON.parse(String((c[1] as RequestInit).body)).amount]);
    expect(bodies).toEqual([
      ["https://api.razorpay.com/v1/payments/pay_B/refund", 5000],
      ["https://api.razorpay.com/v1/payments/pay_A/refund", 4000],
    ]);
  });

  it("a refused refund puts the money back on the balance", async () => {
    const state = { wallet: 5000, ledger: [{ reason: "top_up", delta_paise: 5000, ref_id: "pay_A", user_id: "u1" }] as Row[] };
    stubProvider(() => false);
    const r = await refundFamilyBalance(fakeDb(state), "L", null, "admin");
    expect(r.ok).toBe(false);
    expect(state.wallet).toBe(5000);
    expect(state.ledger[0]).toMatchObject({ reason: "adjustment", delta_paise: 5000, ref_id: "pay_A" });
  });

  it("an unclear answer keeps the part off the balance (it may have been refunded)", async () => {
    const db = fakeDb({ wallet: 3000, ledger: [{ reason: "top_up", delta_paise: 3000, ref_id: "pay_A", user_id: "u1" }] });
    stubProvider(() => false, 500);
    const r = await refundFamilyBalance(db, "L", null, "test");
    expect(r.ok).toBe(false);
    const moves = (db as unknown as { calls: { rpc: string }[] }).calls.filter((c) => c.rpc === "connect_family_wallet_move");
    expect(moves.length).toBe(1); // taken off, never put back
  });

  it("nothing to refund under ₹1", async () => {
    const r = await refundFamilyBalance(fakeDb({ wallet: 50, ledger: [] }), "L", null, "x");
    expect(r).toMatchObject({ ok: false });
  });
});

describe("P11 companion-minute refunds", () => {
  const base = { id: "r1", user_id: "u", consultant_id: "c", status: "completed", razorpay_payment_id: "pay_X", amount: 100, amount_inr: 100, minutes_credited: 10 };

  it("refused once some minutes were used", async () => {
    const recharges = [{ ...base }];
    stubProvider();
    const r = await refundRecharge(fakeDb({ wallet: 0, ledger: [], recharges, balance: 4 }), "r1");
    expect(r.ok).toBe(false);
    expect(recharges[0].status).toBe("completed");
  });

  it("all unused ⇒ refunded in full; a refusal from the provider undoes the claim", async () => {
    const recharges = [{ ...base }];
    stubProvider();
    // the provider's own amount for the whole payment, never our rounding of it
    expect(await refundRecharge(fakeDb({ wallet: 0, ledger: [], recharges, balance: 10 }), "r1")).toMatchObject({ ok: true, refundedPaise: 9999 });
    expect(recharges[0].status).toBe("refunded");

    const again = [{ ...base }];
    stubProvider(() => false);
    expect((await refundRecharge(fakeDb({ wallet: 0, ledger: [], recharges: again, balance: 10 }), "r1")).ok).toBe(false);
    expect(again[0].status).toBe("completed");
  });

  it("an unclear answer (timeout / server error) keeps the claim — never refunds twice", async () => {
    for (const how of [500, "timeout"] as const) {
      const recharges = [{ ...base }];
      stubProvider(() => false, how);
      const r = await refundRecharge(fakeDb({ wallet: 0, ledger: [], recharges, balance: 10 }), "r1");
      expect(r.ok).toBe(false);
      expect(recharges[0].status).toBe("refunded");
    }
  });

  it("refused while a session with that companion is waiting or running", async () => {
    const recharges = [{ ...base }];
    const f = stubProvider();
    const r = await refundRecharge(fakeDb({ wallet: 0, ledger: [], recharges, balance: 10, sessions: [{ id: "s1", user_id: "u", consultant_id: "c", status: "active" }] }), "r1");
    expect(r.ok).toBe(false);
    expect(recharges[0].status).toBe("completed");
    expect(f).not.toHaveBeenCalled();
  });

  it("the provider is never asked for a bad payment id or under ₹1", async () => {
    const f = stubProvider();
    expect((await providerRefund("not-a-payment", 500, {})).ok).toBe(false);
    expect((await providerRefund("pay_A", 50, {})).ok).toBe(false);
    expect(f).not.toHaveBeenCalled();
  });

  it("the refund tool is owner-only", () => {
    const r = read("src/app/api/admin/connect/purchase-refund/route.ts");
    expect(r.match(/await requireOwner\(req\)/g)?.length).toBe(2);
  });
});

describe("P10 receipts", () => {
  const webhook = read("src/app/api/payments/razorpay/webhook/route.ts");
  it("the webhook sends the receipt for a recharge it completed, and for a family top-up", () => {
    expect(webhook).toMatch(/markedRows && markedRows\.length > 0\)[\s\S]{0,400}finishRechargeReceipt/);
    expect(webhook).toMatch(/if \(r\.credited\)[\s\S]{0,300}finishFamilyTopUpReceipt/);
  });
  it("both verify routes use the same shared step", () => {
    expect(read("src/app/api/connect/wallet/recharge/verify/route.ts")).toMatch(/finishRechargeReceipt\(/);
    expect(read("src/app/api/connect/family/topup/verify/route.ts")).toMatch(/if \(r\.credited\)[\s\S]{0,300}after\(\(\) => finishFamilyTopUpReceipt/);
  });
  it("what was bought reads as people say it", () => {
    expect(boughtLabel({ bought_mode: "video", bought_minutes: 5 })).toBe("5 min video call");
    expect(boughtLabel(null)).toBeNull();
  });
});

describe("P12", () => {
  it("a: an abandoned checkout is released (not blocked 30–60 min), a double tap still is", () => {
    const r = read("src/app/api/connect/wallet/recharge/create/route.ts");
    expect(r).toMatch(/insertError\?\.code === "23505"[\s\S]{0,300}\.update\(\{ status: "failed" \}\)[\s\S]{0,300}Date\.now\(\) - 15_000/);
  });
  it("b: settling claims the ledger row and adds the money in one database step", () => {
    const c = read("src/lib/connect/creditConsultant.ts");
    expect(c).toMatch(/rpc\("connect_settle_earning"/);
    const sql = read("docs/sql/connect_v56_payments_family_fixes.sql");
    expect(sql).toMatch(/where session_id = p_session_id and status = 'pending'\s+returning/);
    expect(sql).toMatch(/revoke all on function public\.connect_settle_earning\(uuid\) from public, anon, authenticated/);
  });
  it("b: the pre-v56 fallback claims the row before crediting", () => {
    const c = read("src/lib/connect/creditConsultant.ts");
    const i = c.indexOf('.eq("status", "pending")');
    expect(i).toBeGreaterThan(0);
    expect(i).toBeLessThan(c.indexOf('rpc("increment_wallet_earnings"'));
  });
  it("c: the server refuses a first tick in the first 55 s", () => {
    expect(read("src/app/api/connect/sessions/[id]/tick/route.ts")).toMatch(/Date\.parse\(session\.started_at as string\) < 55_000/);
  });
});

describe("D2 / F7 documents and doctors", () => {
  it("the licence document must be the person's own upload", () => {
    expect(hasLicenceDocument({ eligibility: { path: "u1/lic.pdf" } }, "u1")).toBe(true);
    expect(hasLicenceDocument({ eligibility: { path: "u2/lic.pdf" } }, "u1")).toBe(false);
    expect(hasLicenceDocument({ selfie: { path: "u1/a.jpg" } }, "u1")).toBe(false);
    expect(hasLicenceDocument(null, "u1")).toBe(false);
  });
  it("one rule: eligibility required unless family-only", () => {
    expect(eligibilityRequired(false)).toBe(true);
    expect(eligibilityRequired(true)).toBe(false);
    const reg = read("src/app/api/connect/consultant/register/route.ts");
    expect(reg).toMatch(/!hasLicenceDocument\(body\.verification_docs, user\.id\)[\s\S]{0,120}LICENCE_DOCUMENT_MISSING/);
    expect(reg).toMatch(/eligibilityRequired\(familyOnly\) && !hasLicenceDocument\(verification_docs, user\.id\)/);
    expect(read("src/app/connect/register/page.tsx")).toMatch(/eligibilityRequired\(familyOnly\) \? \["eligibility"\]/);
  });
  it("admin can set licence details / the doctor role, with the sign-up rules", () => {
    const r = read("src/app/api/admin/connect/[id]/route.ts");
    expect(r).toMatch(/validateDoctorFields\(\{ \.\.\.lic, doctor_terms_agreed: lic\.doctor_terms_confirmed === true \}\)/);
    expect(r).toMatch(/visibility === "family_only"[\s\S]{0,120}can't be a doctor/);
    expect(r).toMatch(/hasLicenceDocument\(cur\.verification_docs/);
  });
});

describe("F4 / F6 / F1 family", () => {
  it("F4: a new request pushes + emails the person asked; the sent text is honest", () => {
    expect(read("src/app/api/connect/family/route.ts")).toMatch(/if \(notify\) after\(\(\) => notifyFamilyRequest\(db, \{ elderId: eid, relativeId: user\.id \}\)/);
    // one notice per pair a day
    expect(read("src/app/api/connect/family/route.ts")).toMatch(/24 \* 3600_000[\s\S]{0,80}const notify = \(recent \?\? 0\) === 0/);
    expect(read("src/components/connect/FamilyTab.tsx")).toMatch(/No account yet\? Ask them to sign up with this email/);
  });
  it("F6: a device's push address can be removed", () => {
    const list = addPushToken(["ExpoPushToken[b]"], "ExpoPushToken[a]");
    expect(removePushToken(list, "ExpoPushToken[a]")).toEqual(["ExpoPushToken[b]"]);
    expect(read("src/app/api/connect/user/push-token/route.ts")).toMatch(/export async function DELETE/);
  });
  it("F1: the calls list tells the app whether to keep asking, and who is calling", () => {
    const r = read("src/app/api/connect/family/calls/route.ts");
    expect(r).toMatch(/get\("ring"\) === "1"/);
    expect(r).toMatch(/fromName: names\.get\(c\.caller_id\)/);
  });
  it("F8 (owner 26 Dec: admin decides each time): removing a link never refunds by itself; the admin sees it", () => {
    expect(read("src/app/api/connect/family/route.ts")).not.toMatch(/refundFamilyBalance\(/);
    expect(read("src/app/api/admin/connect/purchase-refund/route.ts")).toMatch(/get\("pending"\) === "1"/);
    expect(read("src/app/admin/_components/ConnectRefunds.tsx")).toContain("purchase-refund?pending=1");
    expect(read("src/components/connect/FamilyTab.tsx")).toMatch(/stays safe\. Our team will review it/);
  });
});

describe("P12b earnings are never lost when the ledger row is missing", () => {
  // A small fake: the ledger row may be absent; v56's function settles it.
  function creditDb(opts: { v56: boolean; row: boolean; rewriteFails?: boolean }) {
    const st = { row: opts.row ? { status: "pending" } as Row | null : null, wallet: 0, credited: null as number | null };
    const from = (table: string) => {
      let patch: Row | null = null;
      const api: Record<string, unknown> = {
        upsert: async () => {
          if (table === "connect_earnings_ledger") {
            if (opts.rewriteFails) return { error: { message: "db down" } };
            if (!st.row) st.row = { status: "pending" };
          }
          return { error: null };
        },
        update: (p: Row) => { patch = p; return api; },
        select: () => api, eq: () => api, is: () => api,
        maybeSingle: async () => ({ data: st.row, error: null }),
        then: (res: (v: unknown) => void) => {
          if (table === "connect_earnings_ledger" && patch) {
            const hit = st.row && st.row.status === "pending" && patch.status === "settled";
            if (hit) st.row!.status = "settled";
            return res({ data: hit ? [{ session_id: "s" }] : [], error: null });
          }
          if (table === "connect_sessions" && patch) st.credited = Number(patch.consultant_credited);
          return res({ data: [], error: null });
        },
      };
      return api;
    };
    const rpc = async (name: string, args: Row) => {
      if (name === "connect_settle_earning") {
        if (!opts.v56) return { data: null, error: { code: "PGRST202", message: "Could not find the function" } };
        if (!st.row) return { data: "missing", error: null };
        if (st.row.status !== "pending") return { data: "already", error: null };
        st.row.status = "settled"; st.wallet += 8; return { data: "credited", error: null };
      }
      if (name === "increment_wallet_earnings") { st.wallet += Number(args.p_amount); return { data: null, error: null }; }
      return { data: null, error: null };
    };
    return { db: { from, rpc } as never, st };
  }
  const args = { sessionId: "s", consultantId: "c", consultantUserId: "cu", earnings: 8, logTag: "[t]" };

  it("v56: a missing row is written again and credited", async () => {
    const { attemptCredit } = await import("@/lib/connect/creditConsultant");
    const { db, st } = creditDb({ v56: true, row: false });
    expect(await attemptCredit(db, args)).toEqual({ settled: true });
    expect(st.wallet).toBe(8);
    expect(st.row?.status).toBe("settled");
  });

  it("before v56: the same — and never 'settled' with nothing credited", async () => {
    const { attemptCredit } = await import("@/lib/connect/creditConsultant");
    const { db, st } = creditDb({ v56: false, row: false });
    expect(await attemptCredit(db, args)).toEqual({ settled: true });
    expect(st.wallet).toBe(8);
    const down = creditDb({ v56: false, row: false, rewriteFails: true });
    expect(await attemptCredit(down.db, args)).toEqual({ settled: false });
    expect(down.st.wallet).toBe(0);
  });

  it("an already-settled row is not credited twice", async () => {
    const { attemptCredit } = await import("@/lib/connect/creditConsultant");
    const { db, st } = creditDb({ v56: false, row: true });
    await attemptCredit(db, args);
    expect(await attemptCredit(db, args)).toEqual({ settled: true });
    expect(st.wallet).toBe(8);
  });
});
