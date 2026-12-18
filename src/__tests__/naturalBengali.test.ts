import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  isNaturalBengaliOn, NATURAL_BN_INSTRUCTION, BN_EXAMPLE_REWRITES, applyNaturalBengali,
} from "@/lib/imotara/naturalBengali";

const routeSrc = fs.readFileSync(path.join(__dirname, "../app/api/chat-reply/route.ts"), "utf8");
// The route's string literals escape double quotes; compare in that form.
const asInSource = (s: string) => s.replace(/"/g, '\\"');

// Hindi (and Hindi-flavoured) words that crept into the old samples.
const HINDI = /\b(sach+i+|kabkhono|kabhi|jitota|luka|kaatye|faraq|dard|matlab|baat|jaldi|andar|galti|duniya|kahin|haar|kaam)\b/i;

describe("#254 natural Bengali switch", () => {
  it("is off unless IMOTARA_NATURAL_BN=on", () => {
    expect(isNaturalBengaliOn({})).toBe(false);
    expect(isNaturalBengaliOn({ IMOTARA_NATURAL_BN: "off" })).toBe(false);
    expect(isNaturalBengaliOn({ IMOTARA_NATURAL_BN: " ON " })).toBe(true);
  });

  it("covers all 79 samples and each old sample really is in the route (no dead rewrite)", () => {
    expect(BN_EXAMPLE_REWRITES.length).toBe(79);
    for (const [oldText] of BN_EXAMPLE_REWRITES) {
      expect(routeSrc.includes(asInSource(oldText)), oldText).toBe(true);
    }
  });

  it("no Bengali sample in the route is left out except the 4 input-pattern lists", () => {
    const all = routeSrc.match(/Bengali: '.*?'(?=[,;"]|\s*$)/gm) ?? [];
    const covered = new Set(BN_EXAMPLE_REWRITES.map(([o]) => asInSource(o)));
    const left = all.filter((s) => ![...covered].some((c) => c.startsWith(s)));
    // 1077 gender note + the 'ki korbo' / 'atke porechhi' input lists — what USERS type, kept.
    expect(left.length).toBeLessThanOrEqual(4);
  });

  it("new samples are Bengali script, no Hindi words, no তুই", () => {
    for (const [, newText] of BN_EXAMPLE_REWRITES.slice(1)) {
      const body = newText.slice("Bengali: '".length, -1);
      expect(/[\u0980-\u09FF]/.test(body), body).toBe(true);
      expect(HINDI.test(body), body).toBe(false);
      expect(/তুই|তোর|তোকে/.test(body), body).toBe(false);
      expect(body.includes("'"), body).toBe(false);
    }
  });

  it("keeps the [X] [Y] [Z] placeholders", () => {
    const p = BN_EXAMPLE_REWRITES.find(([o]) => o.includes("[X]"));
    expect(p?.[1]).toMatch(/\[X\].*\[Y\].*\[Z\]/);
  });

  it("applyNaturalBengali swaps samples and leaves other text alone", () => {
    const [o, n] = BN_EXAMPLE_REWRITES[5];
    const text = `before\n  ${o}\n  Hindi: 'x'\nafter`;
    expect(applyNaturalBengali(text)).toBe(`before\n  ${n}\n  Hindi: 'x'\nafter`);
    expect(applyNaturalBengali("nothing here")).toBe("nothing here");
  });

  it("the extra instruction keeps তুমি rules intact and names the Hindi words", () => {
    expect(NATURAL_BN_INSTRUCTION).toMatch(/চলিত/);
    expect(NATURAL_BN_INSTRUCTION).toMatch(/matlab/);
    expect(NATURAL_BN_INSTRUCTION).not.toMatch(/তুই/);
  });

  it("route: switch off ⇒ prompt untouched; only Bengali turns use it", () => {
    expect(routeSrc).toMatch(/const naturalBn = resolvedLang === "bn" && isNaturalBengaliOn\(\);/);
    expect(routeSrc).toMatch(/const mainPrompt = naturalBn \? applyNaturalBengali\(prompt\) : prompt;/);
    expect(routeSrc).toMatch(/romanizedPrompt \?\? mainPrompt/);
    expect(routeSrc).not.toMatch(/romanizedPrompt \?\? prompt\b/);
  });
});
