// #361 Phase 3 step 22: the organisation token pool — 500 per seat a month (admin price list), pro-rata
// for seats added mid-month, unused tokens roll over; members past their 12 free replies a day pay
// personal free/gift/converted → the pool → their own bought tokens. Paid extras stay personal.
// Switch off ⇒ the daily job does nothing.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_TOKEN_PRICES, pricesFrom } from "@/lib/imotara/tokenPrices";
import { accrueOrgTokens, orgPoolBalance, grantOrgTokens } from "@/lib/imotara/orgTokens";
import { GROUPS } from "@/app/admin/_components/TokenPrices";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const sql = read("docs/sql/tokens_p3_org_pool.sql");

describe("price", () => {
  it("500 per seat a month; the admin can change it", () => {
    expect(DEFAULT_TOKEN_PRICES.orgTokensPerSeatMonth).toBe(500);
    expect(pricesFrom({ orgTokensPerSeatMonth: 300 }).orgTokensPerSeatMonth).toBe(300);
    expect(GROUPS.flatMap((g) => g.rows.flatMap((r) => r.keys))).toContain("orgTokensPerSeatMonth");
  });
});

describe("helpers never guess", () => {
  const fail = { rpc: async () => ({ data: null, error: { message: "x" } }) };
  it("failures are null", async () => {
    expect(await accrueOrgTokens(fail as never, 500)).toBeNull();
    expect(await accrueOrgTokens(fail as never, 0)).toBeNull();
    expect(await orgPoolBalance(fail as never, "o")).toBeNull();
    expect(await grantOrgTokens(fail as never, { orgId: "o", amount: 10, reason: "gift" })).toBeNull();
  });
  it("reads the job's rows", async () => {
    const db = { rpc: async (_f: string, a: Record<string, unknown>) => ({ data: [{ org_id: "o1", granted: 1500, seats: 3, a }], error: null }) };
    expect(await accrueOrgTokens(db as never, 500, new Date("2027-02-01T00:00:00Z"))).toEqual([{ orgId: "o1", granted: 1500, seats: 3 }]);
  });
});

describe("the database step (docs/sql/tokens_p3_org_pool.sql)", () => {
  it("closed to the public key; only the two chat functions are replaced, same arguments", () => {
    const fns = ["imotara_org_seat_of(uuid)", "imotara_org_pool_balance(uuid)", "imotara_org_token_grant(uuid,integer,text,text,jsonb)",
      "imotara_org_tokens_accrue(integer,timestamptz)", "imotara_claim_reply_tokens(uuid, text, text, integer, timestamptz, integer, text, text)",
      "imotara_charge_reply(uuid, text, text, integer, text, text)"];
    for (const fn of fns) {
      expect(sql).toContain(`revoke all on function public.${fn} from public, anon, authenticated;`);
      expect(sql).toContain(`grant execute on function public.${fn} to service_role;`);
    }
    const code = sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
    expect(code).not.toMatch(/\bdrop\b|\bdelete from\b|\btruncate\b|alter table public\.(?!org_token_ledger)/i);
    expect(sql).toContain("enable row level security");
  });
  it("month in India time, pro-rata for the days left, once per month + seat count", () => {
    expect(sql).toContain("p_now at time zone 'Asia/Kolkata'");
    expect(sql).toContain("round(p_per_seat::numeric * v_add * v_left / v_days)::integer");
    expect(sql).toContain("'month:' || v_month || ':' || o.seats_purchased");
    expect(sql).toContain("v_add := o.seats_purchased - coalesce(v_prev, 0);");
    expect(sql).toMatch(/g\.status = 'active' and g\.seats_purchased > 0\s+and \(g\.expires_at is null or g\.expires_at > p_now\)/);
  });
  it("chat order: free → gift → converted → pool → bought, all or nothing", () => {
    const charge = sql.slice(sql.indexOf("create or replace function public.imotara_charge_reply("));
    const a = charge.indexOf("array['free', 'gift', 'converted']");
    const b = charge.indexOf("insert into public.org_token_ledger (org_id, user_id, delta, reason, ref)");
    const c = charge.indexOf("values (p_user, -v_take, 'bought', 'chat_reply', v_id);");
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
    expect(charge).toContain("if v_mine + v_pool >= p_price then");
    // the usage row every other job reads is still written (J10)
    expect(charge).toContain("case when p_mode = 'reply' then 'chat_reply' else 'fallback_token' end");
  });
  it("lock order: claim → person → pool", () => {
    const charge = sql.slice(sql.indexOf("create or replace function public.imotara_charge_reply("));
    const i1 = charge.indexOf("'imotara_claim_reply:'"), i2 = charge.indexOf("'imotara_tokens:'"), i3 = charge.indexOf("'imotara_org_tokens:'");
    expect(i1).toBeGreaterThan(0);
    expect(i2).toBeGreaterThan(i1);
    expect(i3).toBeGreaterThan(i2);
  });
  it("a seat = active membership of an active, unexpired organisation", () => {
    expect(sql).toMatch(/om\.status = 'active'\s+and o\.status = 'active' and \(o\.expires_at is null or o\.expires_at > now\(\)\)/);
  });
  it("paid extras stay personal (steps 18–20 untouched)", () => {
    expect(read("src/lib/imotara/voiceCharge.ts")).toContain("never family or organisation money");
  });
});

describe("the daily job", () => {
  const route = read("src/app/api/cron/org-tokens/route.ts");
  it("secret first, does nothing with the switch off, reads the admin price", () => {
    expect(route.indexOf("secret !== CRON_SECRET")).toBeLessThan(route.indexOf("tokensEnabled()"));
    expect(route).toContain('if (!tokensEnabled()) return NextResponse.json({ ok: true, skipped: "tokens switch off" });');
    expect(route).toContain("orgTokensPerSeatMonth");
  });
  it("scheduled just after midnight India time", () => {
    const v = JSON.parse(read("vercel.json")) as { crons: { path: string; schedule: string }[] };
    expect(v.crons.find((c) => c.path === "/api/cron/org-tokens")?.schedule).toBe("35 18 * * *");
  });
});
