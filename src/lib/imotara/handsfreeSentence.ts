/**
 * #249 (owner, 12 Dec 2026): hands-free sends the WHOLE sentence, not its first word.
 *
 * Found in the live echo check (#242): "I had a long day at work today." was sent as "I".
 * With `rec.continuous = true` Chrome may hand a sentence over in several final pieces
 * ("I" … "had a long day at work today"). Hands-free sent the FIRST piece at once; the
 * rest arrived while that reply was loading and was dropped — the person's words lost.
 *
 * Fix: pieces are gathered and sent together once no new words have arrived for
 * HANDSFREE_SEND_PAUSE_MS. Everything else is unchanged: the caller still refuses
 * anything heard while a reply is read aloud, and still sends nothing while a reply
 * is in flight.
 */
export const HANDSFREE_SEND_PAUSE_MS = 1200;

/**
 * Voice conversation (owner, 13 Dec 2026, "ChatGPT-like"): the big mic button keeps listening
 * and sends after ~2 s with no new words. The live preview showed it sent after the FIRST
 * word — the old #185 voice mode used one-shot recognition and sent whatever Chrome finished
 * first. People pause to think mid-sentence; 2 s (not hands-free's 1.2 s) lets them, and any
 * words still being heard (interim results, `touch`) hold the send back further.
 */
export const VOICE_MODE_SEND_PAUSE_MS = 2000;

/** Every finished piece in this recognition event — not only the first (`resultIndex`). */
export function finalPiecesFrom(results: ArrayLike<any> | null | undefined, resultIndex: number): string[] {
  const out: string[] = [];
  if (!results) return out;
  for (let i = Math.max(0, resultIndex | 0); i < results.length; i++) {
    const r = results[i];
    if (r && r.isFinal === false) continue; // interim — never sent (interimResults is off anyway)
    const t = String(r?.[0]?.transcript ?? "").trim();
    if (t) out.push(t);
  }
  return out;
}

/** Words still being heard (not finished yet) in this event — shown live, never sent. */
export function interimTextFrom(results: ArrayLike<any> | null | undefined, resultIndex: number): string {
  const out: string[] = [];
  if (!results) return "";
  for (let i = Math.max(0, resultIndex | 0); i < results.length; i++) {
    const r = results[i];
    if (!r || r.isFinal !== false) continue;
    const t = String(r?.[0]?.transcript ?? "").trim();
    if (t) out.push(t);
  }
  return out.join(" ");
}

export type SentenceGatherer = {
  /** Add a finished piece; (re)starts the pause timer. */
  add: (piece: string) => void;
  /** The person is still talking (unfinished words heard): hold the send back another pause. */
  touch: () => void;
  /** Send what is gathered now (an explicit stop keeps what was said, as before). */
  flush: () => void;
  /** Drop what is gathered without sending (page closing). */
  cancel: () => void;
  /** What would be sent now — for tests. */
  pending: () => string;
};

export function createSentenceGatherer(
  send: (text: string) => void,
  opts: {
    pauseMs?: number;
    setTimer?: (fn: () => void, ms: number) => unknown;
    clearTimer?: (id: unknown) => void;
  } = {},
): SentenceGatherer {
  const pauseMs = opts.pauseMs ?? HANDSFREE_SEND_PAUSE_MS;
  const setTimer = opts.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clearTimer = opts.clearTimer ?? ((id: unknown) => clearTimeout(id as ReturnType<typeof setTimeout>));
  let pieces: string[] = [];
  let timer: unknown = null;

  const stopTimer = () => { if (timer !== null) { clearTimer(timer); timer = null; } };
  const text = () => pieces.join(" ").replace(/\s+/g, " ").trim();

  const flush = () => {
    stopTimer();
    const t = text();
    pieces = [];
    if (t) send(t);
  };

  return {
    add(piece: string) {
      const p = String(piece ?? "").trim();
      if (!p) return;
      pieces.push(p);
      stopTimer();
      timer = setTimer(flush, pauseMs);
    },
    touch() {
      if (!pieces.length) return; // nothing gathered yet — nothing to hold back
      stopTimer();
      timer = setTimer(flush, pauseMs);
    },
    flush,
    cancel() { stopTimer(); pieces = []; },
    pending: text,
  };
}
