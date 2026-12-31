// #361 Phase 2 step 17: old credits → tokens 1 for 1, reversible (owner decision 4).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { convertOldCredits, unconvertOldCredits } from "@/lib/imotara/tokenLedger";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const db = (res: { data?: unknown; error?: unknown; throws?: boolean }) => {
  const calls: unknown[] = [];
  return {
    calls,
    db: {
      rpc: async (fn: string, args: unknown) => {
        calls.push({ fn, args });
        if (res.throws) throw new Error("down");
        return { data: res.data ?? null, error: res.error ?? null };
      },
    } as never,
  };
};

describe("convert / reverse helpers", () => {
  it("call the right function and return the number of credits", async () => {
    const a = db({ data: 37 });
    expect(await convertOldCredits(a.db, "u1")).toBe(37);
    expect(a.calls).toEqual([{ fn: "imotara_convert_old_credits", args: { p_user: "u1" } }]);
    const b = db({ data: 12 });
    expect(await unconvertOldCredits(b.db, "u1")).toBe(12);
    expect(b.calls).toEqual([{ fn: "imotara_unconvert_old_credits", args: { p_user: "u1" } }]);
    expect(await convertOldCredits(db({ data: 0 }).db, "u1")).toBe(0);
  });
  it("any failure or odd answer ⇒ null (never a guessed number)", async () => {
    expect(await convertOldCredits(db({ error: { m: 1 } }).db, "u1")).toBeNull();
    expect(await convertOldCredits(db({ throws: true }).db, "u1")).toBeNull();
    expect(await convertOldCredits(db({ data: -3 }).db, "u1")).toBeNull();
    expect(await convertOldCredits(db({ data: "x" }).db, "u1")).toBeNull();
    expect(await unconvertOldCredits(db({ data: 1 }).db, "")).toBeNull();
  });
});

describe("wiring", () => {
  it("the status address converts only with the switch on (after its early return), before the balance read", () => {
    const s = read("src/app/api/tokens/status/route.ts");
    const off = s.indexOf("if (!enabled) return send(base);");
    const conv = s.indexOf("await convertOldCredits(admin, userId);");
    const bal = s.indexOf("await tokenBalances(admin, userId)");
    expect(off).toBeGreaterThan(0);
    expect(conv).toBeGreaterThan(off);
    expect(bal).toBeGreaterThan(conv);
  });
});

describe("database functions", () => {
  const s = read("docs/sql/tokens_p2_convert_credits.sql");
  const fn = (name: string) => {
    const i = s.indexOf(`create or replace function public.${name}(`);
    return s.slice(i, s.indexOf("$$;", i));
  };
  it("convert: 1 for 1, locked, old balance zeroed in the same step", () => {
    const f = fn("imotara_convert_old_credits");
    expect(f).toContain("pg_advisory_xact_lock(hashtextextended('imotara_tokens:' || p_user::text, 0))");
    expect(f).toContain("for update");
    expect(f).toContain("values (p_user, v_old, 'converted', 'old_credits'");
    expect(f).toContain("update public.licenses set token_balance = 0 where user_id = p_user;");
    expect(f).toMatch(/if v_old is null or v_old <= 0 then\s*return 0;/);
  });
  it("reverse: only what is still unspent goes back; spent stays spent", () => {
    const f = fn("imotara_unconvert_old_credits");
    expect(f).toContain("select coalesce(sum(delta), 0) into v_left from public.token_ledger");
    expect(f).toContain("where user_id = p_user and kind = 'converted';");
    expect(f).toMatch(/if v_left <= 0 then\s*return 0;/);
    expect(f).toContain("(p_user, -v_left, 'converted', 'old_credits_back'");
    expect(f).toContain("token_balance = coalesce(token_balance, 0) + v_left");
  });
  it("bulk run uses the same one-account step; all closed to the public key; no table change", () => {
    expect(fn("imotara_convert_all_old_credits")).toContain("v_got := public.imotara_convert_old_credits(r.user_id);");
    for (const sig of ["imotara_convert_old_credits(uuid)", "imotara_convert_all_old_credits()", "imotara_unconvert_old_credits(uuid)"]) {
      expect(s).toContain(`revoke all on function public.${sig} from public, anon, authenticated;`);
      expect(s).toContain(`grant execute on function public.${sig} to service_role;`);
    }
    expect(s).not.toMatch(/alter table|drop |create table/i);
  });
});
