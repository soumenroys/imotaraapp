import type { MetadataRoute } from "next";
import { getAllPosts } from "@/lib/blog";
import { IMOTARA_VIDEOS } from "@/data/imotaraVideos";
import { publicVideos, activeCategories, categoryPath, videoPath, videoThumb } from "@/data/videoLibrary";

function durationSeconds(iso: string): number {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
}
import { AUDIENCE_PAGES } from "@/data/audiencePages";
import { LANG_FAQ_CODES } from "@/data/faqLang";
import { COMPARE_SLUGS } from "@/data/comparePages";
import { ANSWER_SLUGS } from "@/data/answerPages";
import { LANG_ANSWER_PAGES } from "@/data/answerPagesLang";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";

const base = (() => {
  const explicit = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  if (process.env.NODE_ENV === "production") return "https://imotara.com";
  return "http://localhost:3000";
})();

// 🔴 5 Dec 2026 (owner A): NO `lastModified` except on blog posts, which carry their real date.
// It used to be `new Date()` at build time, so every push told Google and Bing that ~70 pages
// had all just changed. A date that changes on every deploy is a date crawlers learn to ignore —
// including for the pages that really did change. Giving no date is honest and allowed; a wrong
// one is not. ⇒ pinned by src/__tests__/sitemapDatesAreReal.test.ts
// A scheduled video joins the sitemap at its public time ⇒ isPublicVideo (videoLibrary.ts).
export const revalidate = 900;

export default function sitemap(): MetadataRoute.Sitemap {
  const posts = getAllPosts();

  // The audience landing pages. Enumerated from the data so a new audience is
  // indexed the moment it is added, rather than waiting for someone to
  // remember this file.
  const audienceEntries: MetadataRoute.Sitemap = Object.keys(AUDIENCE_PAGES).map((slug) => ({
    url: `${base}/for/${slug}`,
    changeFrequency: "monthly",
    priority: 0.9,
  }));

  // The Indian-language question pages. Enumerated from the data for the same
  // reason as the audience pages — a twelfth language should be indexed the day
  // it is written, not whenever someone remembers this file.
  // ⚠️ Same priority as /faq: these are the question-shaped pages, in the
  // languages where the competition is thinnest.
  const langFaqEntries: MetadataRoute.Sitemap = LANG_FAQ_CODES.map((lang) => ({
    url: `${base}/faq/${lang}`,
    changeFrequency: "monthly",
    priority: 0.9,
  }));

  // ⚠️ Derived, like the two above, so a sixth decision page is indexed the day
  // it is written rather than whenever someone remembers this file.
  const compareEntries: MetadataRoute.Sitemap = COMPARE_SLUGS.map((slug) => ({
    url: `${base}/compare/${slug}`,
    changeFrequency: "monthly",
    priority: 0.9,
  }));

  // ⚠️ Derived, like the rest, so a ninth answer page indexes itself.
  const answerEntries: MetadataRoute.Sitemap = ANSWER_SLUGS.map((slug) => ({
    url: `${base}/answers/${slug}`,
    changeFrequency: "monthly",
    priority: 0.9,
  }));

  // #302: the same answers in Bengali and Hindi (/bn/answers/…, /hi/answers/…).
  const langAnswerEntries: MetadataRoute.Sitemap = LANG_ANSWER_PAGES.map((p) => ({
    url: `${base}/${p.lang}/answers/${p.slug}`,
    changeFrequency: "monthly",
    priority: 0.9,
  }));

  const blogPostEntries: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${base}/blog/${post.slug}`,
    lastModified: new Date(post.date),
    changeFrequency: "monthly",
    priority: post.featured ? 0.85 : 0.75,
    // A post's own cover picture (image sitemap).
    ...(post.coverImage?.startsWith("/") ? { images: [`${base}${post.coverImage}`] } : {}),
    // The same article in other languages (hreflang in the sitemap too).
    ...(post.translationGroup
      ? {
          alternates: {
            languages: Object.fromEntries(
              posts
                .filter((p) => p.translationGroup === post.translationGroup)
                .map((p) => [p.languageCode ?? "en", `${base}/blog/${p.slug}`]),
            ),
          },
        }
      : {}),
    // #313: posts about a long video also list it in the video sitemap.
    ...(post.video
      ? {
          videos: [
            {
              title: IMOTARA_VIDEOS[post.video].title,
              thumbnail_loc: `${base}${IMOTARA_VIDEOS[post.video].thumbnail}`,
              description: IMOTARA_VIDEOS[post.video].description,
              player_loc: `https://www.youtube.com/embed/${IMOTARA_VIDEOS[post.video].youtubeId}`,
              duration: durationSeconds(IMOTARA_VIDEOS[post.video].duration),
              publication_date: IMOTARA_VIDEOS[post.video].uploadDate,
            },
          ],
        }
      : {}),
  }));

  // 02 Jan 2027 (owner): the blog's Videos section — hub, one page per topic, one page per video.
  // Each video page lists its video in the video sitemap (our own thumbnail; the player is YouTube's).
  const videoEntries: MetadataRoute.Sitemap = [
    { url: `${base}/blog/videos`, changeFrequency: "weekly", priority: 0.85 },
    ...activeCategories().map((c) => ({ url: `${base}${categoryPath(c.key)}`, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...publicVideos().map((x) => ({
      url: `${base}${videoPath(x)}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
      videos: [
        {
          title: x.title,
          thumbnail_loc: `${base}${videoThumb(x)}`,
          description: x.description,
          player_loc: `https://www.youtube.com/embed/${x.youtubeId}`,
          duration: x.seconds,
          publication_date: x.uploadDate,
        },
      ],
    })),
  ];

  return [
    // ── Core marketing / SEO pages ──────────────────────────────────────────
    { url: `${base}/`,        changeFrequency: "weekly",  priority: 1.0 },
    { url: `${base}/about`,   changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/guide`,   changeFrequency: "monthly", priority: 0.8 },
    // ⚠️ High priority on purpose. Measured 16 Oct: the site ranks for its own
    // NAME and essentially nothing else, and the only non-brand query that has
    // ever produced an impression was question-shaped. /faq is the one page
    // built in that shape.
    { url: `${base}/faq`,     changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/donate`,  changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/privacy`, changeFrequency: "yearly",  priority: 0.5 },
    { url: `${base}/terms`,   changeFrequency: "yearly",  priority: 0.5 },
    { url: `${base}/contact`, changeFrequency: "yearly",  priority: 0.5 },
    { url: `${base}/refunds`, changeFrequency: "yearly",  priority: 0.5 },

    /**
     * 🔴 ADDED 2026-10-17. These four were PUBLIC, HTTP 200 and not noindexed,
     * and had simply never been added to this hand-maintained list. They were
     * invisible to search for as long as they have existed.
     *
     * ⚠️ /pricing/corporate is the page the NGO and institutional
     * conversations send people to — the commercial driver, unlisted.
     * ⚠️ /help answers questions in the shape people actually search.
     *
     * ⇒ The guard in sitemapCoversEveryPublicPage.test.ts now fails the build
     * when a public route is added without a decision about this list.
     */
    { url: `${base}/help`,              changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/crisis-protocol`,   changeFrequency: "yearly",  priority: 0.5 },
    { url: `${base}/tutorial`,          changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/pricing/corporate`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/careers`,           changeFrequency: "monthly", priority: 0.4 },
    // #358 (owner 28 Dec 2026): Yoga & mudras, switched on for everyone the same night.
    { url: `${base}/yoga`,              changeFrequency: "monthly", priority: 0.7 },

    // ⚠️ These two the guard found, not a human: /upgrade is explicitly
    // ALLOWED in robots.txt — we were inviting crawlers to a page we had not
    // listed and had not given a title. /updates is the mailing-list page.
    // #379: with tokens on, /upgrade redirects to /tokens (next.config.ts) ⇒ list the page people land on.
    { url: tokensEnabled() ? `${base}/tokens` : `${base}/upgrade`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${base}/updates`,           changeFrequency: "monthly", priority: 0.5 },

    // ── LLM / SEO landing pages ──────────────────────────────────────────────
    { url: `${base}/ai-emotional-support`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/mood-tracker-app`,     changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/ai-mental-wellness`,   changeFrequency: "monthly", priority: 0.9 },

    // ── Multilingual landing pages ───────────────────────────────────────────
    { url: `${base}/hi`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/bn`, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/ta`, changeFrequency: "monthly", priority: 0.9 },

    // ── The question pages in the Indian languages ──────────────────────────
    // ⚠️ Not the same thing as /hi /bn /ta above. Those are brand pages; these
    // answer what people actually type.
    ...langFaqEntries,

    // ── The answer pages ────────────────────────────────────────────────────
    // ⚠️ Top priority alongside /faq. Measured 16 Oct: the ONLY non-brand query
    // this site has ever had an impression for was conversational and about the
    // reader's situation. These are that shape.
    { url: `${base}/answers`, changeFrequency: "monthly", priority: 0.9 },
    ...answerEntries,
    ...langAnswerEntries,

    // ── The decision pages ──────────────────────────────────────────────────
    // ⚠️ Same priority as /faq and the language FAQs, and for the same measured
    // reason: question-shaped pages are the only shape that has ever produced a
    // non-brand impression here.
    { url: `${base}/compare`, changeFrequency: "monthly", priority: 0.9 },
    ...compareEntries,

    // ── Who it's for: the audience landing pages ────────────────────────────
    { url: `${base}/for`, changeFrequency: "monthly", priority: 0.9 },
    ...audienceEntries,

    // ── Blog hub + all individual posts ─────────────────────────────────────
    { url: `${base}/blog`, changeFrequency: "weekly", priority: 0.95 },
    ...blogPostEntries,
    ...videoEntries,

    // ── Private / app-shell pages intentionally excluded:
    //    /chat /history /profile /settings /feel /grow /reflect /connect /admin
  ] satisfies MetadataRoute.Sitemap;
}
