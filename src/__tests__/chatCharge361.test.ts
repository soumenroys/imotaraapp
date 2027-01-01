// #361 Phase 3 step 18: chat replies past the free ones cost tokens, charged once per message AFTER the
// reply arrives; crisis free; old answer shape kept; switch off ⇒ nothing changes.
import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chargeReply, chatReplyPrice, claimReplyTokens, _resetChatPriceMemo } from "@/lib/imotara/chatCharge";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const rpcDb = (res: { data?: unknown; error?: unknown; throws?: boolean }) => {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  return {
    calls,
    db: {
      rpc: async (fn: string, args: Record<string, unknown>) => {
        calls.push({ fn, args });
        if (res.throws) throw new Error("down");
        return { data: res.data ?? null, error: res.error ?? null };
      },
    },
  };
};
const args = { userId: "u1", messageId: "m-12345678", mode: "reply" as const, freeLimit: 6, sinceIso: "2027-01-31T18:30:00.000Z", platform: "web", emotion: "sad" };

describe("helpers", () => {
  it("claim passes every argument and accepts only known answers", async () => {
    const f = rpcDb({ data: "needs_tokens" });
    expect(await claimReplyTokens(f.db, { ...args, price: 6 })).toBe("needs_tokens");
    expect(f.calls[0]).toEqual({
      fn: "imotara_claim_reply_tokens",
      args: { p_user: "u1", p_message_id: "m-12345678", p_mode: "reply", p_free_limit: 6, p_since: "2027-01-31T18:30:00.000Z", p_price: 6, p_platform: "web", p_emotion: "sad" },
    });
    for (const d of ["already", "uncapped", "free", "limit"]) expect(await claimReplyTokens(rpcDb({ data: d }).db, { ...args, price: 6 })).toBe(d);
    expect(await claimReplyTokens(rpcDb({ data: "token" }).db, { ...args, price: 6 })).toBeNull();
    expect(await claimReplyTokens(rpcDb({ error: { m: 1 } }).db, { ...args, price: 6 })).toBeNull();
    expect(await claimReplyTokens(rpcDb({ throws: true }).db, { ...args, price: 6 })).toBeNull();
    const z = rpcDb({ data: "free" });
    expect(await claimReplyTokens(z.db, { ...args, price: 0 })).toBeNull();
    expect(z.calls).toEqual([]);
  });
  it("charge passes every argument; failures ⇒ null", async () => {
    const f = rpcDb({ data: "spent" });
    expect(await chargeReply(f.db, { userId: "u1", messageId: "m-12345678", mode: "reply", price: 6, platform: "ios", emotion: "calm" })).toBe("spent");
    expect(f.calls[0]).toEqual({ fn: "imotara_charge_reply", args: { p_user: "u1", p_message_id: "m-12345678", p_mode: "reply", p_price: 6, p_platform: "ios", p_emotion: "calm" } });
    expect(await chargeReply(rpcDb({ data: "insufficient" }).db, { userId: "u1", messageId: null, mode: "fallback", price: 6 })).toBe("insufficient");
    expect(await chargeReply(rpcDb({ error: { m: 1 } }).db, { userId: "u1", messageId: null, mode: "reply", price: 6 })).toBeNull();
    expect(await chargeReply(rpcDb({ data: "spent" }).db, { userId: "u1", messageId: null, mode: "reply", price: -1 })).toBeNull();
  });
  describe("price", () => {
    beforeEach(() => _resetChatPriceMemo());
    it("comes from the price list (admin can change it), read at most once a minute", async () => {
      let reads = 0;
      const db = {
        from: () => {
          reads++;
          const c: Record<string, unknown> = {};
          c.select = () => c;
          c.eq = () => c;
          c.maybeSingle = async () => ({ data: { value: { prices: { chatReply: 7 } } } });
          return c;
        },
      };
      expect(await chatReplyPrice(db as never, 1000)).toBe(7);
      expect(await chatReplyPrice(db as never, 30_000)).toBe(7);
      expect(reads).toBe(1);
    });
  });
});

describe("chat-reply wiring", () => {
  const s = read("src/app/api/chat-reply/route.ts");
  it("switch off ⇒ no price read, no token claim (the Phase 1 claim exactly as before)", () => {
    expect(s).toContain("const tokensOn = tokensEnabled();");
    expect(s).toContain("const chatPrice = tokensOn ? await chatReplyPrice(quotaAdmin as never) : 0;");
    expect(s).toContain("const useTokenClaim = tokensOn && chatPrice > 0;");
  });
  it("crisis turns stay uncapped (no daily limit ⇒ never charged)", () => {
    expect(s).toContain("const capped = isFree && !trialActive && !isCrisisAdjacent;");
    expect(s).toContain("const paidCap = !capped && !isCrisisAdjacent && tokensEnabled()");
    expect(s).toContain("const freeLimit = capped ? dailyLimit : paidCap;");
  });
  it("not enough tokens ⇒ the old limit answer, unchanged shape", () => {
    const i = s.indexOf('if (tokenOutcome === "limit") {');
    expect(i).toBeGreaterThan(0);
    expect(s.slice(i, i + 700)).toContain('{ text: "", meta: { from: "quota_exceeded", reason: "daily_limit", used: usageCount, limit: dailyLimit } }');
  });
  it("charged only after a REAL reply: registered before the stream, resolved with the final text; JSON path after formatting", () => {
    expect(s).toContain('if (tokenOutcome === "needs_tokens") pendingCharge = { price: chatPrice };');
    expect(s).toContain("if (pendingCharge) chargeAfterReply(new Promise<string>((r) => { resolveChargeText = r; }));");
    expect(s.indexOf("if (pendingCharge) chargeAfterReply(")).toBeLessThan(s.indexOf("const readable = new ReadableStream({"));
    expect(s).toContain("resolveChargeText(finalStreamed);");
    expect(s).toContain("if (!text.trim()) return;");
    // JSON path: after the placeholder filter (a filtered reply is never charged), right before the success answer
    const filtered = s.indexOf('reason: "filtered-placeholder-reply"');
    const charged = s.indexOf("chargeAfterReply(Promise.resolve(finalText));");
    const success = s.indexOf("// Normal successful path (same response shape)");
    expect(filtered).toBeGreaterThan(0);
    expect(charged).toBeGreaterThan(filtered);
    expect(success).toBeGreaterThan(charged);
    // once per request: the pending charge is cleared when taken
    expect(s).toMatch(/const price = pendingCharge\.price;\s*pendingCharge = null;/);
  });
  it("the charge never takes the reply back — a failed charge is only logged", () => {
    expect(s).toContain('if (o !== "spent" && o !== "already") console.warn(`[/api/chat-reply] reply not charged');
  });
});

describe("respond (fallback) wiring", () => {
  const s = read("src/app/api/respond/route.ts");
  it("same message id, fallback mode, charged only with a real reply after it is made", () => {
    expect(s).toMatch(/await claimReplyTokens\(quotaAdmin as never, \{\s*userId: quotaUserId,\s*messageId: msgId,\s*mode: "fallback",/);
    expect(s).toContain('if (tokenOutcome === "needs_tokens") pendingCharge = { price: chatPrice, messageId: msgId };');
    expect(s).toContain("if (pendingCharge && quotaUserId && paidReplyText) {");
    expect(s).toMatch(/mode: "fallback", price: charge\.price/);
  });
});

describe("database functions", () => {
  const sql = read("docs/sql/tokens_p3_chat_charge.sql");
  const fn = (name: string) => {
    const i = sql.indexOf(`create or replace function public.${name}(`);
    return sql.slice(i, sql.indexOf("$$;", i));
  };
  it("claim: only chat replies count toward the free ones; personal tokens only; nothing recorded for a paid reply yet", () => {
    const f = fn("imotara_claim_reply_tokens");
    expect(f).toContain("where user_id = p_user and created_at >= p_since and event_type = 'chat_reply';");
    expect(f).not.toContain("astro_ask");
    expect(f).toContain("kind in ('free', 'gift', 'converted', 'bought')");
    const paid = f.slice(f.indexOf("if v_have >= p_price then"));
    expect(paid).not.toContain("insert into");
    expect(f).toContain("pg_advisory_xact_lock(hashtextextended('imotara_claim_reply:' || p_user::text, 0))");
  });
  it("charge: once per message, personal tokens only, always writes the usage row (J10)", () => {
    const f = fn("imotara_charge_reply");
    expect(f).toMatch(/if v_id is not null and exists \(\s*select 1 from public\.usage_events where user_id = p_user and message_id = v_id\s*\) then\s*return 'already';/);
    expect(f).toContain("public.imotara_token_spend(p_user, p_price, 'chat_reply', v_id, array['free', 'gift', 'converted', 'bought'])");
    expect(f).toContain("insert into public.usage_events (user_id, event_type, emotion, platform, message_id)");
    expect(f.indexOf("pg_advisory_xact_lock")).toBeLessThan(f.indexOf("imotara_token_spend"));
  });
  it("closed to the public key; additive", () => {
    expect(sql).toContain("revoke all on function public.imotara_claim_reply_tokens(uuid, text, text, integer, timestamptz, integer, text, text) from public, anon, authenticated;");
    expect(sql).toContain("revoke all on function public.imotara_charge_reply(uuid, text, text, integer, text, text) from public, anon, authenticated;");
    expect(sql).not.toMatch(/alter table|drop |create table/i);
  });
});
