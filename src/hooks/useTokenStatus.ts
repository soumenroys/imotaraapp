"use client";
// #361 step 24: the chat's view of /api/tokens/status. Switch off (production today) ⇒ enabled:false and
// every token line / card stays hidden — the chat looks exactly as before. Re-read (debounced) whenever
// refreshKey changes, e.g. after a reply, so the count under the box stays right.
import { useEffect, useState } from "react";

export type TokenStatus = {
  enabled: boolean;
  signedIn?: boolean;
  guest?: boolean;
  /** The welcome tokens: given now / given before / not (guest, not due, or unknown). */
  welcome?: "granted" | "already" | null;
  paid?: boolean;
  unlimitedToday?: boolean;
  freeRepliesLeft?: number | null;
  dailyFreeReplies?: number | null;
  balances?: { total: number } | null;
  prices?: Record<string, number>;
};

export function useTokenStatus(refreshKey: unknown, delayMs = 1200): TokenStatus | null {
  const [s, setS] = useState<TokenStatus | null>(null);
  useEffect(() => {
    let cancelled = false;
    const t = setTimeout(() => {
      fetch("/api/tokens/status", { credentials: "same-origin", cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => { if (!cancelled && j && typeof j.enabled === "boolean") setS(j as TokenStatus); })
        .catch(() => { /* keep the last answer */ });
    }, s === null ? 0 : delayMs);
    return () => { cancelled = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);
  return s;
}

/** What the quiet line under the chat box says (mock-up screens 2 and 3). null ⇒ show nothing. */
export type TokenLine = { text: string; amber: boolean; action: "buy" | "sign_in" | null; actionLabel: string };

export function tokenChatLine(s: TokenStatus | null): TokenLine | null {
  if (!s?.enabled) return null;
  const reply = s.prices?.chatReply ?? 6;
  if (!s.signedIn || s.guest) {
    const welcome = s.prices?.welcomeTokens ?? 60;
    const free = s.freeRepliesLeft != null && s.dailyFreeReplies != null ? `Free today: ${s.freeRepliesLeft} of ${s.dailyFreeReplies} left` : "";
    return { text: free, amber: false, action: "sign_in", actionLabel: `Sign in for ${welcome} welcome tokens` };
  }
  if (s.unlimitedToday) return null;
  const total = s.balances?.total;
  if (total == null || s.freeRepliesLeft == null || s.dailyFreeReplies == null) return null;
  if (s.freeRepliesLeft === 0 && total < 30) {
    const n = Math.floor(total / reply);
    return { text: `Free replies used today · ${total} tokens — about ${n} ${n === 1 ? "reply" : "replies"} left`, amber: true, action: "buy", actionLabel: "Buy" };
  }
  return {
    text: `Free today: ${s.freeRepliesLeft} of ${s.dailyFreeReplies} left · ${total.toLocaleString("en-IN")} tokens · after that a reply uses ${reply}`,
    amber: false,
    action: "buy",
    actionLabel: "Buy",
  };
}

/** Mock-up screen 1: which welcome card to show once (null ⇒ none). Seen-flags are kept by the page. */
export function welcomeCardKind(s: TokenStatus | null, seen: { welcome: boolean; guest: boolean }): "welcome" | "guest" | null {
  if (!s?.enabled) return null;
  if (s.signedIn && !s.guest && (s.welcome === "granted" || s.welcome === "already") && !seen.welcome) return "welcome";
  if ((!s.signedIn || s.guest) && !seen.guest) return "guest";
  return null;
}
