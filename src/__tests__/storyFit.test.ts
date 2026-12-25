// storyFit (owner 25 Dec 2026): stop forcing stories. Switch IMOTARA_REPLY_STORY_FIT — off ⇒ exactly as before.
import fs from "fs";
import path from "path";
import { afterEach, describe, expect, it } from "vitest";
import { isBereavementStory, verifiedStoriesFor } from "@/lib/ai/orchestrator/mythologyEngine";
import { momentOf } from "@/lib/imotara/replyKnow";
import { QUOTE_FIT_FREQUENCY, STORY_FIT_HEADER, STORY_FIT_LINE, isStoryFitOn, storyFitOk } from "@/lib/imotara/storyFit";

const LANGS = ["en", "bn", "hi", "mr", "ur", "te", "pa", "ml", "gu", "ta", "kn", "or", "fr", "es", "de", "pt", "ru", "ar", "he", "zh", "ja", "id"];
const route = fs.readFileSync(path.join(__dirname, "../app/api/chat-reply/route.ts"), "utf8");
const saved = { ...process.env };
afterEach(() => { process.env = { ...saved }; });

describe("switch + language gate", () => {
  it("off by default", () => {
    expect(isStoryFitOn({})).toBe(false);
    expect(storyFitOk("en", {})).toBe(false);
  });
  it("on ⇒ only for languages in the tested list", () => {
    const env = { IMOTARA_REPLY_STORY_FIT: "on", IMOTARA_REPLY_QUALITY_LANGS: "en,bn,hi,fr" };
    expect(storyFitOk("en", env)).toBe(true);
    expect(storyFitOk("fr", env)).toBe(true);
    expect(storyFitOk("gu", env)).toBe(false);
    expect(storyFitOk("ta", env)).toBe(false);
  });
});

describe("death stories only for grief (noDeath)", () => {
  it("noDeath leaves out every story about a death, in every language and many seeds", () => {
    for (const lang of LANGS) for (let seed = 0; seed < 60; seed++) {
      const out = verifiedStoriesFor(lang, seed * 37 + 11, [], { mix: true, noDeath: true }) ?? [];
      expect(out.length).toBeGreaterThan(0);
      for (const s of out) expect(isBereavementStory(s.text), `${lang} ${seed}: ${s.text.slice(0, 60)}`).toBe(false);
    }
  });
  it("grieving a death still gets the death stories (bereaved wins)", () => {
    let seen = 0;
    for (const lang of LANGS) for (let seed = 0; seed < 10; seed++)
      seen += (verifiedStoriesFor(lang, seed, [], { mix: true, bereaved: true, noDeath: true }) ?? []).filter((s) => isBereavementStory(s.text)).length;
    expect(seen).toBeGreaterThan(0);
  });
  it("noDeath false ⇒ exactly the old list", () => {
    for (const lang of LANGS) for (let seed = 0; seed < 20; seed++) {
      const o = { wholeWord: true, keepCount: true, mix: true };
      expect(verifiedStoriesFor(lang, seed, ["krishna"], { ...o, noDeath: false })).toEqual(verifiedStoriesFor(lang, seed, ["krishna"], o));
    }
  });
});

describe("relief is a no-story moment (code part, en / bn / hi)", () => {
  it.each(["okay. talking to you helped a bit", "I feel a bit lighter now", "হালকা লাগছে", "अब थोड़ा हल्का लग रहा है"])("%s", (t) => {
    expect(momentOf(t)).toBe("relief");
  });
  it("'I don't feel better' is not relief", () => {
    expect(momentOf("I don't feel better at all")).not.toBe("relief");
  });
});

describe("the lines", () => {
  it("final-check line names the no-story moments", () => {
    for (const w of ["most replies have no story", "angry", "don't matter", "feel a bit better", "decided what to do", "dying", "When in doubt, no story"])
      expect(STORY_FIT_LINE).toContain(w);
  });
  it("header and quote frequency never invite stories", () => {
    expect(STORY_FIT_HEADER).not.toMatch(/generously/i);
    expect(QUOTE_FIT_FREQUENCY).toMatch(/at most once in a conversation/);
    expect(QUOTE_FIT_FREQUENCY).not.toMatch(/1 in 3/);
  });
});

describe("route wiring — every change sits behind storyFit", () => {
  it("one storyFit flag, from storyFitOk(resolvedLang)", () => {
    expect(route).toContain("const storyFit = storyFitOk(resolvedLang);");
  });
  it("both story pickers pass noDeath: storyFit", () => {
    expect(route.match(/bereaved: storyBereaved, noDeath: storyFit \}/g)?.length).toBe(2);
  });
  it("relief blocks the story only under storyFit", () => {
    expect(route).toContain('const storyRelief = storyFit && momentOf(String(lastUserText)) === "relief";');
    expect(route).toContain("const verifiedStoriesPicked = storyRelief ? [] : varietyOn");
  });
  it("prompt lines switch only under storyFit; the old wording stays for off", () => {
    expect(route).toContain('storyFit ? STORY_FIT_HEADER : "MYTHOLOGY AND WISDOM STORIES (use generously');
    expect(route).toContain(': storyFit ? "" : "ENCOURAGEMENT EXCEPTION:');
    expect(route).toContain("storyFit ? QUOTE_FIT_FREQUENCY : `FREQUENCY: Roughly ${storyConfig.quoteFrequency}");
    expect(route).toContain('storyFit && verifiedStories && verifiedStories.length > 0 ? STORY_FIT_LINE : ""');
  });
  it("the final-check line sits before \"Now write\"", () => {
    const a = route.indexOf("? STORY_FIT_LINE :");
    const b = route.indexOf('"Now write " + effectiveCompanionName');
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(b);
  });
});
