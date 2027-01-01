// #361 Phase 3 step 21: family calls in tokens — one token balance per link, 1 / 2 / 3 tokens a minute
// (chat / audio / video) locked at the start, OLD rupees spent first, "≈ N minutes", a 2-minute warning,
// the server ends the call at 0, and on unlink each buyer gets back what is left of theirs.
// Switch off ⇒ every call is billed in rupees exactly as before.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  familyMinutesLeftAll, familyMinutesView, FAMILY_WARN_MINUTES, chargeFamilyTokens, returnFamilyTokens,
  grantFamilyTokens, familyTokenRate, _resetFamilyRateMemo,
} from "@/lib/connect/familyTokens";
import { lowBalanceText, tokenMinutesFrom } from "@/components/connect/FamilyCallView";
import { DEFAULT_TOKEN_PRICES } from "@/lib/imotara/tokenPrices";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("prices", () => {
  it("1 / 2 / 3 tokens a minute by default", () => {
    expect(DEFAULT_TOKEN_PRICES.familyChatPerMinute).toBe(1);
    expect(DEFAULT_TOKEN_PRICES.familyAudioPerMinute).toBe(2);
    expect(DEFAULT_TOKEN_PRICES.familyVideoPerMinute).toBe(3);
  });
  it("reads the admin price list; a bad stored number falls back to the default", async () => {
    _resetFamilyRateMemo();
    const db = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { value: { prices: { familyAudioPerMinute: 4, familyVideoPerMinute: 0 } } }, error: null }) }) }) }) };
    expect(await familyTokenRate(db as never, "audio", 1)).toBe(4);
    expect(await familyTokenRate(db as never, "video", 2)).toBe(3);
    expect(await familyTokenRate(db as never, "chat", 3)).toBe(1);
    _resetFamilyRateMemo();
  });
});

describe("≈ N minutes and the warning", () => {
  it("rupees first, then tokens, rounded down", () => {
    expect(familyMinutesLeftAll(0, 150, 10, 2)).toBe(5);
    expect(familyMinutesLeftAll(300, 150, 10, 2)).toBe(7);      // 2 rupee minutes + 5 token minutes
    expect(familyMinutesLeftAll(75, 150, 1, 2)).toBe(1);        // ½ + ½
    expect(familyMinutesLeftAll(0, 150, 1, 2)).toBe(0);
    expect(familyMinutesLeftAll(0, 150, 9, null)).toBe(0);      // a rupee-only call
    expect(familyMinutesLeftAll(-5, 150, -3, 2)).toBe(0);
  });
  it("warns at 2 minutes or fewer", () => {
    expect(FAMILY_WARN_MINUTES).toBe(2);
    expect(familyMinutesView(3)).toEqual({ minutesLeft: 3, warn: false });
    expect(familyMinutesView(2)).toEqual({ minutesLeft: 2, warn: true });
    expect(familyMinutesView(0.7)).toEqual({ minutesLeft: 0, warn: true });
  });
  it("call screen text says tokens in token mode, money otherwise", () => {
    expect(lowBalanceText(2, true, true)).toBe("The family balance has about 2 minutes left. The call ends when it runs out — you can add tokens on the Family tab.");
    expect(lowBalanceText(1, false, true)).toContain("your family member can add tokens.");
    expect(lowBalanceText(2, true)).toBe("The shared balance has about 2 minutes left. The call ends when it runs out — you can add money on the Family tab.");
  });
  it("the screen reads the server's minutes only when both fields are there", () => {
    expect(tokenMinutesFrom({ minutesLeft: 4, warn: false, rateTokensMin: 2 })).toEqual({ minutesLeft: 4, warn: false, rateTokensMin: 2 });
    expect(tokenMinutesFrom({ minutesLeft: 4 })).toBeNull();
    expect(tokenMinutesFrom({ balancePaise: 100 })).toBeNull();
    expect(tokenMinutesFrom(null)).toBeNull();
  });
});

describe("helpers never guess", () => {
  const fail = { rpc: async () => ({ data: null, error: { message: "missing" } }) };
  const boom = { rpc: async () => { throw new Error("net"); } };
  it("a failed charge / return / grant is null", async () => {
    expect(await chargeFamilyTokens(fail as never, "c", 60)).toBeNull();
    expect(await chargeFamilyTokens(boom as never, "c", 60)).toBeNull();
    expect(await returnFamilyTokens(fail as never, "l")).toBeNull();
    expect(await grantFamilyTokens(fail as never, { linkId: "l", buyerId: "b", amount: 100, reason: "bought" })).toBeNull();
    expect(await grantFamilyTokens(fail as never, { linkId: "l", buyerId: "b", amount: 0, reason: "bought" })).toBeNull();
  });
  it("reads the charge row", async () => {
    const db = { rpc: async () => ({ data: [{ ok: false, seconds_billed: 30, charged_paise: 0, charged_tokens: 1, balance_paise: 0, tokens_left: 0 }], error: null }) };
    expect(await chargeFamilyTokens(db as never, "c", 60)).toEqual({ ok: false, secondsBilled: 30, chargedPaise: 0, chargedTokens: 1, balancePaise: 0, tokensLeft: 0 });
  });
});

describe("the database step (docs/sql/tokens_p3_family.sql)", () => {
  const sql = read("docs/sql/tokens_p3_family.sql");
  it("additive and closed to the public key", () => {
    const code = sql.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
    expect(code).not.toMatch(/\bdrop\b|\bdelete from\b|\btruncate\b|\bupdate public\.family_token_ledger\b/i);
    expect(sql).toContain("enable row level security");
    for (const fn of ["imotara_family_token_balance(uuid)", "imotara_family_token_grant(uuid,uuid,integer,text,text,jsonb)",
      "imotara_family_charge_tokens(uuid,integer)", "imotara_family_token_refund(uuid,uuid,text)", "imotara_family_tokens_return(uuid)"]) {
      expect(sql).toContain(`revoke all on function public.${fn} from public, anon, authenticated;`);
      expect(sql).toContain(`grant execute on function public.${fn} to service_role;`);
    }
    expect(sql).not.toMatch(/create or replace function public\.connect_family_charge/);   // the old one is untouched
  });
  it("old rupees first, then tokens rounded over the WHOLE call, never below 0", () => {
    const rupee = sql.indexOf("-- a) The old rupee balance first");
    const tok = sql.indexOf("-- b) The rest from the link's tokens.");
    expect(rupee).toBeGreaterThan(0);
    expect(tok).toBeGreaterThan(rupee);
    expect(sql).toContain("ceil(v_call.rate_tokens_min * (v_call.token_seconds + v_rem) / 60.0)::integer - v_call.charged_tokens");
    expect(sql).toContain("v_ok := false;");
    expect(sql).toMatch(/rate_tokens_min is null then\s+return query select false/);
  });
  it("one call at a time per link; tokens taken from the buyer who added first", () => {
    expect(sql.match(/imotara_family_tokens:' \|\| /g)?.length).toBeGreaterThanOrEqual(4);
    expect(sql).toContain("order by min(l.created_at)");
  });
  it("unlink returns each buyer's tokens with the payment's own ref (a later store refund still finds them)", () => {
    const ret = sql.slice(sql.indexOf("create or replace function public.imotara_family_tokens_return"));
    expect(ret).toContain("status in ('pending','accepted')");           // only an ended link
    expect(ret).toContain("order by l.created_at desc");                  // newest payment first
    expect(ret).toContain("perform public.imotara_token_grant(b.buyer_id, v_take,");
    expect(ret).toContain("'family_return', g.ref");
  });
  it("grants only into an accepted link by one of its two people", () => {
    expect(sql).toMatch(/status = 'accepted'\s+and \(elder_id = p_buyer or relative_id = p_buyer\)/);
  });
});

describe("wiring", () => {
  const calls = read("src/lib/connect/familyCalls.ts");
  const start = read("src/app/api/connect/family/calls/route.ts");
  const one = read("src/app/api/connect/family/calls/[id]/route.ts");
  const tick = read("src/app/api/connect/family/calls/[id]/tick/route.ts");
  const fam = read("src/app/api/connect/family/route.ts");
  it("token columns are read only while the switch is on", () => {
    expect(calls).toContain('return tokensEnabled() ? CALL_COLS + ", rate_tokens_min, token_seconds, charged_tokens" : CALL_COLS;');
    for (const f of [calls, start, fam, read("src/app/api/cron/connect-orphans/route.ts")]) expect(f).not.toContain(".select(CALL_COLS)");
  });
  it("a token-mode call bills through the token step after the time claim; failure gives the time back", () => {
    const claim = calls.indexOf("const claimedAt = new Date(now).toISOString();");
    const branch = calls.indexOf("if (call.rate_tokens_min) {", claim);
    expect(branch).toBeGreaterThan(claim);
    const body = calls.slice(branch, branch + 900);
    expect(body).toContain("chargeFamilyTokens(db, call.id, Math.min(seconds, 600))");
    expect(body).toContain('.update({ last_billed_at: call.last_billed_at ?? null })');
    expect(body).toContain("balanceOut: !t.ok");
  });
  it("start: token rate locked on the call; too little for one minute ⇒ 402 needs_tokens", () => {
    expect(start).toContain("rateTokens = await familyTokenRate(db, mode);");
    expect(start).toContain("familyMinutesLeftAll(paise, rate, tokens, rateTokens) < 1");
    expect(start).toContain('code: "needs_tokens" }, { status: 402 }');
    expect(start).toContain("...(rateTokens != null && { rate_tokens_min: rateTokens }),");
  });
  it("accept checks the same; GET and tick say ≈ N minutes + warn", () => {
    expect(one).toContain("if (!m || m.minutesLeft < 1) {");
    expect(one).toContain("minutesLeft: m.minutesLeft, warn: m.warn");
    expect(tick).toContain("minutesLeft: m.minutesLeft, warn: m.warn");
  });
  it("unlink: calls are billed first, then the tokens go back", () => {
    const end = fam.indexOf('await endFamilyCall(db, c, user.id, "link_not_live");');
    const ret = fam.indexOf("await returnFamilyTokens(db, linkId);");
    expect(end).toBeGreaterThan(0);
    expect(ret).toBeGreaterThan(end);
  });
  it("switch off ⇒ the old rupee checks stay", () => {
    expect(start).toContain("} else if ((await balanceOf(db, linkId)) < rate) {");
    expect(one).toContain("} else if ((await balanceOf(db, call.link_id)) < call.rate_paise_min) {");
  });
});
