// src/__tests__/homeFirstMinute.test.ts
// 🔑 #298 (owner 21 Dec 2026, P1-3 "first minute"): before a first-time visitor could type, they met an
// English welcome screen (even on the Bengali page), a "personalise your companion" bar pointing to Settings,
// a data notice that covered Send/Speak on small phones, and on /bn /hi /ta no message box at all.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { pageLangOf } from "@/components/legal/ConsentGateMount";
import { HOME_BOX_COPY } from "@/lib/imotara/homeBoxCopy";

const read = (p: string) => readFileSync(p, "utf8");

describe("the welcome screen speaks the page's language", () => {
  it("language home pages", () => {
    expect(pageLangOf("/bn")).toBe("bn");
    expect(pageLangOf("/hi")).toBe("hi");
    expect(pageLangOf("/ta")).toBe("ta");
  });
  it("everything else stays English until a language is chosen (owner: Auto stays English)", () => {
    for (const p of ["/", "/chat", "/tv", "/blog/x", "/bnx", "", null, undefined]) expect(pageLangOf(p)).toBeUndefined();
  });
  it("a chosen language still wins", () => {
    expect(read("src/components/legal/ConsentGateMount.tsx")).toMatch(/lang=\{lang \?\? pageLangOf\(pathname\)\}/);
  });
});

describe("nothing pops up before the first message", () => {
  it.each(["src/components/imotara/FirstVisitBanner.tsx", "src/components/imotara/LocalDataNotice.tsx"])("%s waits for the first send", (f) => {
    const s = read(f);
    expect(s).toMatch(/FIRST_MSG_SEEN_KEY/);
    expect(s).toMatch(/hasTalked\)/);
  });
});

describe("the message box comes first", () => {
  it("English home: the box comes before the description", () => {
    const s = read("src/app/HomeClient.tsx");
    expect(s.indexOf('<FirstMessageBox from="home"')).toBeLessThan(s.indexOf("Imotara listens quietly"));
  });
  it.each(["bn", "hi", "ta"] as const)("/%s has the box, in its own language, right under the headline", (l) => {
    const s = read(`src/app/${l}/page.tsx`);
    const box = s.indexOf(`<FirstMessageBox from="home_${l}"`);
    expect(box).toBeGreaterThan(s.indexOf("</h1>"));
    expect(s).toContain(`copy={HOME_BOX_COPY.${l}}`);
    const c = HOME_BOX_COPY[l];
    for (const v of [c.label, c.placeholder, c.send, c.speak, c.start, c.footer]) expect(v && !/[A-Za-z]{3,}/.test(v)).toBe(true);
  });
  it("no 'AI' in the new words", () => {
    expect(JSON.stringify(HOME_BOX_COPY)).not.toMatch(/\bAI\b/);
  });
});
