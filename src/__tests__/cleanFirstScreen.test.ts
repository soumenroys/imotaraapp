/**
 * 🔑 Owner, 18 Dec 2026: "the user wants a clean interface" — the chat's first screen shows the
 * welcome, the box/mic and the crisis line; everything else waits or moves to the side.
 * Nothing is removed for good: each item comes later or stays in Settings / its ⋮ menu.
 * The check-in invite stays after the FIRST reply on the website (owner, same day: a website cannot
 * remind anyone who has not said yes, so later would reach fewer people).
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { pwaPromptDue, PWA_MIN_MESSAGES } from "@/components/imotara/PWAInstallPrompt";
import { INVITE_MIN_MESSAGES } from "@/lib/imotara/checkInInviteStrings";

const PAGE = fs.readFileSync(path.join(process.cwd(), "src/app/chat/page.tsx"), "utf8");
const PWA = fs.readFileSync(path.join(process.cwd(), "src/components/imotara/PWAInstallPrompt.tsx"), "utf8");

describe("first screen of the chat", () => {
  it("'How are you right now?' never on the first day (unknown first day = first visit)", () => {
    expect(PAGE).toContain("const first = firstVisitDay();");
    expect(PAGE).toContain("if (stored !== today && first && first !== localDay(Date.now())) setShowDailyCheckin(true);");
  });

  it("… and it goes once they have written today (and stays gone today)", () => {
    const send = PAGE.slice(PAGE.indexOf("  function sendMessage(override?: string) {"));
    const i = send.indexOf("if (showDailyCheckin) {\n      setShowDailyCheckin(false);\n      try { localStorage.setItem(DAILY_CHECKIN_KEY,");
    expect(i).toBeGreaterThan(-1);
    expect(i).toBeLessThan(send.indexOf("// UX-3 — contextual unsent-letter hint"));
  });

  it("Mood Summary only once there are 3 messages to sum up", () => {
    const i = PAGE.indexOf('appMessages.filter((m) => m.role === "user").length >= 3 && (');
    expect(i).toBeGreaterThan(-1);
    expect(PAGE.indexOf("<MoodSummaryCard")).toBeGreaterThan(i);
    expect(PAGE.indexOf("<MoodSummaryCard") - i).toBeLessThan(200);
  });

  it("mood chips are starters only: before the first message of a conversation", () => {
    expect(PAGE).toContain('activeThread.messages.length > 0 && !activeThread.messages.some((m) => m.role === "user") && !draft.trim() && (');
  });

  it("the 'Just talk' line is gone; the box's own first-time hint stays", () => {
    expect(PAGE).not.toContain("listens without judgment.\n");
    expect(PAGE).toContain(`setComposerPlaceholder("Try: 'I've been feeling anxious about work lately'");`);
  });

  it("the website invite still comes after the first reply", () => {
    expect(INVITE_MIN_MESSAGES).toBe(1);
  });
});

describe("'Add to Home Screen'", () => {
  it("never on the first day, never before a few messages in this visit", () => {
    expect(PWA_MIN_MESSAGES).toBe(3);
    expect(pwaPromptDue(null, "2026-12-18", 10)).toBe(false);          // first visit
    expect(pwaPromptDue("2026-12-18", "2026-12-18", 10)).toBe(false);  // first day
    expect(pwaPromptDue("2026-12-17", "2026-12-18", 2)).toBe(false);   // too early in the visit
    expect(pwaPromptDue("2026-12-17", "2026-12-18", 3)).toBe(true);
  });
  it("at the top-right side, never over the typing box", () => {
    expect(PWA).toContain('className="fixed top-20 right-4 ');
    expect(PWA).not.toContain("bottom-20");
  });
});
