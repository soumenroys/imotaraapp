// #214b (owner 21 Dec 2026): ⑤ home pages show the approved #214 wording as a short block (title +
// welcome line + 4 points); ③ the ⓘ beside the Imotara name opens a card with all 6 points.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { HOME_DIFFERENT_TIPS } from "@/components/imotara/WhyDifferent";
import { DIFFERENT, DIFFERENT_TIP_COUNT } from "@/lib/imotara/imotaraDifferentStrings";

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("#214b why Imotara is different — web", () => {
  it("home block = 4 of the approved points: feelings · crisis numbers · 22 languages · gentle questions", () => {
    expect([...HOME_DIFFERENT_TIPS]).toEqual([0, 1, 2, 4]);
    expect(DIFFERENT.en.tips[0]).toMatch(/listens for how you feel/);
    expect(DIFFERENT.en.tips[1]).toMatch(/help numbers for your country/);
    expect(DIFFERENT.en.tips[2]).toMatch(/22 languages/);
    expect(DIFFERENT.en.tips[4]).toMatch(/Gentle questions/);
  });

  it("every home page shows the block in its own language, once", () => {
    expect(src("src/app/HomeClient.tsx").match(/<WhyDifferentBlock lang="en" \/>/g)).toHaveLength(1);
    for (const l of ["bn", "hi", "ta"]) {
      const page = src(`src/app/${l}/page.tsx`);
      expect(page.match(new RegExp(`<WhyDifferentBlock lang="${l}" />`, "g"))).toHaveLength(1);
      expect(DIFFERENT[l]).toBeDefined();
    }
  });

  it("the ⓘ card lists all six points and sits beside the name, outside the home link", () => {
    const comp = src("src/components/imotara/WhyDifferent.tsx");
    expect(comp).toMatch(/t\.tips\.map/);
    expect(DIFFERENT_TIP_COUNT).toBe(6);
    const header = src("src/components/SiteHeader.tsx");
    const linkEnd = header.indexOf("</Link>", header.indexOf('aria-label="Imotara home"'));
    expect(header.indexOf("<WhyDifferentInfo fixedLang=")).toBeGreaterThan(linkEnd);
    // on /bn, /hi, /ta the card follows the page's language
    expect(header).toMatch(/WhyDifferentInfo fixedLang=\{\/\^\\\/\(bn\|hi\|ta\)/);
  });

  it("no 'AI' word and no other product named, in any language", () => {
    for (const [lang, t] of Object.entries(DIFFERENT)) {
      const all = [t.welcome, t.tipTitle, ...t.tips].join(" ");
      expect(all, lang).not.toMatch(/\bAI\b|ChatGPT|Gemini|OpenAI|Claude|Copilot/);
    }
  });
});
