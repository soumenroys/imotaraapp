import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { packPrice, packPriceGuide, tokenLineWhen, tokenReasonLabel } from "@/lib/imotara/tokenLabels";

describe("#361 step 24 token page words", () => {
  it("every spend / grant reason the server writes has a plain label (never the raw code)", () => {
    for (const r of ["chat_reply", "story_voice", "yoga_voice", "stars_question", "stars_reading", "mindset_insight",
      "connect_notes", "connect_translation", "connect_free_companion", "welcome", "old_credits", "refund", "family_return"]) {
      const l = tokenReasonLabel(r);
      expect(l).not.toBe("Other");
      expect(l).not.toMatch(/_/);
    }
    expect(tokenReasonLabel("something_new")).toBe("Other");
    expect(tokenReasonLabel("pack", "tokens_v2_1800")).toBe("Pack 1,800");
    expect(tokenReasonLabel("pack", null)).toBe("Pack");
  });
  it("today / yesterday / date", () => {
    const now = new Date(2027, 0, 2, 15, 0);
    expect(tokenLineWhen(new Date(2027, 0, 2, 14, 2).toISOString(), now)).toBe("Today 14:02");
    expect(tokenLineWhen(new Date(2027, 0, 1, 9, 0).toISOString(), now)).toBe("Yesterday");
    expect(tokenLineWhen(new Date(2026, 11, 31, 9, 0).toISOString(), now)).toBe("31 Dec");
    expect(tokenLineWhen("bad", now)).toBe("");
  });
  it("rupees always; a rough US$ guide only outside India", () => {
    expect(packPrice(179_900)).toBe("₹1,799");
    expect(packPriceGuide(9_900, "IN")).toBeNull();
    expect(packPriceGuide(9_900, null)).toBeNull();
    expect(packPriceGuide(9_900, "US")).toBe("about US$1.16");
    expect(packPriceGuide(179_900, "GB")).toBe("about US$21");
  });
  it("the page never shows chat text, no 'AI' word, and the under-18 tick blocks buying", () => {
    const src = readFileSync("src/app/tokens/page.tsx", "utf8");
    expect(src).toMatch(/never what was said/);
    expect(src).not.toMatch(/\bAI\b|chatbot/);
    expect(src).toMatch(/disabled=\{!pack \|\| busy \|\| \(minor && !guardianOk\)\}/);
    expect(src).toMatch(/Always a free way to talk/);
  });
});
