// src/app/blog/videos/[slug]/page.tsx
// 02 Jan 2027 (owner): one page per video category (/blog/videos/astrology) and one page per video
// (/blog/videos/<video-slug>). Both come from src/data/videoLibrary.ts; the two kinds of slug never
// overlap (videoLibrary.test.ts).
//
// 🔒 Nothing from YouTube loads here: our own thumbnail copy and a plain link out.
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OG_IMAGE } from "@/lib/seo/ogImage";
import { brandTitle } from "@/lib/seo/brandTitle";
import { getAllPosts } from "@/lib/blog";
import { VideoLibraryGrid } from "@/components/blog/VideoLibraryGrid";
import { IMOTARA_VIDEOS, formatChapterTime, youtubeWatchUrl } from "@/data/imotaraVideos";
import {
  ALL_VIDEOS,
  VIDEO_CATEGORIES,
  activeCategories,
  categoryByKey,
  categoryPath,
  libraryVideoJsonLd,
  videoBySlug,
  videoCategoryForPost,
  videoLength,
  videoListJsonLd,
  videoThumb,
  videoWatchUrl,
  videosIn,
  type VideoCategory,
  type LibraryVideo,
} from "@/data/videoLibrary";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.imotara.com").replace(/\/+$/, "");

// A slug outside the list is a real 404 (see src/app/blog/[slug]/page.tsx for why).
export const dynamicParams = false;
// A scheduled video (and a topic whose first video is scheduled) is a 404 until its time, then appears
// within 15 minutes with no deploy ⇒ isPublicVideo in videoLibrary.ts.
export const revalidate = 900;

export function generateStaticParams() {
  return [
    ...VIDEO_CATEGORIES.filter((c) => ALL_VIDEOS.some((x) => x.category === c.key)).map((c) => ({ slug: c.key })),
    ...ALL_VIDEOS.map((x) => ({ slug: x.slug })),
  ];
}

function resolve(slug: string): { cat: VideoCategory } | { video: LibraryVideo } | null {
  const cat = categoryByKey(slug);
  if (cat && videosIn(cat.key).length > 0) return { cat };
  const video = videoBySlug(slug);
  return video ? { video } : null;
}

/** English blog posts on the same topic (one per translation group). */
function postsFor(key: string) {
  const seen = new Set<string>();
  return getAllPosts().filter((p) => {
    if (videoCategoryForPost(p) !== key || (p.languageCode && p.languageCode !== "en")) return false;
    const g = p.translationGroup ?? p.slug;
    if (seen.has(g)) return false;
    seen.add(g);
    return true;
  });
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const r = resolve(slug);
  if (!r) notFound();
  const url = `${SITE_URL}/blog/videos/${slug}`;
  if ("cat" in r) {
    return {
      title: brandTitle(`${r.cat.seoTitle} | Imotara videos`),
      description: r.cat.blurb,
      alternates: { canonical: url },
      openGraph: { ...OG_IMAGE, title: r.cat.seoTitle, description: r.cat.blurb, url },
    };
  }
  const img = `${SITE_URL}${videoThumb(r.video)}`;
  return {
    title: brandTitle(`${r.video.title} (video)`),
    description: r.video.description,
    alternates: { canonical: url },
    openGraph: { ...OG_IMAGE, type: "video.other", title: r.video.title, description: r.video.description, url, images: [img] },
  };
}

function PostLinks({ keyName }: { keyName: string }) {
  const posts = postsFor(keyName);
  if (posts.length === 0) return null;
  return (
    <section className="mt-12" aria-labelledby="related-posts">
      <h2 id="related-posts" className="mb-3 text-base font-bold text-zinc-100">📝 Read more on the blog</h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {posts.map((p) => (
          <li key={p.slug}>
            <Link href={`/blog/${p.slug}`} className="imotara-glass-soft block rounded-xl px-4 py-3 text-sm text-zinc-200 transition hover:text-white">
              {p.coverEmoji ? `${p.coverEmoji} ` : ""}{p.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Breadcrumb({ cat, last }: { cat?: VideoCategory; last: string }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 text-xs text-zinc-500">
      <Link href="/blog" className="hover:text-zinc-300">Blog</Link> <span aria-hidden>›</span>{" "}
      <Link href="/blog/videos" className="hover:text-zinc-300">Videos</Link> <span aria-hidden>›</span>{" "}
      {cat ? <><Link href={categoryPath(cat.key)} className="hover:text-zinc-300">{cat.name}</Link> <span aria-hidden>›</span> </> : null}
      <span className="text-zinc-400">{last}</span>
    </nav>
  );
}

export default async function VideoLibraryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = resolve(slug);
  if (!r) notFound();

  if ("cat" in r) {
    const list = videosIn(r.cat.key);
    const others = activeCategories().filter((c) => c.key !== r.cat.key);
    return (
      <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6" aria-labelledby="cat-title">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(videoListJsonLd(r.cat.seoTitle, `${SITE_URL}${categoryPath(r.cat.key)}`, list, SITE_URL)) }}
        />
        <Breadcrumb last={r.cat.name} />
        <section className="imotara-glass-card rounded-2xl px-6 py-8 shadow-xl backdrop-blur-md">
          <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-zinc-400">Imotara · Videos</p>
          <h1 id="cat-title" className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
            {r.cat.emoji} {r.cat.name}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-zinc-400">{r.cat.blurb}</p>
          <p className="mt-2 text-xs text-zinc-500">{list.length} {list.length === 1 ? "video" : "videos"}</p>
        </section>
        <div className="mt-8">
          <VideoLibraryGrid videos={list} />
        </div>
        <PostLinks keyName={r.cat.key} />
        <section className="mt-12" aria-label="Other topics">
          <h2 className="mb-3 text-base font-bold text-zinc-100">More topics</h2>
          <div className="flex flex-wrap gap-2">
            {others.map((c) => (
              <Link key={c.key} href={categoryPath(c.key)} className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300 transition hover:bg-white/10">
                {c.emoji} {c.name}
              </Link>
            ))}
          </div>
        </section>
      </main>
    );
  }

  const x = r.video;
  const cat = categoryByKey(x.category)!;
  const tall = x.shape === "tall";
  const long = Object.values(IMOTARA_VIDEOS).find((lv) => lv.youtubeId === x.youtubeId);
  const more = videosIn(x.category).filter((o) => o.youtubeId !== x.youtubeId).slice(0, 8);
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6" aria-labelledby="video-title">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(libraryVideoJsonLd(x, SITE_URL)) }} />
      <Breadcrumb cat={cat} last={x.title} />
      <article className={`imotara-glass-card overflow-hidden rounded-2xl shadow-xl ${tall ? "sm:flex" : ""}`}>
        <a
          href={videoWatchUrl(x)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Watch on YouTube: ${x.title} (${videoLength(x)}, opens YouTube)`}
          className={`group relative block shrink-0 overflow-hidden bg-black/40 ${tall ? "mx-auto aspect-[9/16] w-full max-w-[280px] sm:mx-0" : "aspect-video w-full"}`}
        >
          <Image src={videoThumb(x)} alt="" fill priority sizes={tall ? "280px" : "(min-width: 1024px) 900px, 100vw"} className="object-cover transition duration-300 group-hover:scale-[1.02]" />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="inline-flex h-16 w-16 items-center justify-center rounded-full shadow-lg" style={{ background: "rgba(0,0,0,0.65)", color: "#fff" }}>
              <svg viewBox="0 0 16 16" fill="currentColor" className="ml-1 h-7 w-7" aria-hidden><path d="M4 2.5v11l9-5.5-9-5.5Z" /></svg>
            </span>
          </span>
        </a>
        <div className="flex flex-col px-6 py-6">
          <Link href={categoryPath(cat.key)} className="text-[11px] font-medium uppercase tracking-[0.12em] text-indigo-400 hover:text-indigo-300">
            {cat.emoji} {cat.name}
          </Link>
          <h1 id="video-title" className="mt-2 text-xl font-semibold leading-snug tracking-tight text-zinc-50 sm:text-2xl">{x.title}</h1>
          <p className="mt-2 text-xs text-zinc-500">
            {tall ? "Short video" : "Video"} · {videoLength(x)} · {formatDate(x.uploadDate)} · English
          </p>
          <p className="mt-4 text-sm leading-7 text-zinc-300">{x.description}</p>
          <p className="mt-5">
            <a
              href={videoWatchUrl(x)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition hover:opacity-90"
              style={{ background: "#dc2626", color: "#fff" }}
            >
              ▶ Watch on YouTube
            </a>
          </p>
          <p className="mt-3 text-[11px] leading-5 text-zinc-500">Opens YouTube. Nothing from YouTube loads on this page until you choose to go there.</p>
        </div>
      </article>

      {long && long.chapters.length > 0 && (
        <section className="mt-10" aria-labelledby="chapters">
          <h2 id="chapters" className="mb-3 text-base font-bold text-zinc-100">Chapters</h2>
          <ol className="imotara-glass-soft gap-6 space-y-1 rounded-2xl px-5 py-4 text-sm sm:columns-2">
            {long.chapters.map((c) => (
              <li key={c.at}>
                <a href={youtubeWatchUrl(long, c.at)} target="_blank" rel="noopener noreferrer" className="text-zinc-300 hover:text-white">
                  <span className="mr-2 font-mono text-xs text-indigo-400">{formatChapterTime(c.at)}</span>{c.label}
                </a>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm">
            <Link href={`/blog/${long.postSlug}`} className="text-indigo-400 hover:text-indigo-300">Read the full write-up on the blog →</Link>
          </p>
        </section>
      )}

      {more.length > 0 && (
        <section className="mt-12" aria-labelledby="more-videos">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 id="more-videos" className="text-base font-bold text-zinc-100">More in {cat.emoji} {cat.name}</h2>
            <Link href={categoryPath(cat.key)} className="text-sm text-indigo-400 hover:text-indigo-300">All →</Link>
          </div>
          <VideoLibraryGrid videos={more} />
        </section>
      )}
      <PostLinks keyName={cat.key} />
      <p className="mt-12 text-center text-sm">
        <Link href="/blog/videos" className="font-medium text-indigo-400 hover:text-indigo-300">🎬 All Imotara videos →</Link>
      </p>
    </main>
  );
}
