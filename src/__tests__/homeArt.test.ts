import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { HOME_GREETINGS } from "@/components/imotara/HomeArt";

// Owner 20 Dec 2026: home page pictures. The "Talk in your own language" band must show exactly
// Imotara's 22 languages (the same list the FAQ names), and the pictures stay decorative + calm.
const LANGS = ["en", "hi", "bn", "mr", "ta", "te", "gu", "pa", "kn", "ml", "or", "ur", "es", "fr", "de", "pt", "ru", "ar", "zh", "ja", "he", "id"];

describe("home pictures", () => {
  it("greets in exactly the 22 languages, once each", () => {
    expect(HOME_GREETINGS.map((g) => g.lang).sort()).toEqual([...LANGS].sort());
    expect(new Set(HOME_GREETINGS.map((g) => g.text)).size).toBe(22);
  });

  it("right-to-left greetings are marked rtl", () => {
    const rtl = HOME_GREETINGS.filter((g) => g.dir === "rtl").map((g) => g.lang).sort();
    expect(rtl).toEqual(["ar", "he", "ur"]);
  });

  it("every picture is hidden from screen readers and motion stops for reduced-motion users", () => {
    const art = readFileSync(join(__dirname, "..", "components", "imotara", "HomeArt.tsx"), "utf8");
    const svgs = art.match(/<svg /g)?.length ?? 0;
    expect(svgs).toBeGreaterThan(0);
    expect(art.match(/aria-hidden="true"/g)?.length).toBe(svgs);
    const home = readFileSync(join(__dirname, "..", "app", "HomeClient.tsx"), "utf8");
    expect(home).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*\.ha-float, \.ha-breathe, \.ha-twinkle, \.ha-sway \{ animation: none; \}/);
  });

  it("no word 'AI' in the new home text", () => {
    const home = readFileSync(join(__dirname, "..", "app", "HomeClient.tsx"), "utf8");
    const band = home.slice(home.indexOf("Talk in your own language") - 200, home.indexOf("Talk in your own language") + 400);
    expect(band).not.toMatch(/\bAI\b/);
  });
});
