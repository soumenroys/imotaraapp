// 02 Jan 2027 (owner): the blog's Videos section (src/data/videoLibrary.ts). Pins what breaks quietly:
// a missing thumbnail, a slug that collides with a topic page, a post mapping that points nowhere,
// a topic missing from llms.txt, and the wording rules.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import {
  VIDEO_LIBRARY,
  VIDEO_CATEGORIES,
  POST_VIDEO_CATEGORY,
  activeCategories,
  videoThumb,
  videosIn,
  videoDuration,
} from "@/data/videoLibrary";
import { getAllPosts } from "@/lib/blog";
import { buildMoreSections } from "@/components/SiteHeader";
import { MENU_LANG_CODES, menuStrings } from "@/lib/imotara/menuStrings";

const ROOT = process.cwd();

describe("blog Videos section", () => {
  it("every public video is listed once (54 on 02 Jan 2027, only ever more)", () => {
    expect(VIDEO_LIBRARY.length).toBeGreaterThanOrEqual(54);
    expect(new Set(VIDEO_LIBRARY.map((x) => x.youtubeId)).size).toBe(VIDEO_LIBRARY.length);
    for (const x of VIDEO_LIBRARY) expect(x.youtubeId).toMatch(/^[A-Za-z0-9_-]{11}$/);
  });

  it("slugs are unique, URL-safe and never the same as a topic page", () => {
    const slugs = VIDEO_LIBRARY.map((x) => x.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    const cats = new Set(VIDEO_CATEGORIES.map((c) => c.key));
    for (const s of slugs) {
      expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(cats.has(s as never), s).toBe(false);
    }
  });

  it("every video has our own thumbnail copy, a real date and a length", () => {
    for (const x of VIDEO_LIBRARY) {
      expect(fs.existsSync(path.join(ROOT, "public", videoThumb(x))), videoThumb(x)).toBe(true);
      expect(Number.isNaN(Date.parse(x.uploadDate)), x.uploadDate).toBe(false);
      expect(x.uploadDate).toMatch(/[+-]\d\d:\d\d$/);
      expect(x.seconds).toBeGreaterThan(0);
      expect(videoDuration(x)).toMatch(/^PT(\d+M)?\d+S$/);
    }
  });

  it("every video sits in a known topic; each topic page lists newest first", () => {
    const keys = new Set(VIDEO_CATEGORIES.map((c) => c.key));
    for (const x of VIDEO_LIBRARY) expect(keys.has(x.category), x.slug).toBe(true);
    for (const c of activeCategories()) {
      const d = videosIn(c.key).map((x) => x.uploadDate);
      expect(d).toEqual([...d].sort().reverse());
    }
  });

  it("wording rules: no AI/chatbot/bot, no therapy, no cure claims, no 'pen friend'", () => {
    const text = [
      ...VIDEO_LIBRARY.flatMap((x) => [x.title, x.description]),
      ...VIDEO_CATEGORIES.flatMap((c) => [c.name, c.seoTitle, c.blurb]),
    ];
    for (const t of text) {
      expect(t, t).not.toMatch(/\bAI\b|chatbot|\bbots?\b|therap|counselling|\bCBT\b|\bDBT\b|evidence-based|pen friend|\bcures?\b|\bheals?\b/i);
    }
  });

  it("each post mapping points at a real post (slug or translation group)", () => {
    const posts = getAllPosts();
    const known = new Set([...posts.map((p) => p.slug), ...posts.flatMap((p) => (p.translationGroup ? [p.translationGroup] : []))]);
    for (const k of Object.keys(POST_VIDEO_CATEGORY)) expect(known.has(k), k).toBe(true);
  });

  it("llms.txt names the hub and every topic that has videos", () => {
    const llms = fs.readFileSync(path.join(ROOT, "public", "llms.txt"), "utf8");
    expect(llms).toContain("https://www.imotara.com/blog/videos\n");
    for (const c of activeCategories()) expect(llms, c.key).toContain(`https://www.imotara.com/blog/videos/${c.key}\n`);
  });

  it("☰ More has Videos, right after Blog, in all 22 languages", () => {
    expect(MENU_LANG_CODES.length).toBe(22);
    for (const l of MENU_LANG_CODES) expect(menuStrings(l).videos, l).toBeTruthy();
    expect(new Set(MENU_LANG_CODES.map((l) => menuStrings(l).videos)).size).toBeGreaterThan(15);
    const more = buildMoreSections({ orgHref: null, shareLabel: "x" })[2].items.map((i) => ("href" in i ? i.href : ""));
    expect(more.indexOf("/blog/videos")).toBe(more.indexOf("/blog") + 1);
  });
});
