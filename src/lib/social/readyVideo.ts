// src/lib/social/readyVideo.ts
// Ready-made videos: a finished MP4 we made ourselves, posted as it is.
//
// 🔑 WHY THIS EXISTS (owner, 02 Jan 2027: "Auto-poster" for the 26 new videos).
// Every other video this system posts is drawn by it (animate.ts) and served by
// /api/social/video/[id]. A ready-made video is a file a person already
// finished — a YouTube walkthrough or Short — and it only needs to reach
// Facebook and Instagram on its day.
//
// ⚠️ WHY A SIGNED STORAGE LINK, NOT OUR OWN VIDEO ROUTE. These files are
// 12–50 MB. Our route reads the whole file into the function and sends it
// back, which is fine for a few-second card and wrong for a four-minute
// video. Meta fetches the file itself, so a short-lived signed link to the
// private bucket gives it the bytes directly.
//
// 🔑 HOW A POST SAYS IT IS ONE: `media_kind = 'short_video'` (so every channel
// rule that already knows videos still applies ⇒ mediaPlan.ts) and
// `media_path` starting with READY_PREFIX. Nothing else writes that prefix:
// ensureCard.ts writes `<post-id>/...` paths.

import type { SupabaseClient } from "@supabase/supabase-js";
import { CARD_BUCKET } from "@/lib/social/cardStore";

export const READY_PREFIX = "ready/";

/** Long enough for Meta to fetch and transcode; short enough to be useless later. */
export const READY_LINK_SECONDS = 60 * 60;

export function isReadyVideoPath(path: string | null | undefined): path is string {
  return typeof path === "string" && path.startsWith(READY_PREFIX) && path.endsWith(".mp4") && !path.includes("..");
}

/**
 * A link Meta can fetch, or the reason there is none.
 * ⛔ Never falls back to our own route: that would 404 and read like a
 * missing file, when the real problem is the storage link.
 */
export async function readyVideoUrl(
  db: SupabaseClient,
  path: string,
): Promise<{ ok: true; url: string } | { ok: false; why: string }> {
  if (!isReadyVideoPath(path)) return { ok: false, why: `"${path}" is not a ready-made video path.` };
  const { data, error } = await db.storage.from(CARD_BUCKET).createSignedUrl(path, READY_LINK_SECONDS);
  if (error || !data?.signedUrl) {
    return { ok: false, why: `No signed link for ${path}: ${error?.message ?? "storage returned none"}.` };
  }
  return { ok: true, url: data.signedUrl };
}
