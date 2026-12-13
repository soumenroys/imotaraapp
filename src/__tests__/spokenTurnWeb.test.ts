// #229 — the website counts spoken messages in a row (mic / hands-free) and sends
// spoken + spokenTurn so /api/chat-reply can keep the first spoken replies short.
// Typed messages send nothing new.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { nextSpokenState, spokenFields, SPOKEN_GAP_MS } from "@/lib/imotara/spokenTurn";

const PAGE = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");
const REMOTE = fs.readFileSync(path.join(process.cwd(), "src/lib/imotara/respondRemote.ts"), "utf8");
const t0 = 1_796_400_000_000;

describe("counter", () => {
  it("1, 2, 3 in a row; typed resets; a long pause resets; a clock jump back resets", () => {
    let s = nextSpokenState(null, true, t0);
    s = nextSpokenState(s, true, t0 + 1000);
    s = nextSpokenState(s, true, t0 + 2000);
    expect(s.count).toBe(3);
    expect(nextSpokenState(s, false, t0 + 3000).count).toBe(0);
    expect(nextSpokenState(s, true, t0 + 2000 + SPOKEN_GAP_MS + 1).count).toBe(1);
    expect(nextSpokenState(s, true, t0 - 1).count).toBe(1);
  });
  it("typed ⇒ no fields; spoken ⇒ spoken + spokenTurn", () => {
    expect(spokenFields({ count: 2, lastAt: t0 }, false)).toEqual({});
    expect(spokenFields({ count: 2, lastAt: t0 }, true)).toEqual({ spoken: true, spokenTurn: 2 });
  });
});

describe("wiring", () => {
  it("only the hands-free, voice-conversation and voice-mode sends mark a message as spoken", () => {
    const marked = /pendingSpokenRef\.current = !analyzingRef\.current;[^\n]*\n\s+if \(!analyzingRef\.current\) sendMessageRef\.current\((?:transcript\.trim\(\)|text)\);/g; // #249: hands-free sends the gathered `text`
    // hands-free gatherer · voice-conversation gatherer (13 Dec 2026) · transcriber turn (13 Dec) · one-shot voice mode
    expect((PAGE.match(marked) ?? []).length).toBe(4);
    // nothing else ever sets it
    expect((PAGE.match(/pendingSpokenRef\.current = (?!false)/g) ?? []).length).toBe(4);
  });
  it("sendMessage reads the mark once and clears it before any early return", () => {
    const fn = PAGE.slice(PAGE.indexOf("function sendMessage(override?: string) {"));
    const cleared = fn.indexOf("pendingSpokenRef.current = false;");
    expect(cleared).toBeGreaterThan(0);
    expect(cleared).toBeLessThan(fn.indexOf("return;"));
  });
  it("the reply request carries the fields, and only a valid count", () => {
    expect(PAGE).toContain("void generateAssistantReply(targetId!, msgsForAnalysis, userMsg.id, undoAbortCtrl, spokenExtra);");
    expect(PAGE).toMatch(/\/\/ #229: spoken \+ spokenTurn[^\n]*\n\s+\.\.\.spokenExtra,\n\s+\} as any,/);
    expect(REMOTE).toContain('ctx.spoken === true && typeof ctx.spokenTurn === "number" && Number.isInteger(ctx.spokenTurn) && ctx.spokenTurn > 0');
  });
});
