// src/components/blog/VideoLibraryGrid.tsx
// 02 Jan 2027 (owner): the blog's Videos section. Each card opens OUR page for the video
// (/blog/videos/<slug>), which links out to YouTube. Our own thumbnail copy, no YouTube script.
// ⇒ src/data/videoLibrary.ts

import Image from "next/image";
import Link from "next/link";
import {
  categoryByKey,
  videoLength,
  videoPath,
  videoThumb,
  type LibraryVideo,
} from "@/data/videoLibrary";

function PlayBadge({ length }: { length: string }) {
  return (
    // Fixed colours: the light theme remaps bg-black/text-white utilities, and this sits on a picture.
    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: "rgba(0,0,0,0.75)", color: "#fff" }}>
      <svg viewBox="0 0 16 16" fill="currentColor" className="h-2.5 w-2.5" aria-hidden>
        <path d="M4 2.5v11l9-5.5-9-5.5Z" />
      </svg>
      {length}
    </span>
  );
}

export function VideoLibraryCard({ video, showCategory = false }: { video: LibraryVideo; showCategory?: boolean }) {
  const tall = video.shape === "tall";
  const cat = categoryByKey(video.category);
  return (
    <Link
      href={videoPath(video)}
      className="group imotara-glass-card flex flex-col overflow-hidden rounded-2xl shadow-lg transition hover:ring-1 hover:ring-indigo-400/40"
    >
      <span className={`relative block w-full overflow-hidden bg-black/40 ${tall ? "aspect-[9/16]" : "aspect-video"}`}>
        <Image
          src={videoThumb(video)}
          alt=""
          fill
          sizes={tall ? "(min-width: 1024px) 200px, 45vw" : "(min-width: 1024px) 320px, 90vw"}
          className="object-cover transition duration-300 group-hover:scale-[1.03]"
        />
        <PlayBadge length={videoLength(video)} />
      </span>
      <span className="flex flex-1 flex-col px-3 py-3">
        {showCategory && cat && (
          <span className="mb-1 text-[10px] font-medium uppercase tracking-[0.12em] text-indigo-400">
            {cat.emoji} {cat.name}
          </span>
        )}
        <span className={`font-semibold leading-snug text-zinc-100 group-hover:text-white ${tall ? "text-xs line-clamp-3" : "text-sm line-clamp-2"}`}>
          {video.title}
        </span>
      </span>
    </Link>
  );
}

/** Wide videos in a 16:9 row, upright shorts in a tighter row under them. */
export function VideoLibraryGrid({ videos, showCategory = false }: { videos: LibraryVideo[]; showCategory?: boolean }) {
  const wide = videos.filter((x) => x.shape === "wide");
  const tall = videos.filter((x) => x.shape === "tall");
  return (
    <div className="flex flex-col gap-4">
      {wide.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {wide.map((x) => <VideoLibraryCard key={x.youtubeId} video={x} showCategory={showCategory} />)}
        </div>
      )}
      {tall.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {tall.map((x) => <VideoLibraryCard key={x.youtubeId} video={x} showCategory={showCategory} />)}
        </div>
      )}
    </div>
  );
}
