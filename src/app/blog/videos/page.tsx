// src/app/blog/videos/page.tsx
// 02 Jan 2027 (owner): every Imotara video, sorted by category. ⇒ src/data/videoLibrary.ts
import type { Metadata } from "next";
import Link from "next/link";
import { OG_IMAGE } from "@/lib/seo/ogImage";
import { brandTitle } from "@/lib/seo/brandTitle";
import { VideoLibraryGrid } from "@/components/blog/VideoLibraryGrid";
import {
  activeCategories,
  publicVideos,
  categoryPath,
  videoListJsonLd,
  videosIn,
} from "@/data/videoLibrary";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.imotara.com").replace(/\/+$/, "");
/** How many videos each category shows here before "See all". */
const PER_CATEGORY = 8;
// New videos are added ahead and appear at their public time ⇒ isPublicVideo.
export const revalidate = 900;

const DESCRIPTION =
  "Every Imotara video in one place, by topic: how to start, overthinking at night, loneliness, finding your words, breathing and yoga, free astrology, family and elders, work, and privacy.";

export const metadata: Metadata = {
  alternates: { canonical: `${SITE_URL}/blog/videos` },
  title: brandTitle("Imotara videos: tutorials and short videos by topic"),
  description: DESCRIPTION,
  openGraph: { ...OG_IMAGE, title: "Imotara videos", description: DESCRIPTION, url: `${SITE_URL}/blog/videos` },
};

export default function VideosHubPage() {
  const cats = activeCategories();
  const all = cats.flatMap((c) => videosIn(c.key));
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6" aria-labelledby="videos-title">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(videoListJsonLd("Imotara videos", `${SITE_URL}/blog/videos`, all, SITE_URL)) }}
      />
      <nav aria-label="Breadcrumb" className="mb-4 text-xs text-zinc-500">
        <Link href="/blog" className="hover:text-zinc-300">Blog</Link> <span aria-hidden>›</span> Videos
      </nav>

      <section className="imotara-glass-card rounded-2xl px-6 py-8 shadow-xl backdrop-blur-md">
        <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-zinc-400">Imotara · Videos</p>
        <h1 id="videos-title" className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
          🎬 Imotara videos
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-zinc-400">
          {publicVideos().length} videos, sorted by topic, with more added as they come out. Each one opens a short page with what the
          video shows and a link to watch it on YouTube.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {cats.map((c) => (
            <a
              key={c.key}
              href={`#${c.key}`}
              className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300 transition hover:bg-white/10"
            >
              {c.emoji} {c.name} <span className="text-zinc-500">{videosIn(c.key).length}</span>
            </a>
          ))}
        </div>
      </section>

      {cats.map((c) => {
        const list = videosIn(c.key);
        return (
          <section key={c.key} id={c.key} aria-labelledby={`h-${c.key}`} className="mt-12 scroll-mt-24">
            <div className="mb-2 flex items-center gap-4">
              <h2 id={`h-${c.key}`} className="text-base font-bold text-zinc-100">
                <Link href={categoryPath(c.key)} className="hover:text-white">{c.emoji} {c.name}</Link>
              </h2>
              <div className="h-[2px] flex-1 bg-gradient-to-r from-indigo-500/30 to-transparent" />
            </div>
            <p className="mb-5 max-w-3xl text-sm leading-6 text-zinc-400">{c.blurb}</p>
            <VideoLibraryGrid videos={list.slice(0, PER_CATEGORY)} />
            {list.length > PER_CATEGORY && (
              <p className="mt-4 text-right text-sm">
                <Link href={categoryPath(c.key)} className="font-medium text-indigo-400 hover:text-indigo-300">
                  See all {list.length} →
                </Link>
              </p>
            )}
          </section>
        );
      })}
    </main>
  );
}
