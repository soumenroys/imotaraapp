// src/app/blog/[slug]/page.tsx
import { IMOTARA_VIDEOS, videoObjectJsonLd } from "@/data/imotaraVideos";
import { VideoCard, VideoLink } from "@/components/blog/VideoCard";
import { PostTopicVideos } from "@/components/blog/BlogVideosStrip";
import { videoCategoryForPost } from "@/data/videoLibrary";
import Link from "next/link";
import FirstMessageBox from "@/components/imotara/FirstMessageBox";
import { blogChatCta } from "@/lib/blog/blogChatCta";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  getPostModuleBySlug,
  getRelatedPosts,
  getAllPosts,
  formatPostDate,
  type BlogCategory,
} from "@/lib/blog";
import { BUSINESS } from "@/lib/imotara/businessIdentity";
import BlogComments from "@/components/blog/BlogComments";
import BlogHero from "@/components/blog/BlogHero";
import { OG_IMAGE } from "@/lib/seo/ogImage";

/**
 * The canonical origin for this route's canonical and hreflang tags.
 *
 * ⚠️ **www**, deliberately. Search Console holds TWO properties —
 * `imotara.com` and `www.imotara.com` — and every indexed URL, the sitemap and
 * `sameAs` all use www. A canonical tag pointing at the bare host would name a
 * different property as the preferred URL, which is the one mistake a canonical
 * tag can make that is worse than having none.
 */
const SITE_URL = (
    process.env.NEXT_PUBLIC_SITE_URL || "https://www.imotara.com"
).replace(/\/+$/, "");

// ─── Static params ────────────────────────────────────────────────────────────

/**
 * ⛔ A REAL 404, not a 200 that happens to render the 404 page.
 *
 * Measured against production 2026-10-16: `/blog/zzbogus` returned **HTTP 200** with the
 * not-found body, while `/xyzzy123` correctly returned 404. `notFound()` below
 * picks the right UI but not the right status, so every invented slug under
 * this route was an indexable 200 — an unbounded set of URLs all serving the
 * same thin page. Google calls this a **soft 404**, reports it in Search
 * Console and drops the pages; a crawler cannot tell the real pages from the
 * noise.
 *
 * 🔑 `dynamicParams = false` makes anything outside generateStaticParams a
 * genuine 404 that is never rendered — the documented behaviour in this
 * version, see node_modules/next/dist/docs/01-app/03-api-reference/
 * 03-file-conventions/02-route-segment-config/dynamicParams.md.
 * ⚠️ It is unavailable if Cache Components is ever turned on; this project
 * does not enable it (next.config.ts).
 *
 * ⛔ The notFound() call below STAYS. It is the guard for a param that IS in
 * the static list but whose data has gone missing — a different failure.
 */
export const dynamicParams = false;
// "Videos on this topic" under a post shows each new video from its public time ⇒ isPublicVideo.
export const revalidate = 3600;

export function generateStaticParams() {
  return getAllPosts().map((p) => ({ slug: p.slug }));
}

// ─── Dynamic metadata ─────────────────────────────────────────────────────────

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ en?: string }>;
}): Promise<Metadata> {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const mod = getPostModuleBySlug(slug);
  // 🔴 notFound(), NOT a polite "Post not found" title.
  //
  // This route reads searchParams (the ?en=1 toggle), which opts it out of
  // static generation — so `dynamicParams = false` above governs nothing here
  // and the page is server-rendered on demand. Next then begins STREAMING the
  // response, which commits HTTP 200 before the component body runs; the
  // notFound() further down can swap the UI but can no longer change the
  // status. Measured 2026-10-16: /blog/zzbogus returned **200** while
  // rendering the not-found page even after dynamicParams was added.
  //
  // ⚠️ MEASURED, AND IT DOES NOT CHANGE THE STATUS. I expected this to restore
  // a real 404 because generateMetadata runs before the component. It does not:
  // this app has a root `loading.tsx`, so a Suspense fallback renders and the
  // response begins streaming regardless, and Next's docs are explicit that
  // "the status code of the response cannot be updated" once headers are sent
  // ⇒ 03-file-conventions/loading.md#status-codes.
  //
  // ✅ WHY THAT IS NEVERTHELESS FINE HERE. Next injects
  // `<meta name="robots" content="noindex">` into the streamed 404 HTML, and
  // the same doc says plainly: "Some crawlers may label these responses as
  // soft 404s. In the streaming case, this does not lead to indexation because
  // the page is explicitly marked noindex." Verified present on this route.
  //
  // 🔑 KEPT ANYWAY, for two reasons: it is the honest expression of intent,
  // and if this route ever stops streaming — the ?en=1 searchParams read
  // removed, or the root loading.tsx gone — it becomes a real 404 for free.
  // ⛔ Do not "tidy" it back into a returned title.
  //
  // ▶️ IF A TRUE 404 STATUS IS EVER REQUIRED (compliance, analytics), the
  // documented route is a slug check in src/proxy.ts — note that THIS Next
  // calls it proxy.ts, not middleware.ts.
  if (!mod) notFound();

  const { meta } = mod;
  const showEnglish = sp.en === "1" && meta.languageCode && meta.languageCode !== "en";
  const title = showEnglish && meta.titleEn ? meta.titleEn : meta.title;
  const description = showEnglish && meta.descriptionEn ? meta.descriptionEn : meta.description;

  // 🔴 EVERY BLOG POST WAS INDEXED TWICE.
  //
  // Search Console, 16 Oct 2026: `/blog/alucinacion-digital-manejo-crisis`
  // AND `/blog/alucinacion-digital-manejo-crisis?en=1` were both in the
  // indexed set, as were doomscrolling-echo-chambers, confidentialite and
  // ai-cultural-bias. This route had NO `alternates` at all, while eight other
  // routes set a canonical — so Google saw two unrelated URLs and split the
  // ranking signal between them instead of pooling it.
  //
  // ⛔ The fix is NOT to canonicalise ?en=1 away. Those are real translations:
  // a non-English post rendered in English, with its own title and description.
  // Collapsing them would delete a page that legitimately serves English
  // readers. The honest relationship is "these are the same article in two
  // languages", which is what hreflang says.
  //
  // 🔑 So: canonical points at SELF (param included), and `languages` links the
  // pair. Only emitted when a post actually HAS an English variant — a
  // monolingual English post has nothing to pair with, and an hreflang pointing
  // at a page that does not differ is worse than none.
  const base = `${SITE_URL}/blog/${slug}`;
  const hasEnglishVariant = Boolean(
    meta.languageCode && meta.languageCode !== "en" && meta.titleEn,
  );

  // A post in a translationGroup has real pages in every language, so
  // hreflang lists those pages, and its ?en=1 view points at the real English
  // page (the same text) as canonical.
  const siblings = meta.translationGroup
    ? getAllPosts().filter((p) => p.translationGroup === meta.translationGroup)
    : [];
  const englishSibling = siblings.find((p) => !p.languageCode || p.languageCode === "en");
  const groupLanguages = Object.fromEntries(
    siblings.map((p) => [p.languageCode ?? "en", `${SITE_URL}/blog/${p.slug}`]),
  );

  const cover = absoluteCover(meta.coverImage);

  return {
    title,
    description,
    alternates: {
      canonical: showEnglish
        ? englishSibling ? `${SITE_URL}/blog/${englishSibling.slug}` : `${base}?en=1`
        : base,
      ...(siblings.length > 1
        ? { languages: groupLanguages }
        : hasEnglishVariant
          ? { languages: { [meta.languageCode as string]: base, en: `${base}?en=1` } }
          : {}),
    },
    openGraph: {
            ...OG_IMAGE,
      // A post with its own cover shares that cover (the feature posts' covers are 1280×720).
      ...(cover ? { images: [{ url: cover, alt: title }] } : {}),
      title: `${title} · Imotara Blog`,
      description,
      type: "article",
      publishedTime: meta.date,
      authors: [meta.author.name],
      tags: meta.tags,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} · Imotara Blog`,
      description,
      ...(cover ? { images: [cover] } : {}),
    },
  };
}

/** A post's cover as an absolute URL (crawlers need absolute), or undefined. */
function absoluteCover(src: string | undefined): string | undefined {
  if (!src) return undefined;
  return src.startsWith("/") ? `${SITE_URL}${src}` : src.startsWith("https://") ? src : undefined;
}

// ─── Category badge ───────────────────────────────────────────────────────────

const CATEGORY_COLORS: Record<BlogCategory, string> = {
  "Mental Health": "bg-sky-500/15 text-sky-300 ring-sky-500/20",
  Mindfulness: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/20",
  Product: "bg-indigo-500/15 text-indigo-300 ring-indigo-500/20",
  Research: "bg-violet-500/15 text-violet-300 ring-violet-500/20",
  Stories: "bg-rose-500/15 text-rose-300 ring-rose-500/20",
};

function CategoryBadge({ category }: { category: BlogCategory }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset ${CATEGORY_COLORS[category]}`}
    >
      {category}
    </span>
  );
}

// ─── Share buttons ────────────────────────────────────────────────────────────

function ShareButtons({ title, slug }: { title: string; slug: string }) {
  // 🔴 www. A share is a BACKLINK, and every one of these was crediting the
  // bare host — the Search Console property the canonicals do not name.
  // Same defect as the canonicals, but it leaks link equity outward.
  const url = `${SITE_URL}/blog/${slug}`;
  // ⚠️ `via=` credits an account by handle. It was `imotara4x`, which is not
  // ours — every share was crediting a stranger. ⇒ businessIdentity.ts
  const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}&via=${BUSINESS.social.xHandle.replace("@", "")}`;
  const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-[11px] font-medium uppercase tracking-[0.15em] text-zinc-500">
        Share
      </span>
      <a
        href={tweetUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200"
      >
        X / Twitter
      </a>
      <a
        href={linkedInUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200"
      >
        LinkedIn
      </a>
    </div>
  );
}

// ─── Article JSON-LD ─────────────────────────────────────────────────────────

function ArticleJsonLd({
  meta,
  showEnglish,
}: {
  meta: ReturnType<typeof getPostModuleBySlug> extends infer M
    ? M extends { meta: infer P } ? P : never
    : never;
  showEnglish: boolean;
}) {
  // ⚠️ Was a second copy of this with a non-www fallback, which could emit
  // JSON-LD urls on a different host from the canonical tag above.
  const siteUrl = SITE_URL;
  const title = showEnglish && meta.titleEn ? meta.titleEn : meta.title;
  const description = showEnglish && meta.descriptionEn ? meta.descriptionEn : meta.description;

  const data = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: title,
    description,
    datePublished: meta.date,
    dateModified: meta.date,
    inLanguage: showEnglish ? "en" : (meta.languageCode ?? "en"),
    url: `${siteUrl}/blog/${meta.slug}`,
    image: absoluteCover(meta.coverImage) ?? `${siteUrl}/og-image.png`,
    author: {
      "@type": "Person",
      name: meta.author.name,
    },
    publisher: {
      "@type": "Organization",
      name: "Imotara",
      url: siteUrl,
      logo: { "@type": "ImageObject", url: `${siteUrl}/og-image.png` },
    },
    keywords: meta.tags.join(", "),
    articleSection: meta.category,
    isPartOf: {
      "@type": "Blog",
      name: "Imotara Blog",
      url: `${siteUrl}/blog`,
    },
  };

  const video = meta.video ? IMOTARA_VIDEOS[meta.video] : null;
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
      />
      {video && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(videoObjectJsonLd(video, siteUrl)) }}
        />
      )}
    </>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function BlogPostPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ en?: string }>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const mod = getPostModuleBySlug(slug);
  if (!mod) notFound();

  const { meta, default: Content } = mod;
  const related = getRelatedPosts(slug);

  const isMultilingual = meta.languageCode && meta.languageCode !== "en";
  const showEnglish = isMultilingual && sp.en === "1";

  const displayTitle = showEnglish && meta.titleEn ? meta.titleEn : meta.title;
  const displayDescription = showEnglish && meta.descriptionEn ? meta.descriptionEn : meta.description;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">

      <ArticleJsonLd meta={meta} showEnglish={!!showEnglish} />

      {/* Back link */}
      <Link
        href="/blog"
        className="mb-6 inline-flex items-center gap-1.5 text-xs text-zinc-500 transition hover:text-zinc-300"
      >
        ← All posts
      </Link>

      <article className="space-y-6">

        {/* Post header */}
        <header className="imotara-glass-card overflow-hidden rounded-2xl shadow-xl backdrop-blur-md">

          {/* Hero banner */}
          <BlogHero
            category={meta.category}
            coverEmoji={meta.coverEmoji}
            // #313: a video post shows its picture once, in the video card below
            coverImage={meta.video ? undefined : meta.coverImage}
            title={meta.title}
          />

          <div className="px-5 py-6">
            <div className="flex flex-wrap items-center gap-2">
              <CategoryBadge category={meta.category} />
              <span className="text-[11px] text-zinc-500">
                {meta.readingTime} min read
              </span>
              {/* Language badge + toggle */}
              {isMultilingual && (
                <>
                  <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                    {meta.language}
                  </span>
                  <Link
                    href={`/blog/${meta.slug}${showEnglish ? "" : "?en=1"}`}
                    className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200"
                  >
                    {showEnglish ? `← ${meta.language}` : "Read in English →"}
                  </Link>
                </>
              )}
            </div>

            <h1 className="mt-3 text-xl font-semibold leading-snug tracking-tight text-zinc-50 sm:text-3xl">
              {displayTitle}
            </h1>

            <p className="mt-2 text-sm leading-6 text-zinc-400 sm:text-base">
              {displayDescription}
            </p>

            {/* Author + date */}
            <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-white/8 pt-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-sky-500 text-xs font-bold text-white">
                  {meta.author.name.charAt(0)}
                </div>
                <div>
                  <p className="text-xs font-medium text-zinc-200">
                    {meta.author.name === "Soumen Roy" ? (
                      <a
                        href="https://soumenroy.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="transition hover:text-sky-300 hover:underline underline-offset-2"
                      >
                        {meta.author.name}
                      </a>
                    ) : (
                      meta.author.name
                    )}
                  </p>
                  {meta.author.role && (
                    <p className="text-[11px] text-zinc-500">{meta.author.role}</p>
                  )}
                </div>
              </div>

              <time
                dateTime={meta.date}
                className="ml-auto text-[11px] text-zinc-500"
              >
                {formatPostDate(meta.date)}
              </time>
            </div>
          </div>
        </header>

        {/* #313: the video this post is about — a link out, nothing from YouTube loads here */}
        {meta.video && <VideoCard video={meta.video} showChapters />}

        {/* Post body */}
        <div className="imotara-glass-soft rounded-2xl px-5 py-6 shadow-md backdrop-blur-md sm:px-8 sm:py-8">
          <Content lang={showEnglish ? "en" : undefined} />
        </div>

        {/* #313.3: a related long video (link out only) */}
        {meta.relatedVideo && (
          <VideoLink video={meta.relatedVideo}>There is a video on this topic.</VideoLink>
        )}

        {/* 02 Jan 2027 (owner): the videos on this post's topic, from the blog's Videos section */}
        {(() => {
          const vc = videoCategoryForPost(meta);
          return vc ? <PostTopicVideos category={vc} skipYoutubeId={meta.video ? IMOTARA_VIDEOS[meta.video].youtubeId : undefined} /> : null;
        })()}

        {/* #186 (30 Nov 2026): one way into the chat, in the language the post is read in ⇒ lib/blog/blogChatCta.ts */}
        {(() => {
          const cta = blogChatCta(showEnglish ? "en" : meta.languageCode);
          return (
            <section aria-label={cta.heading} lang={cta.lang} dir={cta.dir} className="imotara-glass-soft rounded-2xl px-5 py-6 shadow-md backdrop-blur-md sm:px-8">
              <h2 className="text-base font-semibold text-zinc-100">{cta.heading}</h2>
              <FirstMessageBox from={`blog:${meta.slug}`} openers={false} copy={cta} lang={cta.lang} dir={cta.dir} />
            </section>
          );
        })()}

        {/* Tags */}
        {meta.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium uppercase tracking-[0.15em] text-zinc-500">
              Tags
            </span>
            {meta.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-zinc-400"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Share */}
        <ShareButtons title={displayTitle} slug={meta.slug} />

        {/* Related posts */}
        {related.length > 0 && (
          <section>
            <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-500">
              Related posts
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {related.map((post) => (
                <Link
                  key={post.slug}
                  href={`/blog/${post.slug}`}
                  className="group imotara-glass-soft flex flex-col rounded-2xl px-4 py-4 shadow-md backdrop-blur-md transition hover:ring-1 hover:ring-white/15"
                >
                  {post.coverEmoji && (
                    <span className="mb-2 text-xl" aria-hidden>
                      {post.coverEmoji}
                    </span>
                  )}
                  <h3 className="text-xs font-semibold text-zinc-200 group-hover:text-white sm:text-sm">
                    {post.titleEn ?? post.title}
                  </h3>
                  <p className="mt-1 flex-1 text-[11px] leading-5 text-zinc-500 sm:text-xs">
                    {post.descriptionEn ?? post.description}
                  </p>
                  <span className="mt-3 text-[11px] font-medium text-indigo-400 transition group-hover:text-indigo-300">
                    Read →
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Comments */}
        <div className="imotara-glass-soft rounded-2xl px-5 py-6 shadow-md backdrop-blur-md sm:px-8 sm:py-8">
          <BlogComments slug={meta.slug} />
        </div>

        {/* Back to blog */}
        <div className="pt-2">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs text-zinc-400 transition hover:bg-white/10 hover:text-zinc-200"
          >
            ← Back to all posts
          </Link>
        </div>

      </article>
    </main>
  );
}
