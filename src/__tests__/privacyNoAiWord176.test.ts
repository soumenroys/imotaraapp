import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

// #176 (owner, 1 Dec 2026): the privacy policy keeps the MEANING the law needs — replies are automatic,
// made by software, not by a person — without the word "AI" / "artificial intelligence" (owner's rule).
// Owner's wording: "...sent to Imotara's service provider that generates the reply".
const SRC = fs.readFileSync(path.join(process.cwd(), "src/app/privacy/page.tsx"), "utf8");

describe("#176 privacy policy — automated replies, no 'AI' word", () => {
  it("says the replies are automatic and not written by a person", () => {
    expect(SRC).toContain("generated automatically by language software, not written by a");
    expect(SRC).toContain("Imotara&apos;s service provider that generates the reply");
  });
  it("never uses 'artificial intelligence' or 'AI' in the visible text", () => {
    const visible = SRC.replace(/\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
    expect(visible).not.toMatch(/artificial intelligence/i);
    expect(visible).not.toMatch(/>[^<{]*\bAI\b[^<]*</);
  });
});
