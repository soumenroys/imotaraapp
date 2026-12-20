import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Owner 20 Dec 2026 (search / answer-engine check): the site description is the snippet under the title
// in search results. It must say what Imotara is, plainly — no vague poetry, no "AI", worldwide-true.
const src = readFileSync(join(__dirname, "..", "app", "layout.tsx"), "utf8");
const desc = src.match(/const SITE_DESCRIPTION =\s*"([^"]+)"/)?.[1] ?? "";

describe("site description (search snippet)", () => {
  it("is used as the default description", () => {
    expect(src).toMatch(/description: SITE_DESCRIPTION,/);
    expect(src).not.toMatch(/charitable exploration/);
  });
  it("says what it is, in a snippet-sized sentence", () => {
    expect(desc).toMatch(/emotional wellness companion/);
    expect(desc).toMatch(/22 languages/);
    expect(desc.length).toBeGreaterThan(110);
    expect(desc.length).toBeLessThanOrEqual(165);
  });
  it("never says AI and names no country", () => {
    expect(desc).not.toMatch(/\bAI\b/);
    expect(desc).not.toMatch(/India|₹/);
  });
});
