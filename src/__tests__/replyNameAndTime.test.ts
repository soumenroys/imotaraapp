// 🔑 Owner, 29 Nov 2026: the name in every reply; "a quiet afternoon" at 3:50 at night.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { nameAllowedThisReply, nameInstruction, partOfDay, clientLocalTime, timeInstruction } from "@/lib/imotara/replyNameAndTime";
const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
const REMOTE = fs.readFileSync(path.join(process.cwd(), "src/lib/imotara/respondRemote.ts"), "utf8");

describe("name: first reply, then every 4th — decided in code", () => {
  it("cadence", () => {
    expect([0, 1, 2, 3, 4, 5, 8].map(nameAllowedThisReply)).toEqual([true, false, false, false, true, false, true]);
  });
  it("held back = told not to use it; allowed = may, never must", () => {
    expect(nameInstruction("Soumen", false)).toContain("Do NOT use the user's name in this reply");
    expect(nameInstruction("Soumen", false)).not.toContain("Soumen");
    expect(nameInstruction("Soumen", true)).toContain("never required");
    expect(nameInstruction("", true)).toBe("");
  });
  it("the route counts replies, and drops the app's name line on a held-back reply", () => {
    expect(ROUTE).toContain('const priorReplies = rawMessages.filter((m) => m?.role === "assistant").length;');
    expect(ROUTE).toContain(".filter((m) => nameAllowed || !isNameLine(m))");
    expect(ROUTE).toContain("const nameHint = nameInstruction(preferredName, nameAllowed);");
    expect(ROUTE).not.toContain("Use it naturally (not every line).");
  });
});

describe("time: the person's local clock, never a guess", () => {
  it("parts of the day", () => {
    expect([3, 5, 9, 14, 18, 22].map(partOfDay)).toEqual(["night", "early morning", "morning", "afternoon", "evening", "night"]);
  });
  it("reads only a real clock time", () => {
    expect(clientLocalTime({ clientLocalHour: 3, clientLocalMinute: 50 })).toEqual({ hour: 3, minute: 50 });
    expect(clientLocalTime({ clientLocalHour: 24 })).toBeNull();
    expect(clientLocalTime({ clientLocalHour: "x" })).toBeNull();
    expect(clientLocalTime({})).toBeNull();
  });
  it("no time sent (older apps) → never assume one", () => {
    expect(timeInstruction(null)).toContain("You do NOT know the person's local time");
  });
  it("3:50 at night is night; it may be raised only on the name rhythm, never contradicted", () => {
    expect(timeInstruction({ hour: 3, minute: 50 }, true)).toContain("about 3:50 AM where the person is — night");
    const quiet = timeInstruction({ hour: 3, minute: 50 }, false);
    expect(quiet).toContain("Do NOT mention the time of day in this reply");
    expect(quiet).toContain("never contradict it");
  });
  it("the website sends its local hour and minute; the route uses it", () => {
    expect(REMOTE).toContain("clientLocalHour: nowLocal.getHours(),");
    expect(REMOTE).toContain("clientLocalMinute: nowLocal.getMinutes(),");
    expect(ROUTE).toContain("const timeHint = timeInstruction(clientLocalTime(body), nameAllowed);");
  });
});
