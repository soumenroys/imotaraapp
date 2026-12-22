// #131 / #263 — owner 12 Dec 2026: "learning signal = reach/views until
// saves/shares mean ≥ 1". Measured 22 Dec on Instagram: engagement ÷ reach gave
// 'privacy' (10 people a post) the most turns and 'the-unsaid' (63 people a
// post) the fewest, so 4 of the next 6 posts were privacy.
import { describe, expect, it } from "vitest";
import { angleReport, angleScores, scoreBasis, turnsFor, type PostOutcome } from "@/lib/social/learning";

const post = (pool: string, o: Partial<PostOutcome>): PostOutcome => ({
  platform: "instagram", pool, saves: 0, shares: 0, reactions: 0, comments: 0, reach: null, impressions: null, ...o,
});
const five = (pool: string, o: Partial<PostOutcome>) => Array.from({ length: 6 }, () => post(pool, o));

// The 22 Dec shape: tiny reach with a few (team) reactions vs. real reach.
const today = [
  ...five("privacy", { reach: 10, reactions: 3 }),
  ...five("the-unsaid", { reach: 63, reactions: 4 }),
  ...five("quiet-hours", { reach: 14, reactions: 2 }),
];

describe("reach first while saves + shares are still tiny (#263)", () => {
  it("ranks on reach when the median post has < 1 save/share", () => {
    expect(scoreBasis(today, "instagram")).toBe("reach");
    const scores = angleScores(today).filter((s) => s.platform === "instagram");
    expect(scores[0].pool).toBe("the-unsaid");
    expect(scores.every((s) => s.basis === "reach")).toBe(true);
  });

  it("gives the widest-reaching angle the most turns — not the least-seen one", () => {
    const turns = turnsFor(["privacy", "the-unsaid", "quiet-hours"], angleScores(today), "instagram");
    expect(turns.get("the-unsaid")).toBe(3);
    expect(turns.get("privacy")).toBe(1);
  });

  it("says in the report that it ranks on reach and why", () => {
    expect(angleReport(angleScores(today), "instagram")).toMatch(/ranked on REACH/);
  });

  it("switches back to engagement rate once the median post earns ≥ 1 save/share", () => {
    const grown = [
      ...five("privacy", { reach: 100, saves: 5 }),
      ...five("the-unsaid", { reach: 400, saves: 2 }),
    ];
    expect(scoreBasis(grown, "instagram")).toBe("engagement");
    const scores = angleScores(grown).filter((s) => s.platform === "instagram");
    expect(scores[0].pool).toBe("privacy"); // 5% beats 0.5%
    expect(scores[0].basis).toBe("engagement");
  });

  it("decides per channel — one channel's saves never switch another's basis", () => {
    const mixed = [...today, ...five("privacy", { platform: "facebook", reach: 50, shares: 3 })];
    expect(scoreBasis(mixed, "instagram")).toBe("reach");
    expect(scoreBasis(mixed, "facebook")).toBe("engagement");
  });
});

describe("a lead that is noise tilts nothing (#263)", () => {
  it("keeps the rotation even when the best beats the worst by < 25%", () => {
    // 22 Dec Facebook: quiet-hours 10.03% vs privacy 9.92% got 3:1 before this.
    const fb = [
      ...Array.from({ length: 7 }, () => post("quiet-hours", { platform: "facebook", reach: 100, shares: 2, reactions: 4 })),
      ...Array.from({ length: 9 }, () => post("privacy", { platform: "facebook", reach: 100, shares: 2, reactions: 3.9 })),
    ];
    const turns = turnsFor(["quiet-hours", "privacy"], angleScores(fb), "facebook");
    expect(turns.get("quiet-hours")).toBe(1);
    expect(turns.get("privacy")).toBe(1);
  });

  it("still tilts when the lead is real", () => {
    const turns = turnsFor(["privacy", "the-unsaid", "quiet-hours"], angleScores(today), "instagram");
    expect(turns.get("the-unsaid")).toBe(3); // 63 vs 10 people a post
  });
});
