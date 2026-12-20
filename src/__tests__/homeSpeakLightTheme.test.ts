import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

/**
 * Owner, 20 Dec 2026: on the home page in the LIGHT theme the "Speak" button and the
 * "Start here — type or tap Speak" chip were almost unreadable. Cause: the light theme
 * remaps the -200/-300 colour shades (globals.css) but not -100, so text-sky-100 /
 * text-emerald-100 stayed near-white on a pale background. Fix: dark text for light,
 * the original light text kept for dark via the dark: variant.
 */
const src = readFileSync(path.join(__dirname, "..", "components", "imotara", "FirstMessageBox.tsx"), "utf8");
const classOf = (marker: string) => {
  const i = src.indexOf(marker);
  expect(i).toBeGreaterThan(-1);
  const m = src.slice(i, i + 900).match(/className="([^"]+)"/);
  expect(m).not.toBeNull();
  return m![1].split(/\s+/);
};

describe("home Speak button + Start-here chip are readable in both themes", () => {
  it("Speak: dark text in light theme, original light text only in dark theme", () => {
    const c = classOf('data-testid="landing-speak"');
    expect(c).toContain("text-sky-800");
    expect(c).toContain("dark:text-sky-100");
    expect(c).not.toContain("text-sky-100");
  });

  it("Start-here chip: same rule", () => {
    const c = classOf('data-testid="start-here"');
    expect(c).toContain("text-emerald-800");
    expect(c).toContain("dark:text-emerald-100");
    expect(c).not.toContain("text-emerald-100");
  });
});
