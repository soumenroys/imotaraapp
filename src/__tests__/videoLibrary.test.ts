// 02 Jan 2027 (owner): the blog's Videos section (src/data/videoLibrary.ts). Pins what breaks quietly:
// a missing thumbnail, a slug that collides with a topic page, a post mapping that points nowhere,
// a topic missing from llms.txt, and the wording rules.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import {
  ALL_VIDEOS,
  publicVideos,
  newestVideos,
  videoBySlug,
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
    expect(ALL_VIDEOS.length).toBeGreaterThanOrEqual(54);
    expect(new Set(ALL_VIDEOS.map((x) => x.youtubeId)).size).toBe(ALL_VIDEOS.length);
    for (const x of ALL_VIDEOS) expect(x.youtubeId).toMatch(/^[A-Za-z0-9_-]{11}$/);
  });

  it("slugs are unique, URL-safe and never the same as a topic page", () => {
    const slugs = ALL_VIDEOS.map((x) => x.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    const cats = new Set(VIDEO_CATEGORIES.map((c) => c.key));
    for (const s of slugs) {
      expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(cats.has(s as never), s).toBe(false);
    }
  });

  it("every video has our own thumbnail copy, a real date and a length", () => {
    for (const x of ALL_VIDEOS) {
      expect(fs.existsSync(path.join(ROOT, "public", videoThumb(x))), videoThumb(x)).toBe(true);
      expect(Number.isNaN(Date.parse(x.uploadDate)), x.uploadDate).toBe(false);
      expect(x.uploadDate).toMatch(/[+-]\d\d:\d\d$/);
      expect(x.seconds).toBeGreaterThan(0);
      expect(videoDuration(x)).toMatch(/^PT(\d+M)?\d+S$/);
    }
  });

  it("every video sits in a known topic; each topic page lists newest first", () => {
    const keys = new Set(VIDEO_CATEGORIES.map((c) => c.key));
    for (const x of ALL_VIDEOS) expect(keys.has(x.category), x.slug).toBe(true);
    for (const c of activeCategories()) {
      const d = videosIn(c.key).map((x) => x.uploadDate);
      expect(d).toEqual([...d].sort().reverse());
    }
  });

  it("wording rules: no AI/chatbot/bot, no therapy, no cure claims, no 'pen friend'", () => {
    const text = [
      ...ALL_VIDEOS.flatMap((x) => [x.title, x.description]),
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
    // Every topic that has, or will have, a video, so the file never lags behind a scheduled one.
    for (const c of VIDEO_CATEGORIES.filter((k) => ALL_VIDEOS.some((x) => x.category === k.key))) {
      expect(llms, c.key).toContain(`https://www.imotara.com/blog/videos/${c.key}\n`);
    }
  });

  it("☰ More has Videos, right after Blog, in all 22 languages", () => {
    expect(MENU_LANG_CODES.length).toBe(22);
    for (const l of MENU_LANG_CODES) expect(menuStrings(l).videos, l).toBeTruthy();
    expect(new Set(MENU_LANG_CODES.map((l) => menuStrings(l).videos)).size).toBeGreaterThan(15);
    const more = buildMoreSections({ orgHref: null, shareLabel: "x" })[2].items.map((i) => ("href" in i ? i.href : ""));
    expect(more.indexOf("/blog/videos")).toBe(more.indexOf("/blog") + 1);
  });

  it("a scheduled video stays hidden until its public time (owner 02 Jan 2027: the 2027 series, one a day)", () => {
    const before = Date.parse("2027-01-03T19:59:00+05:30");
    const after = Date.parse("2027-01-03T20:00:00+05:30");
    expect(publicVideos(Date.parse("2027-01-02T18:00:00+05:30")).length).toBe(54);
    expect(videoBySlug("step-out-of-the-scroll-a-calmer-way-to-feel-better", before)).toBeUndefined();
    expect(videoBySlug("step-out-of-the-scroll-a-calmer-way-to-feel-better", after)?.youtubeId).toBe("oxpQtarlx2o");
    expect(newestVideos(1, after)[0].youtubeId).toBe("oxpQtarlx2o");
    // The stories topic has no public video until 10 Jan, then it appears.
    expect(activeCategories(before).some((c) => c.key === "stories-letters-reflection")).toBe(false);
    expect(activeCategories(Date.parse("2027-01-10T20:00:00+05:30")).some((c) => c.key === "stories-letters-reflection")).toBe(true);
    expect(publicVideos(Date.parse("2027-01-28T20:00:00+05:30")).length).toBe(80);
  });

  it("the 2027 series: one video a day, 3–28 Jan, 8 PM IST, matching the YouTube schedule", () => {
    const series = ALL_VIDEOS.filter((x) => x.uploadDate.startsWith("2027-01"));
    expect(series.length).toBe(26);
    const days = series.map((x) => x.uploadDate.slice(0, 10));
    expect(new Set(days).size).toBe(26);
    for (const x of series) expect(x.uploadDate, x.slug).toMatch(/^2027-01-(0[3-9]|[12]\d)T20:00:00\+05:30$/);
  });

  it("every page that lists videos refreshes on its own (no deploy per video)", () => {
    const files = [
      "src/app/blog/videos/page.tsx",
      "src/app/blog/videos/[slug]/page.tsx",
      "src/app/sitemap.ts",
      "src/app/blog/page.tsx",
      "src/app/blog/[slug]/page.tsx",
    ];
    for (const f of files) expect(fs.readFileSync(path.join(ROOT, f), "utf8"), f).toMatch(/export const revalidate = \d+;/);
    // Pages never read the full list directly, or a scheduled video would show early.
    for (const f of [...files, "src/components/blog/BlogVideosStrip.tsx"]) {
      const src = fs.readFileSync(path.join(ROOT, f), "utf8");
      const uses = src.match(/ALL_VIDEOS/g)?.length ?? 0;
      if (f.endsWith("[slug]/page.tsx") && f.includes("videos")) expect(uses, f).toBeLessThanOrEqual(3); // import + generateStaticParams
      else expect(uses, f).toBe(0);
    }
  });
});
