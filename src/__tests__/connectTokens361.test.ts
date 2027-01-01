// #361 Phase 3 step 20: Connect — session notes 25 tokens per 30 minutes (every session), translation mode
// 1 token a minute (no more 1.1 bought minutes), a free companion 1 token per 2 minutes; companion minutes
// stay in rupees; tap-to-translate free but only inside a live session. Switch off ⇒ unchanged.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { notesTokensFor, chargeExtra } from "@/lib/imotara/tokenCharge";
import { DEFAULT_TOKEN_PRICES } from "@/lib/imotara/tokenPrices";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("prices and the notes formula", () => {
  it("defaults 25 / 1 / 1", () => {
    expect(DEFAULT_TOKEN_PRICES.connectNotesPer30Min).toBe(25);
    expect(DEFAULT_TOKEN_PRICES.translationPerMinute).toBe(1);
    expect(DEFAULT_TOKEN_PRICES.connectFreeCompanionPer2Min).toBe(1);
  });
  it("25 per STARTED 30 minutes; a 0-minute session is one block", () => {
    expect(notesTokensFor(0, 25)).toBe(25);
    expect(notesTokensFor(1, 25)).toBe(25);
    expect(notesTokensFor(30, 25)).toBe(25);
    expect(notesTokensFor(31, 25)).toBe(50);
    expect(notesTokensFor(90, 25)).toBe(75);
    expect(notesTokensFor(Number.NaN, 25)).toBe(25);
  });
  it("ledger reasons", async () => {
    const calls: Record<string, unknown>[] = [];
    const db = { rpc: async (_f: string, a: Record<string, unknown>) => { calls.push(a); return { data: "spent", error: null }; } };
    await chargeExtra(db as never, { userId: "u", extra: "connectNotesPer30Min", ref: "connect_notes:s", price: 25 });
    await chargeExtra(db as never, { userId: "u", extra: "translationPerMinute", ref: "connect_tr:s:3", price: 1 });
    await chargeExtra(db as never, { userId: "u", extra: "connectFreeCompanionPer2Min", ref: "connect_free:s:1", price: 1 });
    expect(calls.map((c) => c.p_reason)).toEqual(["connect_notes", "connect_translation", "connect_free_companion"]);
  });
});

describe("session notes", () => {
  const s = read("src/lib/connect/sessionNotes.ts");
  it("checked before the notes are written; short ⇒ no notes, nothing charged", () => {
    const check = s.indexOf("(await canPay(supabase as never, s.user_id, notesTokens)) === false");
    expect(check).toBeGreaterThan(0);
    expect(check).toBeLessThan(s.indexOf("let result = await writeSummary("));
  });
  it("charged once after the notes were saved; the rupee balance untouched with tokens on", () => {
    expect(s.indexOf('extra: "connectNotesPer30Min", ref: `connect_notes:${sessionId}`')).toBeGreaterThan(s.indexOf("summary save failed"));
    expect(s).toContain("const wantInr = !tokensOn && (s.currency_code");
    expect(s).toMatch(/let credit = 0;\s*if \(!tokensOn\) \{/);
  });
  it("available for every session with tokens (not only rupee sessions); turning on needs one block", () => {
    const r = read("src/app/api/connect/sessions/[id]/route.ts");
    expect(r).toContain('notes_tokens_30min: await extraPrice(supabase as never, "connectNotesPer30Min"),');
    expect(r).toContain('if (!tokensEnabled() && (s.currency_code ?? "INR") !== "INR") {');
    expect(r).toContain("if (tokensEnabled() && isUser && body.on === true) {");
  });
});

describe("minute ticks", () => {
  const t = read("src/app/api/connect/sessions/[id]/tick/route.ts");
  it("free companion: 1 token every 2 minutes, checked before the minute; short ⇒ minute not billed (402)", () => {
    expect(t).toContain("if (ratePerMin === 0 && newMinutesUsed % 2 === 0) {");
    expect(t).toContain("ref: `connect_free:${sessionId}:${newMinutesUsed / 2}`");
    const refuse = t.indexOf('error: "needs_tokens", code: "needs_tokens", need: price, remaining_minutes: balanceBefore }, { status: 402 }');
    expect(refuse).toBeGreaterThan(0);
    expect(refuse).toBeLessThan(t.indexOf("const stepCredit"));
  });
  it("translation: 1 token a minute, no 1.1 bought minutes with tokens on; short ⇒ translation switches off, session goes on", () => {
    expect(t).toContain("ref: `connect_tr:${sessionId}:${newMinutesUsed}`");
    expect(t).toContain("const rupeeTranslating = translatingNow && !tokensOn;");
    expect(t).toContain("creditStepFor(terms, ratePerMin, rupeeTranslating)");
    expect(t).toContain('update({ translation_enabled: false }).eq("id", sessionId).eq("status", "active")');
  });
  it("tokens taken only after the minute was recorded (both the last-minute and the normal path)", () => {
    const b = t.indexOf("[tick/pathB] update error");
    expect(t.indexOf("await chargeTokenMinutes();", b)).toBeGreaterThan(b);
    const a = t.indexOf("[tick/pathA] update error");
    expect(t.indexOf("await chargeTokenMinutes();", a)).toBeGreaterThan(a);
    // a concurrent tick that lost the lock charges nothing
    const lost = t.indexOf("Another concurrent tick already wrote");
    expect(t.slice(lost, lost + 200)).not.toContain("chargeTokenMinutes");
  });
  it("turning translation on needs a minute's worth", () => {
    expect(read("src/app/api/connect/sessions/[id]/route.ts")).toContain('const need = await extraPrice(supabase as never, "translationPerMinute");');
  });
});

describe("tap-to-translate", () => {
  it("free, but with tokens only inside a live session the caller is in; the web page sends the session", () => {
    const r = read("src/app/api/connect/translate/route.ts");
    expect(r).toContain("if (tokensEnabled()) {");
    expect(r).toContain('if (!s || !member || s.status !== "active") {');
    const p = read("src/app/connect/session/[id]/page.tsx");
    expect(p.match(/getSenderLang\([^)]*\), sessionId \}\)/g)?.length).toBe(2);
  });
});

describe("10 % minimum platform fee on companion minutes (owner 30 Dec), from Day 0", () => {
  it("chat, audio and video fee rates are floored at 10 % only with the tokens switch on", async () => {
    const { normalizeFeeRate, feePercentToRate } = await import("@/lib/connect/money");
    const { normalizeCallFeeRate } = await import("@/lib/connect/callPricing");
    const before = process.env.IMOTARA_TOKENS;
    try {
      process.env.IMOTARA_TOKENS = "off";
      expect(normalizeFeeRate(0)).toBe(0);
      expect(normalizeCallFeeRate(0.05)).toBe(0.05);
      expect(feePercentToRate(5)).toBe(0.05);
      process.env.IMOTARA_TOKENS = "on";
      expect(normalizeFeeRate(0)).toBe(0.1);
      expect(normalizeFeeRate(0.2)).toBe(0.2);
      expect(normalizeCallFeeRate(0.05)).toBe(0.1);
      expect(feePercentToRate(5)).toBeNull();
      expect(feePercentToRate(10)).toBe(0.1);
    } finally {
      if (before === undefined) delete process.env.IMOTARA_TOKENS; else process.env.IMOTARA_TOKENS = before;
    }
  });
});
