// src/lib/voice/ttsClip.ts — one spoken clip for the website's read-aloud (chat/page.tsx).
//
// ── Option A (owner, 13 Dec 2026): PLAY WHILE DOWNLOADING — the FIRST clip of a reading only ─────
// The HD voices (bn hi ta te kn) send their first audio in ~0.5 s but take 2–11 s to FINISH a clip;
// the old path waited for the whole first clip before any sound. Now the first clip is asked for as a
// short-lived sealed link (same body, same checks, `?ticket=1`) and played by an <audio> as it arrives.
// 🔑 FIRST CLIP ONLY: later clips are downloaded ahead while earlier ones play (gapless today), and
//   iPhone Safari never preloads an <audio> link — streaming them could only ADD gaps.
// ⚖️ Same voice, same words, same speed — only WHEN the first sound starts changes. Every failure of
//   the new path falls back to the old one for that clip (download, then play):
//   • an older server (or tickets switched off) answers with audio ⇒ used as-is;
//   • ticket refused (404/405/413/503) ⇒ plain POST;
//   • the browser cannot open the link (media error before any sound) ⇒ plain POST, then play.
// ⛔ 429 and other errors throw `TTS <status>` exactly as before (the quota notice depends on it).
export type TtsClip =
  | { blob: Blob; speedApplied: boolean; audio?: undefined; fallback?: undefined }
  | { audio: HTMLAudioElement; speedApplied: boolean; blob?: undefined; fallback: () => Promise<TtsClip> };

export const TICKET_FALLBACK_STATUSES = new Set([404, 405, 413, 503]);

/** `fetchSignal` may carry a per-fetch timeout; `lifeSignal` is the reading itself (stop/barge-in). */
export async function fetchTtsClip(
  body: Record<string, unknown>,
  headers: Record<string, string>,
  fetchSignal: AbortSignal,
  lifeSignal: AbortSignal,
  stream: boolean,
): Promise<TtsClip> {
  const plainWith = async (sig: AbortSignal): Promise<TtsClip> => {
    const res = await fetch("/api/tts", { method: "POST", headers, body: JSON.stringify(body), signal: sig });
    if (!res.ok) throw new Error(`TTS ${res.status}`);
    return { blob: await res.blob(), speedApplied: res.headers.get("x-imotara-speed") === "applied" };
  };
  if (!stream) return plainWith(fetchSignal);
  const res = await fetch("/api/tts?ticket=1", { method: "POST", headers, body: JSON.stringify(body), signal: fetchSignal });
  const type = res.headers.get("content-type") ?? "";
  if (res.ok && !/application\/json/i.test(type)) {
    return { blob: await res.blob(), speedApplied: res.headers.get("x-imotara-speed") === "applied" };
  }
  if (!res.ok) {
    if (TICKET_FALLBACK_STATUSES.has(res.status)) return plainWith(fetchSignal);
    throw new Error(`TTS ${res.status}`);
  }
  let url: string | undefined;
  let speedApplied = false;
  try {
    const j = (await res.json()) as { url?: unknown; speedApplied?: unknown };
    if (typeof j.url === "string" && j.url.startsWith("/api/tts?t=")) url = j.url;
    speedApplied = j.speedApplied === true;
  } catch { /* malformed — plain path */ }
  if (!url) return plainWith(fetchSignal);
  if (lifeSignal.aborted) throw new DOMException("aborted", "AbortError");
  const audio = new Audio();
  audio.preload = "auto";
  audio.src = url;
  // Used only if the browser cannot open the link: the old download, with its own 20 s ceiling.
  const fallback = async (): Promise<TtsClip> => {
    // Its own controller (never the shared one — mobile's U2), following the reading's stop.
    const ctrl = new AbortController();
    let timedOut = false;
    const onStop = () => ctrl.abort();
    if (lifeSignal.aborted) ctrl.abort(); else lifeSignal.addEventListener("abort", onStop, { once: true });
    const timer = setTimeout(() => { timedOut = true; ctrl.abort(); }, CHUNK_FETCH_TIMEOUT_MS);
    try { return await plainWith(ctrl.signal); }
    // 🔑 A TIMEOUT IS NOT A USER STOP (mobile's D2): rethrown as an ordinary failure so the fallback runs.
    catch (err) { if (timedOut) throw new Error(`TTS chunk timed out after ${CHUNK_FETCH_TIMEOUT_MS}ms`); throw err; }
    finally { clearTimeout(timer); lifeSignal.removeEventListener("abort", onStop); }
  };
  return { audio, speedApplied, fallback };
}

/**
 * Plays one clip either way it arrived. Resolves when it ends; rejects on error or stop (AbortError).
 * A streamed clip the browser cannot open (media error before any sound) is downloaded the old way and
 * played instead. 🔴 A STREAM CAN STALL (network drop) — a downloaded blob never could: no progress for
 * 10 s rejects as an ordinary failure, so the caller's browser-voice fallback runs instead of silence.
 */
export function playTtsClip(clip: TtsClip, playRate: number, signal: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) { reject(new DOMException("aborted", "AbortError")); return; }
    const objectUrl = clip.blob ? URL.createObjectURL(clip.blob) : null;
    const audio = clip.audio ?? new Audio(objectUrl!);
    audio.playbackRate = playRate;
    let lastT = -1;
    let lastMove = Date.now();
    let heard = false;
    let settled = false;
    const cleanup = () => {
      if (watchdog) clearInterval(watchdog);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (clip.audio) { audio.pause(); audio.removeAttribute("src"); try { audio.load(); } catch { /* gone */ } }
      signal.removeEventListener("abort", onAbort);
    };
    const settle = (err?: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (err) reject(err); else resolve();
    };
    const watchdog = clip.audio
      ? setInterval(() => {
          if (audio.currentTime !== lastT) { lastT = audio.currentTime; lastMove = Date.now(); if (lastT > 0) heard = true; }
          else if (Date.now() - lastMove > STREAM_STALL_MS) settle(new Error("streamed clip stalled"));
        }, 1000)
      : null;
    const onAbort = () => { audio.pause(); settle(new DOMException("aborted", "AbortError")); };
    signal.addEventListener("abort", onAbort, { once: true });
    audio.ontimeupdate = () => { if (audio.currentTime > 0) heard = true; };
    audio.onended = () => settle();
    audio.onerror = () => {
      if (clip.fallback && !heard && !settled && !signal.aborted) {
        // The link would not open — this clip the old way. Nothing was heard, so nothing repeats.
        settled = true;
        cleanup();
        clip.fallback().then((c) => playTtsClip(c, playRate, signal)).then(resolve, reject);
        return;
      }
      settle(new Error("audio playback failed"));
    };
    audio.play().catch((err) => {
      // A media error also rejects play(); onerror above owns that case.
      if (clip.fallback && err instanceof DOMException && err.name === "NotSupportedError") return;
      settle(err);
    });
  });
}

/** Same ceiling as the page's per-chunk fetches (chat/page.tsx CHUNK_FETCH_TIMEOUT_MS, mobile's 20 s). */
const CHUNK_FETCH_TIMEOUT_MS = 20_000;

/** Ms without playback progress before a STREAMED clip counts as stalled. */
export const STREAM_STALL_MS = 10_000;
