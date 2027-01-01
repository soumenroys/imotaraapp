import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { claimReply, cleanMessageId, mustAwaitClaim, CLAIM_MARGIN } from "@/lib/imotara/claimReply";
import { newMessageId } from "@/lib/imotara/messageId";

// #361 tokens, Phase 1 step 5: one ID per message + charging two quick messages can't beat.
const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");

describe("cleanMessageId", () => {
  it("keeps a client-made id", () => {
    expect(cleanMessageId("3f2a9c1e-7b4d-4e8a-9c2f-1a2b3c4d5e6f")).toBe("3f2a9c1e-7b4d-4e8a-9c2f-1a2b3c4d5e6f");
    expect(cleanMessageId("  m-lq2x9-abc123def  ")).toBe("m-lq2x9-abc123def");
  });
  it("refuses anything else (old apps send none ⇒ null)", () => {
    for (const bad of [undefined, null, 42, "", "short", "x".repeat(101), "has space inside", "drop;table", "<script>"]) {
      expect(cleanMessageId(bad)).toBeNull();
    }
  });
  it("newMessageId always passes", () => {
    for (let i = 0; i < 20; i++) expect(cleanMessageId(newMessageId())).not.toBeNull();
    expect(newMessageId()).not.toBe(newMessageId());
  });
});

describe("mustAwaitClaim", () => {
  it("waits only near or past the limit", () => {
    expect(mustAwaitClaim(null, 500)).toBe(false); // uncapped
    expect(mustAwaitClaim(20, 0)).toBe(false);
    expect(mustAwaitClaim(20, 20 - CLAIM_MARGIN - 1)).toBe(false);
    expect(mustAwaitClaim(20, 20 - CLAIM_MARGIN)).toBe(true);
    expect(mustAwaitClaim(20, 19)).toBe(true);
    expect(mustAwaitClaim(20, 25)).toBe(true);
    expect(mustAwaitClaim(6, 3)).toBe(true); // ready for the 6-a-day plan
  });
});

describe("claimReply", () => {
  const args = { userId: "u1", messageId: "msg-12345678", mode: "reply" as const, freeLimit: 20, sinceIso: "2026-12-31T00:00:00.000Z", platform: "web", emotion: "sad" };
  it("passes every argument to the database function", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: "free", error: null });
    expect(await claimReply({ rpc }, args)).toBe("free");
    expect(rpc).toHaveBeenCalledWith("imotara_claim_reply", {
      p_user: "u1", p_message_id: "msg-12345678", p_mode: "reply", p_free_limit: 20,
      p_since: "2026-12-31T00:00:00.000Z", p_platform: "web", p_emotion: "sad",
    });
  });
  it("answers each outcome", async () => {
    for (const o of ["already", "uncapped", "free", "token", "limit"]) {
      expect(await claimReply({ rpc: async () => ({ data: o, error: null }) }, args)).toBe(o);
    }
  });
  it("answers null (⇒ old behaviour) when the function is missing, errors, throws or answers nonsense", async () => {
    expect(await claimReply({ rpc: async () => ({ data: null, error: { code: "PGRST202" } }) }, args)).toBeNull();
    expect(await claimReply({ rpc: async () => { throw new Error("network"); } }, args)).toBeNull();
    expect(await claimReply({ rpc: async () => ({ data: "maybe", error: null }) }, args)).toBeNull();
  });
});

describe("the database step", () => {
  const sql = read("docs/sql/tokens_p1_claim_reply.sql");
  it("locks per person and checks 'already charged' first", () => {
    expect(sql).toMatch(/pg_advisory_xact_lock\(hashtextextended\('imotara_claim_reply:' \|\| p_user::text, 0\)\)/);
    expect(sql.indexOf("pg_advisory_xact_lock")).toBeLessThan(sql.indexOf("return 'already'"));
    expect(sql.indexOf("return 'already'")).toBeLessThan(sql.indexOf("count(*) filter"));
  });
  it("one charge per person per message", () => {
    expect(sql).toMatch(/create unique index if not exists usage_events_user_message_uidx\s+on public\.usage_events \(user_id, message_id\)\s+where message_id is not null/);
  });
  it("counts exactly like sharedQuota: chat replies + 3 × stars answers (never the fallback marker)", () => {
    expect(sql).toMatch(/count\(\*\) filter \(where event_type = 'chat_reply'\)\s+\+ 3 \* count\(\*\) filter \(where event_type = 'astro_ask'\)/);
    expect(sql).toMatch(/event_type in \('chat_reply', 'astro_ask'\)/);
    expect(read("src/lib/astro/sharedQuota.ts")).toMatch(/STARS_ANSWER_COST = 3/);
  });
  it("deducts a credit in one statement, never below 0", () => {
    expect(sql).toMatch(/set token_balance = token_balance - 1\s+where user_id = p_user\s+and token_balance > 0\s+returning/);
  });
  it("the fallback route never counts a reply under the limit (as today)", () => {
    const freeBranch = sql.slice(sql.indexOf("if v_units < p_free_limit"), sql.indexOf("return 'free'"));
    expect(freeBranch).toMatch(/if p_mode = 'reply' then/);
  });
  it("is closed to the public key (Postgres grants PUBLIC by default)", () => {
    expect(sql).toMatch(/revoke all on function public\.imotara_claim_reply\([^)]*\) from public;/);
    expect(sql).toMatch(/revoke all on function public\.imotara_claim_reply\([^)]*\) from anon, authenticated;/);
    expect(sql).toMatch(/grant execute on function public\.imotara_claim_reply\([^)]*\) to service_role;/);
    expect(sql).toMatch(/security definer\s+set search_path = public/);
  });
});

describe("wiring", () => {
  const chat = read("src/app/api/chat-reply/route.ts");
  const respond = read("src/app/api/respond/route.ts");
  const web = read("src/lib/imotara/respondRemote.ts");
  it("chat-reply claims in 'reply' mode, waits near the limit, and keeps the old path if the claim fails", () => {
    expect(chat).toMatch(/mode: "reply"/);
    // #361 step 18: with the tokens switch on the token claim goes first; null ⇒ this same Phase 1 claim.
    expect(chat).toMatch(/if \(mustAwaitClaim\(claimArgs\.freeLimit, usageCount\)\) \{\s+if \(useTokenClaim\) tokenOutcome = await claimReplyTokens\([^\n]*\n(\s+\/\/[^\n]*\n)?\s+if \(tokenOutcome === null\) claimOutcome = await claimReply\(/);
    expect(chat).toMatch(/const useTokenClaim = tokensOn && chatPrice > 0;/);
    expect(chat).toMatch(/const chatPrice = tokensOn \? await chatReplyPrice\(/);
    expect(chat).toMatch(/if \(o === null\) insertLegacyUsageEvent\(\);/);
    expect(chat).toMatch(/\} else if \(!usageRecorded && isFree && !trialActive && !isCrisisAdjacent && usageCount >= dailyLimit\) \{/);
    expect(chat).toMatch(/if \(authedUserId && !usageRecorded\) insertLegacyUsageEvent\(\);/);
  });
  it("chat-reply's limit answer keeps the exact old shape (old app versions read it)", () => {
    expect(chat).toMatch(/\{ text: "", meta: \{ from: "quota_exceeded", reason: "daily_limit", used: usageCount, limit: dailyLimit \} \}/);
  });
  it("respond claims in 'fallback' mode past the limit and keeps its old answer shape", () => {
    expect(respond).toMatch(/mode: "fallback"/);
    expect(respond).toMatch(/\{ message: "", meta: \{ from: "quota_exceeded", reason: "daily_limit", limit: dailyLimit \} \}/);
    expect(respond).toMatch(/if \(tokenOutcome === null && claimOutcome === null && \(count \?\? 0\) >= dailyLimit\) \{/);
    expect(respond).toMatch(/const claimOutcome = tokenOutcome === null && \(count \?\? 0\) >= dailyLimit/);
  });
  it("the website sends ONE id to both chat-reply and the respond fallback", () => {
    expect(web).toMatch(/const messageId = newMessageId\(\);/);
    expect((web.match(/\bmessageId,/g) ?? []).length).toBe(2);
  });
});
