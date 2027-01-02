/**
 * Sitemap dates must be real — never "the moment of the build".
 *
 * 🔴 THE DEFECT THIS PINS, found 5 Dec 2026: sitemap.ts set `lastModified: new Date()` on ~70
 * pages, so every push told Google and Bing they had all just changed (69 of 85 carried the
 * push time 07:17 while two pages had changed). Crawlers learn that such a date is noise and
 * ignore it — for the pages that really did change, too.
 *
 * ✅ Rule (owner A, 5 Dec): blog posts carry their own date; every other page carries none.
 * Behaviour test: it calls the real sitemap() twice, a moment apart, and checks the output.
 */

import { describe, it, expect, vi, afterEach } from "vitest";
import sitemap from "@/app/sitemap";

afterEach(() => {
    vi.useRealTimers();
});

describe("sitemap dates are real", () => {
    it("no entry's date moves with the clock (two builds a day apart give identical dates)", () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date("2026-12-05T07:17:45Z"));
        const a = sitemap();
        vi.setSystemTime(new Date("2026-12-06T09:00:00Z"));
        const b = sitemap();
        // ⚠️ b may have MORE entries: a video joins the sitemap at its public time (02 Jan 2027,
        // isPublicVideo). What must never happen is an entry that exists in both changing its date.
        expect(b.length).toBeGreaterThanOrEqual(a.length);
        const dates = (m: ReturnType<typeof sitemap>) =>
            m.map((e) => `${e.url} ${e.lastModified ? new Date(e.lastModified).toISOString() : "-"}`);
        const inA = new Set(a.map((e) => e.url));
        expect(dates(b.filter((e) => inA.has(e.url)))).toEqual(dates(a));
        for (const e of b) if (!inA.has(e.url)) expect(e.url, e.url).toMatch(/\/blog\/videos\//);
    });

    it("only blog posts carry a date", () => {
        for (const e of sitemap()) {
            if (e.lastModified !== undefined) {
                expect(e.url).toMatch(/\/blog\/[^/]+$/);
            }
        }
    });

    it("blog posts still carry one (the real post date)", () => {
        // /blog/videos is the Videos hub (02 Jan 2027), not a post — it carries no date, like every other page.
        const posts = sitemap().filter((e) => /\/blog\/[^/]+$/.test(e.url) && !e.url.endsWith("/blog/videos"));
        expect(posts.length).toBeGreaterThan(0);
        for (const e of posts) expect(e.lastModified).toBeDefined();
    });
});
