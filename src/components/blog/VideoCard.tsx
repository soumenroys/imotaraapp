// src/components/blog/VideoCard.tsx
// #313: a video card that is only a LINK to YouTube — our own thumbnail copy,
// no YouTube script, no iframe, no cookie until the reader clicks.
// ⇒ src/data/imotaraVideos.ts for why.

import Image from "next/image";
import Link from "next/link";
import {
  IMOTARA_VIDEOS,
  formatChapterTime,
  youtubeWatchUrl,
  type ImotaraVideoKey,
} from "@/data/imotaraVideos";

export function VideoCard({
  video,
  showChapters = false,
}: {
  video: ImotaraVideoKey;
  showChapters?: boolean;
}) {
  const v = IMOTARA_VIDEOS[video];
  const url = youtubeWatchUrl(v);

  return (
    <figure className="not-prose overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="group relative block aspect-video w-full overflow-hidden"
        aria-label={`Watch on YouTube: ${v.title} (${v.lengthLabel}, opens YouTube)`}
      >
        <Image
          src={v.thumbnail}
          alt=""
          fill
          sizes="(min-width: 1024px) 800px, 100vw"
          className="object-cover transition duration-300 group-hover:scale-[1.02]"
        />
        <span className="absolute inset-0 flex items-center justify-center bg-black/20 transition group-hover:bg-black/10">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-black/70 text-2xl text-white shadow-lg ring-1 ring-white/30">
            ▶
          </span>
        </span>
        <span className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 text-[11px] font-medium text-white">
          {v.lengthLabel}
        </span>
      </a>
      <figcaption className="px-4 py-3 text-sm leading-6 text-zinc-300">
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-sky-300 underline-offset-2 hover:underline"
        >
          {v.title}
        </a>
        <span className="block text-[11px] text-zinc-500">Opens on YouTube · {v.lengthLabel}</span>
      </figcaption>

      {showChapters && (
        <details className="border-t border-white/10 px-4 py-3 text-sm text-zinc-300">
          <summary className="cursor-pointer text-xs font-medium text-zinc-400 hover:text-zinc-200">
            Chapters ({v.chapters.length})
          </summary>
          <ol className="mt-2 grid gap-1 sm:grid-cols-2">
            {v.chapters.map((c) => (
              <li key={c.at}>
                <a
                  href={youtubeWatchUrl(v, c.at)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-sky-300"
                >
                  <span className="mr-2 font-mono text-[11px] text-zinc-500">
                    {formatChapterTime(c.at)}
                  </span>
                  {c.label}
                </a>
              </li>
            ))}
          </ol>
        </details>
      )}
    </figure>
  );
}

/** One line inside an older post: "There's a short video on this →". */
export function VideoLink({ video, children }: { video: ImotaraVideoKey; children: React.ReactNode }) {
  const v = IMOTARA_VIDEOS[video];
  return (
    <p className="rounded-xl border border-sky-400/20 bg-sky-500/5 px-4 py-3 text-sm leading-6 text-zinc-300">
      🎬 {children}{" "}
      <a
        href={youtubeWatchUrl(v)}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-sky-300 underline-offset-2 hover:underline"
      >
        Watch “{v.title}” ({v.lengthLabel}) on YouTube
      </a>
      {" · "}
      <Link href={`/blog/${v.postSlug}`} className="text-sky-300 underline-offset-2 hover:underline">
        read the summary
      </Link>
    </p>
  );
}
