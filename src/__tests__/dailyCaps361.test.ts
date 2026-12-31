// #361 tokens, Phase 1 step 8 (31 Dec 2026): per-person daily caps on free extras that cost money.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const rl = vi.hoisted(() => ({ calls: [] as unknown[][], answer: true }));
vi.mock("@/lib/imotara/ipRateLimit", () => ({
  checkPersistentIpRateLimit: async (...a: unknown[]) => { rl.calls.push(a); return rl.answer; },
}));

import { DAILY_CAPS, withinPersonDailyCap } from "@/lib/imotara/dailyCaps";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
beforeEach(() => { rl.calls.length = 0; rl.answer = true; });

describe("withinPersonDailyCap", () => {
  it("counts per PERSON (never per address), 24-hour window, generous limits", async () => {
    expect(await withinPersonDailyCap("mindset", "u-1")).toBe(true);
    expect(rl.calls[0]).toEqual(["day-mindset", "u:u-1", 20, 86_400]);
    expect(DAILY_CAPS).toEqual({ mindset: 20, astroReadingWrite: 30, connectTranslate: 200, transliterate: 300 });
  });
  it("answers what the locked counter answers", async () => {
    rl.answer = false;
    expect(await withinPersonDailyCap("transliterate", "u-2")).toBe(false);
  });
});

describe("wired where the money is spent, after the sign-in check", () => {
  it("mindset: capped before the model call", () => {
    const s = read("src/app/api/mindset-analysis/route.ts");
    const cap = s.indexOf('withinPersonDailyCap("mindset", user.id)');
    expect(cap).toBeGreaterThan(s.indexOf('{ error: "Unauthorized" }'));
    expect(cap).toBeLessThan(s.indexOf("callImotaraAI(prompt"));
    expect(s).toMatch(/\{ error: "daily_limit", analysis: "", advice: "" \}, \{ status: 429 \}/);
  });
  it("stars: only a NEW reading is counted (the cached answer returns before it)", () => {
    const s = read("src/app/api/astro/reading/route.ts");
    const cap = s.indexOf('withinPersonDailyCap("astroReadingWrite", uid)');
    expect(cap).toBeGreaterThan(s.indexOf("cached: true"));
    expect(cap).toBeLessThan(s.indexOf("await writeReading("));
  });
  it("connect translate and the script helper: capped per person", () => {
    expect(read("src/app/api/connect/translate/route.ts")).toMatch(/withinPersonDailyCap\("connectTranslate", user\.id\)/);
    expect(read("src/app/api/tts/transliterate/route.ts")).toMatch(/withinPersonDailyCap\("transliterate", user\.id\)/);
  });
  it("the caps that already existed are left exactly as they were", () => {
    expect(read("src/app/api/tts/route.ts")).toMatch(/DAILY_LIMIT = 15/);
    expect(read("src/app/api/voice/transcribe/route.ts")).toMatch(/DAILY_LIMIT = 20/);
    expect(read("src/app/api/settings-search/route.ts")).toMatch(/DAILY_LIMIT = 30/);
  });
});
