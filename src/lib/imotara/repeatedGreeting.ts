// repeatedGreeting.ts — #370 (owner 31 Dec 2026, "Minimum"): the welcome-back greeting is added once.
// Before, every visit more than an hour later added the SAME greeting again when the person had not
// replied, and each copy started a new visit with its own software-notice line.

export const REENTRY_ID_PREFIX = "reentry-";

type Msg = { id?: string; role?: string; content?: string };

/** True when the chat already ends with an unanswered welcome-back greeting (or with this exact text). */
export function endsWithUnansweredGreeting(msgs: readonly Msg[], nextText: string): boolean {
  const last = msgs[msgs.length - 1];
  if (!last || last.role !== "assistant") return false;
  if (String(last.id ?? "").startsWith(REENTRY_ID_PREFIX)) return true;
  return (last.content ?? "").trim() === nextText.trim();
}

/** Older chats already hold stacked copies: show only the last of back-to-back identical replies. */
export function dropBackToBackRepeats<T extends Msg>(msgs: readonly T[]): T[] {
  return msgs.filter((m, i) => {
    const next = msgs[i + 1];
    return !(m.role === "assistant" && next?.role === "assistant" && (m.content ?? "").trim() !== "" && (next.content ?? "").trim() === (m.content ?? "").trim());
  });
}
