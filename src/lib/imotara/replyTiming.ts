import type { SpokenStage } from "@/lib/imotara/spokenOpening";

/**
 * ⏱️ #231 + #229 (10 Dec 2026): the one line per reply that /api/chat-reply logs.
 * COUNTS ONLY — never the words, never who. #229 adds whether the message was spoken,
 * which short-reply stage applied, and the reply's length in characters, so the
 * live effect of short spoken openings can be read from the logs.
 */
export function formatReplyTimingLine(
  path: "stream" | "json",
  t: { start: number; model: number; first: number; end: number },
  usage?: { promptTokens: number; cachedTokens: number } | null,
  extra?: { spoken?: boolean; stage?: SpokenStage | null; replyChars?: number } | null,
): string {
  return (
    `[chat-reply] timing path=${path} before_model_ms=${t.model - t.start}` +
    (t.first ? ` first_word_ms=${t.first - t.start}` : "") +
    ` total_ms=${t.end - t.start}` +
    (usage ? ` prompt_tokens=${usage.promptTokens} cached_tokens=${usage.cachedTokens}` : "") +
    (extra
      ? ` spoken=${extra.spoken ? 1 : 0} spoken_stage=${extra.stage ?? "none"}` +
        (typeof extra.replyChars === "number" ? ` reply_chars=${extra.replyChars}` : "")
      : "")
  );
}
