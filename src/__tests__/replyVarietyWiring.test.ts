// #228 step 3 — reply variety wired into /api/chat-reply, behind a switch.
//
// 🔴 OWNER, 3 Dec 2026: reply quality and the therapeutic tools (state → validate →
// ONE tool by the priority ladder) must never degrade. So this file proves, on the
// REAL route with the model and database faked:
//   1. switch OFF (production until January) ⇒ the prompt is exactly what it was, and
//      the variety table is never touched;
//   2. switch ON ⇒ the ONLY differences are the checked-story list and one surface-only
//      line (openings, quote authors) — the whole tool framework is byte-identical;
//   3. a crisis turn, a guest without identity, a slow or missing table ⇒ as OFF;
//   4. what is saved afterwards is labels only.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
vi.mock("@/lib/imotara/aiClient", async () => (await import("./helpers/chatReplyHarness")).aiClientMock);
vi.mock("@/lib/imotara/ipRateLimit", async () => (await import("./helpers/chatReplyHarness")).ipRateLimitMock);
vi.mock("@/lib/supabaseServer", async () => (await import("./helpers/chatReplyHarness")).supabaseServerMock);
import {
  runChatReply, HARNESS_NOW, HARNESS_USER, fakeRows, fakeWrites, fakeTables, fakeDelayMs, replyText,
  fakeFilters, fakeEvents, fakeAuth, jwtFor,
} from "./helpers/chatReplyHarness";
import { PROMPT_CASES } from "./helpers/chatReplyCases";

const T = "reply_variety";
const deep = PROMPT_CASES.find((c) => c.name === "en-deep-story")!;
const bnStory = PROMPT_CASES.find((c) => c.name === "bn-story")!;
const crisis = PROMPT_CASES.find((c) => c.name === "crisis")!;
/** Signed in, two turns, no story told yet in this chat. */
const noStoryYet = { name: "en-no-story-yet", signedIn: true, body: { lang: "en", messages: [
  { role: "user" as const, content: "Work has been so stressful, I'm exhausted every night" },
  { role: "assistant" as const, content: "Weeks of that wears anyone down. What has been the hardest part?" },
  { role: "user" as const, content: "I feel hopeless, like I'm never enough, no matter what I do" } ] } };
const offered = (p: string) => p.split("\n").filter((l) => l.startsWith("CHECKED STORY "));

/** Remove the two parts variety may change; everything else must be identical. */
const withoutVarietyParts = (p: string) =>
  p.split("\n").filter((l) => !l.startsWith("CHECKED STORY ")).join("\n")
    .replace(/VARIETY WITH THIS PERSON[^\n]*\n(?:- [^\n]*\n?)*/g, "")
    .replace(/ENDING FOR THIS REPLY[^\n]*\n?/g, "");

const record = {
  v: 1,
  story: [{ k: "arjuna", at: HARNESS_NOW - 86_400_000 }, { k: "nachiketa", at: HARNESS_NOW - 2 * 86_400_000 }],
  quote: [{ k: "rumi", at: HARNESS_NOW - 86_400_000 }],
  opener: [{ k: "that kind of", at: HARNESS_NOW - 86_400_000 }],
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(HARNESS_NOW);
  vi.spyOn(Math, "random").mockReturnValue(0.42);
  for (const k of Object.keys(fakeRows)) delete fakeRows[k];
  for (const k of Object.keys(fakeDelayMs)) delete fakeDelayMs[k];
  fakeWrites.length = 0; fakeTables.length = 0; fakeFilters.length = 0; fakeEvents.length = 0; fakeAuth.delayMs = 0;
  replyText.value = "That sounds heavy. I'm here with you.";
  delete process.env.IMOTARA_REPLY_VARIETY;
});
afterEach(() => { delete process.env.IMOTARA_REPLY_VARIETY; vi.useRealTimers(); vi.restoreAllMocks(); });

async function promptWith(env: string | undefined, c: (typeof PROMPT_CASES)[number]) {
  if (env === undefined) delete process.env.IMOTARA_REPLY_VARIETY; else process.env.IMOTARA_REPLY_VARIETY = env;
  const r = await runChatReply(c.body, { signedIn: c.signedIn });
  expect(r.status).toBe(200);
  return r.system;
}

describe("1. switch OFF — exactly today's prompt, table never touched", () => {
  it.each(PROMPT_CASES.map((c) => [c.name, c] as const))("%s", async (_n, c) => {
    fakeRows[T] = { record };
    const unset = await promptWith(undefined, c);
    const off = await promptWith("off", c);
    expect(off).toBe(unset);
    expect(unset).not.toContain("VARIETY WITH THIS PERSON");
    expect(fakeTables).not.toContain(T);
    expect(fakeWrites.filter((w) => w.table === T)).toEqual([]);
  });
});

describe("2. switch ON — only the story list and one surface line change", () => {
  it("the tool framework (state → validate → ladder, triggers, safety) is byte-identical", async () => {
    fakeRows[T] = { record };
    const off = await promptWith(undefined, deep);
    const on = await promptWith("on", deep);
    expect(on).not.toBe(off);
    expect(withoutVarietyParts(on)).toBe(withoutVarietyParts(off));
    for (const must of ["STEP 1: READ THE NERVOUS SYSTEM STATE", "STEP 2: VALIDATE BEFORE ANYTHING ELSE", "PRIORITY LADDER", "TIER 1 — CRISIS / SAFETY / SHAME"])
      expect(on).toContain(must);
  });
  it("the note is surface-only and yields to every rule above", async () => {
    fakeRows[T] = { record };
    const on = await promptWith("on", deep);
    const note = on.slice(on.indexOf("VARIETY WITH THIS PERSON")).split("\n").slice(0, 3).join("\n");
    expect(note).toMatch(/never changes which tool you choose or the order above/);
    expect(note).toMatch(/the rule above wins/);
    expect(note).toContain('"that kind of…"');
    expect(note).toContain("rumi");
    expect(note).not.toMatch(/\b(T|PA|M|S|X|Z|W)\d+\b/); // names no tool
  });
  it("the note sits after the safety reminder, before the final instruction", async () => {
    fakeRows[T] = { record };
    const on = await promptWith("on", deep);
    expect(on.indexOf("VARIETY WITH THIS PERSON")).toBeGreaterThan(on.indexOf("Full recent chat context"));
    expect(on.indexOf("VARIETY WITH THIS PERSON")).toBeLessThan(on.lastIndexOf("next reply — warm"));
  });
  it("owner A: ONE story per conversation — once told (any script), none is offered", async () => {
    fakeRows[T] = { record };
    for (const c of [deep, bnStory]) { // English Arjuna / Bengali অর্জুন already told in this chat
      const on = await promptWith("on", c);
      expect(offered(on)).toEqual([]);
      expect(on).toContain("The ONLY stories you may tell are the checked ones below"); // ⇒ none
      expect(on).toContain("tell no story");
    }
  });
  it("before any story: what this person heard on other days is not offered again", async () => {
    fakeRows[T] = { record };
    const on = offered(await promptWith("on", noStoryYet));
    expect(on.length).toBeGreaterThan(0);
    expect(on.some((l) => /Arjuna|Nachiketa/.test(l))).toBe(false);
  });
  it("before any story: never FEWER offered than with the switch off, and all different", async () => {
    const { checkedStoryIdentity } = await import("@/lib/imotara/replyVariety");
    fakeRows[T] = { record };
    const on = offered(await promptWith("on", noStoryYet));
    expect(on.length).toBeGreaterThanOrEqual(offered(await promptWith(undefined, noStoryYet)).length);
    const keys = on.flatMap((l) => checkedStoryIdentity(l.replace(/^CHECKED STORY \d+ \(fits: [^)]*\): /, "")));
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("'Rama' no longer hides the Ramayana stories (whole names)", async () => {
    const { verifiedStoriesFor } = await import("@/lib/ai/orchestrator/mythologyEngine");
    const union = (opts: { wholeWord?: boolean; keepCount?: boolean } | undefined) => {
      const seen = new Set<string>();
      for (let seed = 0; seed < 200; seed++) for (const v of verifiedStoriesFor("en", seed, ["rama"], opts)!) seen.add(v.text);
      return [...seen];
    };
    const old = union(undefined);
    const fixed = union({ wholeWord: true, keepCount: true });
    const ramayanaOthers = (l: string[]) => l.filter((t) => /Ramayana, (Sita|King Dasharatha|before Hanuman)/.test(t)).length;
    expect(ramayanaOthers(old)).toBe(0);           // the old bug: all hidden
    expect(ramayanaOthers(fixed)).toBe(2);         // Sita + Hanuman back (Dasharatha's story names Rama ⇒ rightly out)
    expect(fixed.some((t) => /^In the Ramayana, Rama lived/.test(t))).toBe(false); // the Rama story itself stays out
  });
});

describe("2b. the ending (owner A, step 5)", () => {
  const endingLine = (p: string) => p.split("\n").find((l) => l.startsWith("ENDING FOR THIS REPLY")) ?? "";
  it("a deeper chat gets ONE ending line, after the safety reminder, before the final instruction", async () => {
    fakeRows[T] = { record };
    const on = await promptWith("on", noStoryYet);
    expect(on.split("\n").filter((l) => l.startsWith("ENDING FOR THIS REPLY"))).toHaveLength(1);
    expect(on.indexOf("ENDING FOR THIS REPLY")).toBeLessThan(on.lastIndexOf("next reply — warm"));
    expect(on.indexOf("ENDING FOR THIS REPLY")).toBeGreaterThan(on.indexOf("Full recent chat context"));
  });
  it("the previous reply ended with a question ⇒ this one is not told to ask one", async () => {
    const on = await promptWith("on", noStoryYet); // "What has been the hardest part?"
    expect(endingLine(on)).not.toMatch(/end with ONE open, gentle question/);
  });
  it("no ending line for a goodbye, light chat or crisis", async () => {
    for (const name of ["closure", "casual", "crisis"]) {
      const c = PROMPT_CASES.find((x) => x.name === name)!;
      expect(endingLine(await promptWith("on", { ...c, signedIn: true })), name).toBe("");
    }
  });
  it("the chosen ending is saved (label only) so the next visit gets a different one", async () => {
    process.env.IMOTARA_REPLY_VARIETY = "on";
    await runChatReply(noStoryYet.body, { signedIn: true });
    await vi.waitFor(() => expect(fakeWrites.some((w) => w.table === T)).toBe(true));
    const row = fakeWrites.find((w) => w.table === T)!.row as { record: { ending: { k: string }[] } };
    expect(row.record.ending).toHaveLength(1);
    expect(["question", "reflection", "step"]).toContain(row.record.ending[0]!.k);
  });
});

describe("3. never on a crisis turn, never without a person, never slower", () => {
  it("crisis ⇒ identical to OFF, table untouched", async () => {
    fakeRows[T] = { record };
    const off = await promptWith(undefined, crisis);
    fakeTables.length = 0;
    expect(await promptWith("on", crisis)).toBe(off);
    expect(fakeTables).not.toContain(T);
  });
  it("a visitor with no identity ⇒ identical to OFF", async () => {
    const c = PROMPT_CASES.find((x) => x.name === "en-first")!;
    const off = await promptWith(undefined, c);
    expect(await promptWith("on", c)).toBe(off);
  });
  it("missing / empty table ⇒ only the story-list rules differ, no note, reply still 200", async () => {
    const off = await promptWith(undefined, deep);
    const on = await promptWith("on", deep); // no row
    expect(withoutVarietyParts(on)).toBe(withoutVarietyParts(off));
  });
  it("a slow database is not waited for (gives up at the timeout)", async () => {
    vi.useRealTimers();
    fakeRows[T] = { record };
    fakeDelayMs[T] = 5000;
    process.env.IMOTARA_REPLY_VARIETY = "on";
    const t0 = Date.now();
    const r = await runChatReply(deep.body, { signedIn: true });
    expect(r.status).toBe(200);
    expect(Date.now() - t0).toBeLessThan(3000);
    // the stored record (rumi, "that kind of") was not waited for; this chat's own openings may still be listed
    const note = r.system.includes("VARIETY WITH THIS PERSON") ? r.system.slice(r.system.indexOf("VARIETY WITH THIS PERSON")).split("\n").slice(0, 3).join("\n") : "";
    expect(note).not.toContain("rumi");
    expect(note).not.toContain("that kind of");
  }, 10_000);
});

describe("3b. the read starts beside the sign-in check, not after it (5 Dec 2026, measured +300 ms)", () => {
  const varietyReads = () => fakeFilters.filter(([t]) => t === T);
  it("phone / guest token: ONE read, started before the sign-in check ends, and its record is used", async () => {
    fakeRows[T] = { record };
    fakeAuth.delayMs = 30;
    process.env.IMOTARA_REPLY_VARIETY = "on";
    const r = await runChatReply(deep.body, { signedIn: true, bearer: jwtFor(HARNESS_USER) });
    expect(r.status).toBe(200);
    expect(varietyReads()).toEqual([[T, "user_id", HARNESS_USER]]);
    expect(fakeEvents.indexOf(`from:${T}`)).toBeLessThan(fakeEvents.indexOf("auth:done"));
    expect(r.system).toContain("that kind of");
  });
  it("⛔ a forged sub claim: the early read is thrown away and the REAL person's record is read", async () => {
    const victim = "11111111-2222-4333-8444-555555555555";
    fakeRows[T] = { record };
    process.env.IMOTARA_REPLY_VARIETY = "on";
    const r = await runChatReply(deep.body, { signedIn: true, bearer: jwtFor(victim) });
    expect(r.status).toBe(200);
    expect(varietyReads().map(([, , v]) => v)).toEqual([victim, HARNESS_USER]);
  });
  it("switch off ⇒ no early read either", async () => {
    fakeRows[T] = { record };
    await runChatReply(deep.body, { signedIn: true, bearer: jwtFor(HARNESS_USER) });
    expect(fakeTables).not.toContain(T);
  });
  it("crisis ⇒ no early read either", async () => {
    fakeRows[T] = { record };
    process.env.IMOTARA_REPLY_VARIETY = "on";
    await runChatReply(crisis.body, { signedIn: true, bearer: jwtFor(HARNESS_USER) });
    expect(fakeTables).not.toContain(T);
  });
});

describe("4. saved afterwards — labels only", () => {
  it("records the story, author and opening of the sent reply, for this person", async () => {
    replyText.value = 'That kind of ache is real. In the Ramayana, Hanuman paused before the leap. "Slowly, slowly." — Kabir';
    process.env.IMOTARA_REPLY_VARIETY = "on";
    await runChatReply(deep.body, { signedIn: true });
    await vi.waitFor(() => expect(fakeWrites.some((w) => w.table === T)).toBe(true));
    const row = fakeWrites.find((w) => w.table === T)!.row as { user_id: string; record: { story: { k: string }[] } };
    expect(row.user_id).toBe(HARNESS_USER);
    expect(row.record.story.map((e) => e.k)).toContain("hanuman");
    const saved = JSON.stringify(row);
    expect(saved).not.toContain("ache is real");
    expect(saved).not.toContain("father passed away"); // user's words never stored
  });
  it("switch OFF ⇒ nothing saved", async () => {
    await runChatReply(deep.body, { signedIn: true });
    await new Promise((r) => setTimeout(r, 0));
    expect(fakeWrites.filter((w) => w.table === T)).toEqual([]);
  });
});
