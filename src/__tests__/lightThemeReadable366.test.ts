// #366 (owner 31 Dec 2026): "in light mode, when a menu item is highlighted the
// text inside often can't be read".
//
// globals.css inverts the zinc palette variables in light mode because this is
// a dark-first app that uses zinc utilities for TEXT. Light-first BACKGROUNDS
// (above all hover:bg-zinc-100 on the ☰ menu rows) then turned dark slate
// behind dark text (≈1.2:1). These checks read the real stylesheet.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const css = readFileSync(join(__dirname, "..", "app", "globals.css"), "utf8");
const header = readFileSync(join(__dirname, "..", "components", "SiteHeader.tsx"), "utf8");

function lum(hex: string): number {
  const h = hex.replace("#", "");
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const ratio = (a: string, b: string) => {
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

describe("#366 light theme stays readable", () => {
  it("menu-row highlights (hover/focus/active on zinc-50/100/200) get soft light tints", () => {
    for (const sel of [
      String.raw`.hover\:bg-zinc-100:hover`,
      String.raw`.hover\:bg-zinc-50:hover`,
      String.raw`.hover\:bg-zinc-200:hover`,
      String.raw`.focus-visible\:bg-zinc-100:focus-visible`,
    ]) {
      expect(css).toContain(`html[data-theme="light"] ${sel}`);
    }
    expect(css).toMatch(/html\[data-theme="light"\] \.bg-zinc-100\s*\{ background-color: rgba\(15, 23, 42, 0\.06\)/);
  });

  it("the ☰ menu rows still use those classes (so the rule above is what protects them)", () => {
    expect(header).toMatch(/MENU_ROW_IDLE = "[^"]*hover:bg-zinc-100/);
  });

  it("the plain-background rules sit ABOVE the component overrides (quota card keeps its tint)", () => {
    expect(css.indexOf(String.raw`html[data-theme="light"] .bg-zinc-100 `)).toBeLessThan(css.indexOf(`html[data-theme="light"] .im-quota-card`));
  });

  it("light zinc-600 text is ≥ 4.5:1 on the light page", () => {
    const m = css.match(/--color-zinc-600:\s*(#[0-9a-f]{6})/i);
    expect(m).not.toBeNull();
    expect(ratio(m![1], "#f8fafc")).toBeGreaterThanOrEqual(4.5);
    expect(ratio(m![1], "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });

  it("a dark button with white text stays dark in light (login 'Sign in' was white on white)", () => {
    expect(css).toContain(`html[data-theme="light"] .bg-zinc-900.text-white { background-color: #0f172a; }`);
  });

  it("pictures of the dark app keep the real palette", () => {
    expect(css).toContain(`html[data-theme="light"] .im-keep-dark`);
    expect(readFileSync(join(__dirname, "..", "app", "tutorial", "page.tsx"), "utf8")).toContain("im-keep-dark");
  });
});
