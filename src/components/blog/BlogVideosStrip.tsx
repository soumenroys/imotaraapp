// src/components/blog/BlogVideosStrip.tsx
// 02 Jan 2027 (owner): the 🎬 Videos strip on /blog (newest videos + a way into /blog/videos),
// and the "videos on this topic" box under a matching post. ⇒ src/data/videoLibrary.ts
import Link from "next/link";
import { VideoLibraryCard } from "@/components/blog/VideoLibraryGrid";
import {
  VIDEO_LIBRARY,
  activeCategories,
  categoryByKey,
  categoryPath,
  newestVideos,
  videosIn,
  type VideoCategoryKey,
} from "@/data/videoLibrary";

export function BlogVideosStrip() {
  const newest = newestVideos(5);
  return (
    <section className="mt-10" aria-labelledby="blog-videos">
      <div className="mb-4 flex items-center gap-4">
        <h2 id="blog-videos" className="text-base font-bold uppercase tracking-[0.15em] text-zinc-200">🎬 Videos</h2>
        <div className="h-[2px] flex-1 bg-gradient-to-r from-indigo-500/30 to-transparent" />
        <Link href="/blog/videos" className="text-sm font-medium text-indigo-400 hover:text-indigo-300">
          All {VIDEO_LIBRARY.length} videos →
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {newest.map((x) => <VideoLibraryCard key={x.youtubeId} video={{ ...x, shape: "wide" }} showCategory />)}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {activeCategories().map((c) => (
          <Link key={c.key} href={categoryPath(c.key)} className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300 transition hover:bg-white/10">
            {c.emoji} {c.name}
          </Link>
        ))}
      </div>
    </section>
  );
}

/** Under a post on the same topic: up to 4 videos and a link to the topic page. */
export function PostTopicVideos({ category, skipYoutubeId }: { category: VideoCategoryKey; skipYoutubeId?: string }) {
  const cat = categoryByKey(category);
  // The post's own video is already at the top of the post — don't show it twice.
  const list = videosIn(category).filter((x) => x.youtubeId !== skipYoutubeId).slice(0, 4);
  if (!cat || list.length === 0) return null;
  return (
    <section aria-labelledby="topic-videos" className="imotara-glass-soft rounded-2xl px-5 py-6 shadow-md sm:px-8">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id="topic-videos" className="text-base font-semibold text-zinc-100">🎬 Videos on this topic</h2>
        <Link href={categoryPath(category)} className="text-sm text-indigo-400 hover:text-indigo-300">{cat.emoji} {cat.name} →</Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {list.map((x) => <VideoLibraryCard key={x.youtubeId} video={{ ...x, shape: "wide" }} />)}
      </div>
    </section>
  );
}
