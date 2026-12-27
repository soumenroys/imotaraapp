// Owner 27 Dec 2026 (#353, approved mock-up): Western never says "lagna", Vedic first for Indian languages,
// near-edge warnings, and a Your stars answer costs 3 of the shared free messages (then 3 credits).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { round5Strings, ROUND5_LANGS, VEDIC_FIRST_LANGS, edgeNeighbour } from "@/lib/astro/strings5";
import { unitsFrom, starsAnswersLeft, STARS_ANSWER_COST, FREE_DAILY_MESSAGES, sharedUnitsToday } from "@/lib/astro/sharedQuota";
import { starsStrings } from "@/lib/astro/strings";

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const LANGS = ["en","bn","hi","mr","gu","pa","or","ta","te","kn","ml","ur","ar","he","es","pt","fr","de","ru","id","ja","zh"];

describe("#353 strings", () => {
  it("all 22 languages, every line filled, no 'AI' / chatbot / bot", () => {
    expect([...ROUND5_LANGS].sort()).toEqual([...LANGS].sort());
    for (const l of LANGS) {
      const t = round5Strings(l);
      const all = [t.risingWord, t.westNote("V"), t.edgeLagna("S"), t.edgeRashi("S"), t.costLine("2"), t.costFoot, t.limit3("1"), t.creditLine("9")].join(" ");
      expect(all, l).not.toMatch(/\bAI\b|chatbot|\bbot\b/i);
      expect(t.westNote("V"), l).toContain("V");
      expect(t.edgeLagna("S"), l).toContain("S");
      expect(t.costLine("2"), l).toContain("2");
    }
  });
  it("the Western rising word is never the language's own word for lagna", () => {
    for (const l of LANGS) {
      const lagna = starsStrings(l).lagna.split(/[ (（]/)[0];
      expect(round5Strings(l).risingWord, l).not.toContain(lagna);
    }
  });
  it("Vedic opens first for the 11 Indian languages", () => {
    expect(VEDIC_FIRST_LANGS.sort()).toEqual(["bn","gu","hi","kn","ml","mr","or","pa","ta","te","ur"]);
  });
  it("edge warning only within 1° of a sign edge", () => {
    expect(edgeNeighbour(270.5)).toBe(8);   // Makara 0°30′ ⇒ Dhanu next door
    expect(edgeNeighbour(269.6)).toBe(9);   // Dhanu 29°36′ ⇒ Makara
    expect(edgeNeighbour(275)).toBe(null);
    expect(edgeNeighbour(0.2)).toBe(11);    // Mesha 0°12′ ⇒ Meena
  });
});

describe("#353 cost: a stars answer = 3 of the shared free 20", () => {
  it("units and answers left", () => {
    expect(STARS_ANSWER_COST).toBe(3);
    expect(unitsFrom(5, 2)).toBe(11);
    expect(starsAnswersLeft(0)).toBe(6);       // 20 free ⇒ 6 stars answers
    expect(starsAnswersLeft(18)).toBe(0);      // 2 left ⇒ no stars answer, chat still can
    expect(starsAnswersLeft(17)).toBe(1);
    expect(FREE_DAILY_MESSAGES).toBe(20);
  });
  it("counts chat replies once and stars answers three times", async () => {
    const counts: Record<string, number> = { chat_reply: 4, astro_ask: 3 };
    const db = { from: () => ({ select: () => { let type = ""; const q: any = { eq: (k: string, v: string) => { if (k === "event_type") type = v; return q; }, gte: () => Promise.resolve({ count: counts[type] }) }; return q; } }) };
    expect(await sharedUnitsToday(db as any, "u", "2026-12-27T00:00:00Z")).toBe(13);
  });
  it("chat (both reply routes) and the stars page count the day the same way", () => {
    expect(src("src/app/api/chat-reply/route.ts")).toMatch(/sharedUnitsToday\(quotaAdmin as any, userId/);
    expect(src("src/app/api/respond/route.ts")).toMatch(/sharedUnitsToday\(quotaAdmin as any, quotaUserId/);
    const q = src("src/lib/astro/quota.ts");
    expect(q).toMatch(/used \+ STARS_ANSWER_COST <= FREE_DAILY_MESSAGES/);
    expect(q).toMatch(/credits >= STARS_ANSWER_COST/);
    expect(q).toMatch(/token_balance: credits - STARS_ANSWER_COST/);
  });
  it("the page shows the cost line, the Send cost, and the 3× limit text", () => {
    const s = src("src/app/stars/StarsClient.tsx");
    expect(s).toMatch(/data-testid="stars-cost"/);
    expect(s).toMatch(/data-testid="stars-send-cost"/);
    expect(s).toMatch(/limit3\(/);
    expect(s).toMatch(/data-testid="stars-west-note"/);
    expect(s).toMatch(/data-testid="stars-edge"/);
  });
});
