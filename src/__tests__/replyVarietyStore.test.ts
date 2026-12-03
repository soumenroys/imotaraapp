// #228 step 2 — the variety record store must be OFF by default and never
// delay or break a reply.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  isReplyVarietyOn, loadVarietyRecord, saveReplyUsage, LOAD_TIMEOUT_MS, type VarietyDb,
} from "@/lib/imotara/replyVarietyStore";
import { emptyVarietyRecord } from "@/lib/imotara/replyVariety";

const UID = "0b6f3c3e-1d2a-4c5b-9e8f-112233445566";
const t0 = Date.UTC(2026, 11, 3);

function fakeDb(opts: {
  row?: unknown; error?: unknown; delayMs?: number; throws?: boolean; upsertError?: unknown;
  saved?: Record<string, unknown>[];
}): VarietyDb {
  return {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () => {
            if (opts.throws) throw new Error("relation \"reply_variety\" does not exist");
            return new Promise((r) => setTimeout(
              () => r({ data: opts.row === undefined ? null : { record: opts.row }, error: opts.error ?? null }),
              opts.delayMs ?? 0,
            ));
          },
        }),
      }),
      upsert: (row) => {
        if (opts.throws) throw new Error("no table");
        opts.saved?.push(row);
        return Promise.resolve({ error: opts.upsertError ?? null });
      },
    }),
  };
}

describe("switch", () => {
  it("is OFF unless the env says exactly 'on'", () => {
    expect(isReplyVarietyOn({})).toBe(false);
    expect(isReplyVarietyOn({ IMOTARA_REPLY_VARIETY: "" })).toBe(false);
    expect(isReplyVarietyOn({ IMOTARA_REPLY_VARIETY: "1" })).toBe(false);
    expect(isReplyVarietyOn({ IMOTARA_REPLY_VARIETY: "true" })).toBe(false);
    expect(isReplyVarietyOn({ IMOTARA_REPLY_VARIETY: " On " })).toBe(true);
  });
  it("no env file in the repo switches it on", () => {
    for (const f of [".env", ".env.production", ".env.example", ".env.local.example"]) {
      let txt = "";
      try { txt = readFileSync(join(process.cwd(), f), "utf8"); } catch { continue; }
      expect(txt).not.toMatch(/IMOTARA_REPLY_VARIETY\s*=\s*on/i);
    }
  });
});

describe("load never hurts a reply", () => {
  it("returns the stored record, cleaned", async () => {
    const rec = await loadVarietyRecord(fakeDb({ row: { story: [{ k: "arjuna", at: t0 }] } }), UID, t0);
    expect(rec.story).toEqual([{ k: "arjuna", at: t0 }]);
  });
  it("no row / error / missing table / junk ⇒ empty record, no throw", async () => {
    expect(await loadVarietyRecord(fakeDb({}), UID, t0)).toEqual(emptyVarietyRecord());
    expect(await loadVarietyRecord(fakeDb({ row: {}, error: { message: "x" } }), UID, t0)).toEqual(emptyVarietyRecord());
    expect(await loadVarietyRecord(fakeDb({ throws: true }), UID, t0)).toEqual(emptyVarietyRecord());
    expect(await loadVarietyRecord(fakeDb({ row: "junk" }), UID, t0)).toEqual(emptyVarietyRecord());
  });
  it("no user / not a uuid ⇒ empty, database not asked", async () => {
    expect(await loadVarietyRecord(fakeDb({ throws: true }), null, t0)).toEqual(emptyVarietyRecord());
    expect(await loadVarietyRecord(fakeDb({ throws: true }), "guest", t0)).toEqual(emptyVarietyRecord());
  });
  it("a slow database is abandoned at the timeout", async () => {
    const start = Date.now();
    const rec = await loadVarietyRecord(fakeDb({ row: { story: [{ k: "arjuna", at: t0 }] }, delayMs: 2000 }), UID, t0, 50);
    expect(rec).toEqual(emptyVarietyRecord());
    expect(Date.now() - start).toBeLessThan(500);
    expect(LOAD_TIMEOUT_MS).toBeLessThanOrEqual(800);
  });
});

describe("save", () => {
  it("saves labels for this user only", async () => {
    const saved: Record<string, unknown>[] = [];
    const rec = await saveReplyUsage(fakeDb({ saved }), UID, null, "That kind of ache is real. Arjuna sat down.", t0);
    expect(rec?.story.map((e) => e.k)).toContain("arjuna");
    expect(saved).toHaveLength(1);
    expect(saved[0]!.user_id).toBe(UID);
    expect(JSON.stringify(saved[0])).not.toContain("ache is real");
  });
  it("fails soft: error / missing table / empty reply / bad id ⇒ null, no throw", async () => {
    expect(await saveReplyUsage(fakeDb({ upsertError: { message: "x" } }), UID, null, "Arjuna.", t0)).toBeNull();
    expect(await saveReplyUsage(fakeDb({ throws: true }), UID, null, "Arjuna.", t0)).toBeNull();
    expect(await saveReplyUsage(fakeDb({}), UID, null, "   ", t0)).toBeNull();
    expect(await saveReplyUsage(fakeDb({}), "not-a-uuid", null, "Arjuna.", t0)).toBeNull();
  });
});

describe("nothing is wired into the reply yet (step 2 stores only)", () => {
  it("chat-reply does not import the store", () => {
    const route = readFileSync(join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
    expect(route).not.toMatch(/replyVarietyStore/);
  });
});
