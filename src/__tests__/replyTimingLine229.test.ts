/**
 * #229 + #231 (10 Dec 2026): the per-reply timing line stays COUNTS ONLY and keeps its
 * old shape; it now also says whether the message was spoken, the short-reply stage,
 * and the reply length — so the live effect of short spoken openings can be read.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { formatReplyTimingLine } from "@/lib/imotara/replyTiming";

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
});
