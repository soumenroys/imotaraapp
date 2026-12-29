// 29 Dec 2026: translations of one article must not fill "Related posts" with the same card.
import { describe, expect, it } from "vitest";
import { getAllPosts, getRelatedPosts } from "@/lib/blog";

describe("related posts", () => {
  it("never repeats an article and never shows the current article in another language", () => {
    for (const post of getAllPosts()) {
      const key = (p: { titleEn?: string; title: string }) => p.titleEn ?? p.title;
      const keys = getRelatedPosts(post.slug).map(key);
      expect([post.slug, new Set(keys).size]).toEqual([post.slug, keys.length]);
      expect([post.slug, keys.includes(key(post))]).toEqual([post.slug, false]);
    }
  });

  it("the yoga and stars posts exist in en, hi, bn, es and ar", () => {
    for (const en of ["Free yoga, pranayama and mudras, with a calm voice to guide you", "A free birth chart in Western, Vedic and KP astrology — side by side"]) {
      const langs = getAllPosts().filter((p) => (p.titleEn ?? p.title) === en).map((p) => p.languageCode).sort();
      expect(langs).toEqual(["ar", "bn", "en", "es", "hi"]);
    }
  });
});
