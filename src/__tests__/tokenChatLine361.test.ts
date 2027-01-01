import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { tokenChatLine } from "@/hooks/useTokenStatus";

const base = { enabled: true, signedIn: true, guest: false, freeRepliesLeft: 4, dailyFreeReplies: 6, balances: { total: 60 }, prices: { chatReply: 6, welcomeTokens: 60 } };

describe("#361 step 24 chat line (mock-up screens 2–3)", () => {
  it("switch off ⇒ nothing (chat unchanged)", () => {
    expect(tokenChatLine(null)).toBeNull();
    expect(tokenChatLine({ enabled: false })).toBeNull();
  });
  it("quiet line", () => {
    expect(tokenChatLine(base)).toEqual({ text: "Free today: 4 of 6 left · 60 tokens · after that a reply uses 6", amber: false, action: "buy", actionLabel: "Buy" });
  });
  it("paid from Day 30: 9 of 12", () => {
    expect(tokenChatLine({ ...base, paid: true, freeRepliesLeft: 9, dailyFreeReplies: 12, balances: { total: 40 } })?.text)
      .toBe("Free today: 9 of 12 left · 40 tokens · after that a reply uses 6");
  });
  it("amber only when free used AND under 30 tokens", () => {
    expect(tokenChatLine({ ...base, freeRepliesLeft: 0, balances: { total: 24 } })).toEqual({ text: "Free replies used today · 24 tokens — about 4 replies left", amber: true, action: "buy", actionLabel: "Buy" });
    expect(tokenChatLine({ ...base, freeRepliesLeft: 0, balances: { total: 30 } })?.amber).toBe(false);
    expect(tokenChatLine({ ...base, freeRepliesLeft: 1, balances: { total: 5 } })?.amber).toBe(false);
    expect(tokenChatLine({ ...base, freeRepliesLeft: 0, balances: { total: 6 } })?.text).toMatch(/about 1 reply left$/);
  });
  it("guest / signed out ⇒ sign in for welcome tokens, never Buy", () => {
    expect(tokenChatLine({ ...base, guest: true })).toMatchObject({ text: "Free today: 4 of 6 left", action: "sign_in", actionLabel: "Sign in for 60 welcome tokens" });
    expect(tokenChatLine({ enabled: true, signedIn: false, prices: {} })).toMatchObject({ text: "", action: "sign_in" });
  });
  it("Plus before Day 30 (no daily limit) ⇒ nothing; unknown numbers ⇒ nothing (never a made-up 0)", () => {
    expect(tokenChatLine({ ...base, unlimitedToday: true })).toBeNull();
    expect(tokenChatLine({ ...base, balances: null })).toBeNull();
  });
  it("chat page: the tokens card keeps the crisis line and never says Plus", () => {
    const src = readFileSync("src/app/chat/page.tsx", "utf8");
    const start = src.indexOf('data-testid="tokens-out-card"');
    expect(start).toBeGreaterThan(0);
    const card = src.slice(start, src.indexOf("tokT.seeCrisisLines", start) + 40);
    expect(card).toMatch(/findahelpline\.com/);
    expect(card).toMatch(/tokT\.outBody/);
    expect(readFileSync("src/lib/lang/pageText/tokens/en.json", "utf8")).toMatch(/replies made on this device stay free/);
    expect(card).not.toMatch(/Get Plus/);
  });
});

import { welcomeCardKind } from "@/hooks/useTokenStatus";
describe("#361 step 24 welcome card (mock-up screen 1)", () => {
  const none = { welcome: false, guest: false };
  it("switch off ⇒ none", () => {
    expect(welcomeCardKind(null, none)).toBeNull();
    expect(welcomeCardKind({ enabled: false }, none)).toBeNull();
  });
  it("a real account with its welcome ⇒ welcome card once", () => {
    expect(welcomeCardKind({ enabled: true, signedIn: true, guest: false, welcome: "granted" }, none)).toBe("welcome");
    expect(welcomeCardKind({ enabled: true, signedIn: true, guest: false, welcome: "already" }, none)).toBe("welcome");
    expect(welcomeCardKind({ enabled: true, signedIn: true, guest: false, welcome: "granted" }, { welcome: true, guest: false })).toBeNull();
    expect(welcomeCardKind({ enabled: true, signedIn: true, guest: false, welcome: null }, none)).toBeNull(); // older account / not due
  });
  it("guest or signed out ⇒ the sign-in card once, never the welcome one", () => {
    expect(welcomeCardKind({ enabled: true, signedIn: true, guest: true, welcome: null }, none)).toBe("guest");
    expect(welcomeCardKind({ enabled: true, signedIn: false }, none)).toBe("guest");
    expect(welcomeCardKind({ enabled: true, signedIn: false }, { welcome: false, guest: true })).toBeNull();
  });
});
