/**
 * #229 + #231 (10 Dec 2026): the per-reply timing line stays COUNTS ONLY and keeps its
 * old shape; it now also says whether the message was spoken, the short-reply stage,
 * and the reply length — so the live effect of short spoken openings can be read.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { formatReplyTimingLine, timedCheck } from "@/lib/imotara/replyTiming";

const t = { start: 1000, model: 1900, first: 2900, end: 3500 };

describe("reply timing line (#229/#231)", () => {
  it("keeps the old line exactly when nothing extra is given", () => {
    expect(formatReplyTimingLine("stream", t, { promptTokens: 67000, cachedTokens: 63360 })).toBe(
      "[chat-reply] timing path=stream before_model_ms=900 first_word_ms=1900 total_ms=2500 prompt_tokens=67000 cached_tokens=63360",
    );
  });

  it("adds spoken, stage and reply length as numbers/labels only", () => {
    const line = formatReplyTimingLine("stream", t, null, { spoken: true, stage: "short", replyChars: 194 });
    expect(line).toBe(
      "[chat-reply] timing path=stream before_model_ms=900 first_word_ms=1900 total_ms=2500 spoken=1 spoken_stage=short reply_chars=194",
    );
  });

  it("a typed message reads spoken=0 spoken_stage=none", () => {
    const line = formatReplyTimingLine("json", { ...t, first: 0 }, null, { spoken: false, stage: null, replyChars: 625 });
    expect(line).toBe("[chat-reply] timing path=json before_model_ms=900 total_ms=2500 spoken=0 spoken_stage=none reply_chars=625");
  });

  it("the route passes only flags and a length — never the reply text or the user", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
    const calls = src.match(/logReplyTiming\([^;]*\);/g) ?? [];
    expect(calls.length).toBe(2);
    for (const c of calls) {
      expect(c).toMatch(/replyChars: \(?[\w?.]+(?: \?\? "")?\)?\.length/);
      expect(c).not.toMatch(/lastUserMsg|userId|text:|streamed[,}]|email|name/);
    }
  });

  it("#231 A: adds per-check ms (rounded, never negative), leaves out checks that did not run", () => {
    const line = formatReplyTimingLine("stream", t, null, {
      spoken: false, stage: null, replyChars: 10,
      checks: { ratelimitMs: 201.4, authMs: 312, quotaMs: undefined, secondRoundMs: -3 },
    });
    expect(line).toBe(
      "[chat-reply] timing path=stream before_model_ms=900 first_word_ms=1900 total_ms=2500 spoken=0 spoken_stage=none reply_chars=10 ratelimit_ms=201 auth_ms=312 second_round_ms=0",
    );
    // no checks given ⇒ the #229 line is unchanged
    expect(formatReplyTimingLine("json", { ...t, first: 0 }, null, { spoken: false, stage: null, replyChars: 5, checks: {} }))
      .toBe("[chat-reply] timing path=json before_model_ms=900 total_ms=2500 spoken=0 spoken_stage=none reply_chars=5");
  });

  it("#231 A: timedCheck returns the SAME promise — resolve and reject both pass through untouched", async () => {
    let ms = -1;
    const ok = Promise.resolve(true);
    expect(timedCheck(ok, (m) => { ms = m; })).toBe(ok);
    expect(await ok).toBe(true);
    await Promise.resolve();
    expect(ms).toBeGreaterThanOrEqual(0);
    const err = new Error("db down");
    const bad = Promise.reject(err);
    bad.catch(() => {});
    let ms2 = -1;
    const same = timedCheck(bad, (m) => { ms2 = m; });
    expect(same).toBe(bad);
    await expect(same).rejects.toBe(err);
    await Promise.resolve();
    expect(ms2).toBeGreaterThanOrEqual(0);
  });

  it("#231 A: the route times rate limit, sign-in and quota, and passes only the numbers object", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
    expect(src).toMatch(/timedCheck\(checkPersistentIpRateLimit\(/);
    expect(src).toMatch(/checkMs\.authMs = ms/);
    expect(src).toMatch(/checkMs\.quotaMs = ms/);
    expect(src).toMatch(/checkMs\.secondRoundMs = Date\.now\(\) - tSecond/);
    const calls = src.match(/logReplyTiming\([^;]*\);/g) ?? [];
    for (const c of calls) expect(c).toMatch(/checks: checkMs(, shortTurn)?(, sw: swTags)? \}/);
  });

  it("#295: the line names the switches that shaped the reply — known names only, no words", async () => {
    const { formatReplyTimingLine, switchTags, SWITCH_TAGS } = await import("@/lib/imotara/replyTiming");
    const t = { start: 0, model: 10, first: 0, end: 50 };
    const tags = switchTags({ finish: true, round2: true, roman2: false, nonsense: true } as never);
    expect(tags).toEqual(["finish", "round2"]);
    const line = formatReplyTimingLine("json", t, null, { spoken: false, stage: null, replyChars: 9, sw: tags });
    expect(line).toMatch(/ sw=finish,round2$/);
    // nothing on ⇒ no sw field at all (old shape kept)
    expect(formatReplyTimingLine("json", t, null, { spoken: false, stage: null, replyChars: 9, sw: [] })).not.toMatch(/sw=/);
    for (const k of SWITCH_TAGS) expect(k).toMatch(/^[a-z0-9_]+$/);
  });

  it("#295: both route log calls pass the switch names", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
    const calls = src.match(/logReplyTiming\("(stream|json)"[^;]*\);/g) ?? [];
    expect(calls.length).toBe(2);
    for (const c of calls) expect(c).toMatch(/sw: swTags/);
  });
});
