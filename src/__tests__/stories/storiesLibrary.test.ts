// #360 Stories library: the data, the filters, the read marks and the 22-language words.
import { describe, expect, it } from "vitest";
import raw from "@/data/stories/stories.json";
import { ALL_SUB_KEYS, FEELINGS, REGIONS, SUBS, dailyOrder, filterStories, nextStory, subKey, visibleFor, type Story } from "@/lib/stories/catalog";
import { EN_STORIES, STORIES_LANG_CODES, fill, storiesLang } from "@/lib/stories/i18n";
import { FEELING_ART, REGION_ART } from "@/lib/stories/art";

const ALL = raw as Story[];
const none = new Set<string>();

describe("#360 story data", () => {
  it("holds the 865 owner-approved stories, each complete and filed under a known region + sub-filter", () => {
    expect(ALL.length).toBe(865);
    expect(new Set(ALL.map((s) => s.id)).size).toBe(ALL.length);
    for (const s of ALL) {
      expect(REGIONS).toContain(s.region);
      expect(SUBS[s.region]).toContain(s.sub);
      expect(s.feelings.length).toBeGreaterThan(0);
      for (const f of s.feelings) expect(FEELINGS).toContain(f);
      expect(s.paras.length).toBeGreaterThan(0);
      expect(s.teaches.length).toBeGreaterThan(20);
      expect(s.minutes).toBeGreaterThanOrEqual(1);
      expect(s.minutes).toBeLessThanOrEqual(8);
    }
  });

  it("keeps the counts the owner saw on the mock-up (India 358 · Europe 169 · Africa 99 · Asia 96 · Middle East 87 · Americas 56)", () => {
    const by = (r: string) => ALL.filter((s) => s.region === r).length;
    expect([by("india"), by("europe"), by("africa"), by("asia"), by("me"), by("americas")]).toEqual([358, 169, 99, 96, 87, 56]);
  });

  it("never says AI / bot / therapy, has no markdown marks or links left in what people read", () => {
    for (const s of ALL) {
      const t = [s.title, ...s.paras, s.teaches].join(" ");
      expect(t, s.id).not.toMatch(/\bAI\b|\bchatbot\b|\bbot\b|therap/i);
      expect(t, s.id).not.toMatch(/\*\*|https?:\/\//);
    }
  });

  it("each part of a read-aloud fits one voice request (/api/tts takes up to 8,000 characters)", () => {
    for (const s of ALL) for (const p of [`${s.title}.\n\n${s.paras[0]}`, ...s.paras, s.teaches]) expect(p.length, s.id).toBeLessThan(8000);
  });
});

describe("#360 filters, read marks, next story", () => {
  it("hides the 'teen: no' stories for 13–17 (owner answer ③) and only those", () => {
    const adults = ALL.filter((s) => !s.teen).map((s) => s.id).sort();
    expect(adults).toEqual(["bs-045", "ee-014", "ee-035"]);
    expect(visibleFor(ALL, true).length).toBe(ALL.length - 3);
    expect(visibleFor(ALL, false).length).toBe(ALL.length);
  });

  it("feeling, region, sub-filter, 'Not read yet' and 'Saved' all narrow the list", () => {
    const hope = filterStories(ALL, { feel: "hope", region: "all", sub: null }, none, none);
    expect(hope.every((s) => s.feelings.includes("hope"))).toBe(true);
    const eu = filterStories(ALL, { feel: null, region: "europe", sub: "nordic" }, none, none);
    expect(eu.length).toBeGreaterThan(0);
    expect(eu.every((s) => s.region === "europe" && s.sub === "nordic")).toBe(true);
    const read = new Set(eu.slice(0, 3).map((s) => s.id));
    const unread = filterStories(ALL, { feel: null, region: "europe", sub: "nordic", unreadOnly: true }, read, none);
    expect(unread.length).toBe(eu.length - 3);
    expect(unread.some((s) => read.has(s.id))).toBe(false);
    const saved = new Set(["vu-001"]);
    expect(filterStories(ALL, { feel: null, region: "all", sub: null, savedOnly: true }, none, saved).map((s) => s.id)).toEqual(["vu-001"]);
  });

  it("'Next story' shares the first feeling and prefers one not read yet", () => {
    const cur = ALL[0];
    const n1 = nextStory(ALL, cur, none)!;
    expect(n1.id).not.toBe(cur.id);
    expect(n1.feelings).toContain(cur.feelings[0]);
    const n2 = nextStory(ALL, cur, new Set([n1.id]))!;
    expect(n2.id).not.toBe(n1.id);
  });

  it("the daily order is the same all day and different the next", () => {
    const a = dailyOrder(ALL, "2026-12-30").map((s) => s.id);
    expect(dailyOrder(ALL, "2026-12-30").map((s) => s.id)).toEqual(a);
    expect(dailyOrder(ALL, "2026-12-31").map((s) => s.id)).not.toEqual(a);
    expect([...a].sort()).toEqual(ALL.map((s) => s.id).sort());
  });

  it("every feeling and region has its drawing", () => {
    for (const f of FEELINGS) expect(FEELING_ART[f]?.svg).toBeTruthy();
    for (const r of REGIONS) expect(REGION_ART[r]?.svg).toBeTruthy();
  });
});

describe("#360 the page in 22 languages", () => {
  it("has all 22 languages", () => {
    expect(STORIES_LANG_CODES.sort()).toEqual(["ar", "bn", "de", "en", "es", "fr", "gu", "he", "hi", "id", "ja", "kn", "ml", "mr", "or", "pa", "pt", "ru", "ta", "te", "ur", "zh"]);
  });

  for (const code of STORIES_LANG_CODES.filter((c) => c !== "en")) {
    it(`${code}: every word is translated and keeps its {placeholders}`, () => {
      const L = storiesLang(code);
      for (const [k, en] of Object.entries(EN_STORIES.ui)) {
        const t = (L.ui as unknown as Record<string, string>)[k];
        expect(t, `${code}.ui.${k}`).toBeTruthy();
        if (!["free", "minutes"].includes(k) && en.length > 6) expect(t, `${code}.ui.${k} is still English`).not.toBe(en);
        for (const ph of en.match(/\{\w+\}/g) ?? []) expect(t, `${code}.ui.${k}`).toContain(ph);
      }
      for (const f of FEELINGS) expect(L.feelings[f], `${code}.${f}`).toBeTruthy(); // "Courage" is French too
      for (const r of REGIONS) expect(L.regions[r], `${code}.${r}`).toBeTruthy(); // "Europe" is French too
      for (const key of ALL_SUB_KEYS) expect(L.subs[key], `${code}.${key}`).toBeTruthy();
      const all = [...Object.values(L.ui), ...Object.values(L.feelings), ...Object.values(L.regions), ...Object.values(L.subs)].join(" ");
      expect(all).not.toMatch(/\bAI\b|chatbot|\bbot\b|therap/i);
    });
  }

  it("the chat line carries the story title, and a sub-filter name exists for every sub", () => {
    for (const code of STORIES_LANG_CODES) expect(fill(storiesLang(code).ui.talkDraft, { title: "X-TITLE" }, storiesLang(code))).toContain("X-TITLE");
    for (const [r, subs] of Object.entries(SUBS)) for (const s of subs) expect(EN_STORIES.subs[subKey(r, s)]).toBeTruthy();
  });
});
