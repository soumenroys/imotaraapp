// Owner 20 Dec 2026 (TV): replies samey, clipped, unnatural closers ("আমার কাছ থেকে শুনছি").
import { describe, it, expect, afterEach } from "vitest";
import { isReplyFinishOn, replyFinishFinalCheck, FILLER_CLOSERS } from "@/lib/imotara/replyFinish";
import { spokenStage, spokenLengthInstruction, spokenOpeningNote } from "@/lib/imotara/spokenOpening";

const body = (n: number) => ({ spoken: true, spokenTurn: n });
const calm = { isCrisisAdjacent: false, isClosureIntent: false };

describe("IMOTARA_REPLY_FINISH switch", () => {
  afterEach(() => { delete process.env.IMOTARA_REPLY_FINISH; });
  it("is OFF unless exactly 'on'", () => {
    expect(isReplyFinishOn({})).toBe(false);
    expect(isReplyFinishOn({ IMOTARA_REPLY_FINISH: "yes" })).toBe(false);
    expect(isReplyFinishOn({ IMOTARA_REPLY_FINISH: " ON " })).toBe(true);
  });
});

describe("spoken opening — OFF is unchanged", () => {
  it("1–2 short, 3–5 medium, 6+ normal", () => {
    expect([1, 2, 3, 5, 6].map((n) => spokenStage(body(n), calm))).toEqual(["short", "short", "medium", "medium", null]);
    expect(spokenLengthInstruction("short")).toMatch(/1–2 short sentences/);
    expect(spokenOpeningNote("short", 1)).toMatch(/At most 2 short sentences/);
  });
});

describe("spoken opening — finish ON", () => {
  it("1–2 short, 3–5 medium, 6+ normal", () => {
    expect([1, 2, 3, 5, 6].map((n) => spokenStage(body(n), calm, true))).toEqual(["short", "short", "medium", "medium", null]);
  });
  it("short = 2–3 sentences, medium = 3, always a complete thought", () => {
    expect(spokenLengthInstruction("short", true)).toMatch(/2–3 short sentences that make one complete, finished thought/);
    expect(spokenLengthInstruction("medium", true)).toMatch(/: 3 short sentences/);
    expect(spokenOpeningNote("short", 1, true)).toMatch(/never a fragment/);
  });
  it("crisis and goodbye turns are never shaped", () => {
    expect(spokenStage(body(1), { isCrisisAdjacent: true, isClosureIntent: false }, true)).toBeNull();
    expect(spokenStage(body(1), { isCrisisAdjacent: false, isClosureIntent: true }, true)).toBeNull();
  });
});

describe("final check", () => {
  it("names the owner's Bengali example and asks for a finished, varied, natural ending", () => {
    const bn = replyFinishFinalCheck("bn-IN");
    expect(bn).toMatch(/আমার কাছ থেকে শুনছি/);
    expect(bn).toMatch(/complete, finished thought/);
    expect(bn).toMatch(/different first words/);
    expect(replyFinishFinalCheck("ta")).toContain(FILLER_CLOSERS.en); // general rule for every other language
  });
  it("varies the ending and never asks two questions in a row", () => {
    const c = replyFinishFinalCheck("en");
    expect(c).toMatch(/previous reply ended with a question, end this one WITHOUT one/);
    expect(c).toMatch(/if it did not, end this one with a short, specific question/);
    expect(c).toMatch(/Never more than one question/);
  });
  it("Bengali gets the unnatural-phrase list, English does not", () => {
    expect(replyFinishFinalCheck("bn")).toMatch(/চুপচাপ শোয়াও/);
    expect(replyFinishFinalCheck("bn")).toMatch(/keep ONE form of 'you'/);
    expect(replyFinishFinalCheck("bn")).toMatch(/এখানেই আছি/);
    expect(replyFinishFinalCheck("en")).toMatch(/'I'm here',/);
    expect(replyFinishFinalCheck("hi")).toMatch(/सुन,/);
    expect(replyFinishFinalCheck("en")).not.toMatch(/Phrases like these are unnatural/);
  });
});
