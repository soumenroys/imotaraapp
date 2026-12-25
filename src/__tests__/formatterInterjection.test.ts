// 25 Dec 2026: the formatter's leading-interjection strip turned "Oh no, I can see why…" into "no, I can see why…".
import { describe, expect, it } from "vitest";
import { formatImotaraReply } from "@/lib/imotara/response/responseFormatter";

describe("leading interjection that is part of the sentence is kept", () => {
  const cases = [
    "Oh no, I can see why you'd want to pull back after all this. That really hurts.",
    "Oh, that's so discouraging—putting in all that time and feeling like nothing stuck.",
  ];
  for (const raw of cases) {
    it(raw.slice(0, 30), () => {
      for (const intent of [undefined, "emotional"] as const) {
        const out = formatImotaraReply({ raw, lang: "en", seed: "x", intent });
        expect(out).not.toMatch(/^(?:no,|that's|that’s)/);
        expect(out).toMatch(/Oh no, I can see|Oh, that's so discouraging/);
      }
    });
  }
  it("a separate interjection is still removed", () => {
    const out = formatImotaraReply({ raw: "Hmm. That sounds like a long, heavy day for you.", lang: "en", seed: "x" });
    expect(out).not.toMatch(/^Hmm\. That sounds/);
  });
});
