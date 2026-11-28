// #194 (owner, 28 Nov 2026): the first reply leaves one gentle open thread to come back to.
// Pins: first message only · never in a crisis · never on a goodbye · only in the non-casual
// block · no pressure, no promise to contact, never the app / reminders / notifications.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
const RULE = "FIRST REPLY — INVITE NOW, AND LEAVE A THREAD FOR LATER";

describe("#194 first reply leaves an open thread", () => {
  it("the rule exists once", () => {
    expect(ROUTE.split(RULE).length - 1).toBe(1);
  });
  it("only on the first message, never in a crisis, never on a goodbye", () => {
    const at = ROUTE.indexOf(RULE);
    const before = ROUTE.slice(Math.max(0, at - 400), at);
    expect(before).toMatch(/isFirstUserTurn && !isCrisisAdjacent && !isClosureIntent\s*\?\s*"$/);
    const after = ROUTE.slice(at, at + 1200);
    expect(after).toMatch(/"\s*:\s*"",/); // otherwise nothing is added
  });
  it("sits inside the non-casual guidance block (a 'hi' never gets it)", () => {
    const block = ROUTE.indexOf("includeExtendedTherapeuticGuidance ? [");
    expect(block).toBeGreaterThan(-1);
    expect(ROUTE.indexOf(RULE)).toBeGreaterThan(block);
    expect(ROUTE).toContain("const includeExtendedTherapeuticGuidance = !isLightCasual || isCrisisAdjacent;");
  });
  it("is gentle and never promises contact or mentions the app", () => {
    const text = ROUTE.slice(ROUTE.indexOf(RULE), ROUTE.indexOf('"', ROUTE.indexOf(RULE)));
    expect(text).toContain("keep the door open to keep talking now");
    expect(text).toContain("Never replace the invitation to talk now with the later part");
    expect(text).toContain("never promise that you will contact them");
    expect(text).toContain("never mention the app, reminders or notifications");
    expect(text).toContain("no pressure, no homework");
    expect(text).toContain("the reply must not get longer than it would otherwise be");
  });
  it("the existing first-message rules are untouched", () => {
    expect(ROUTE).toContain("FIRST MESSAGE RULE: This is the user's very first message in this conversation. Do NOT tell a story");
    expect(ROUTE).toContain("QUESTION RULE: Do NOT end every reply with a question.");
  });
});
