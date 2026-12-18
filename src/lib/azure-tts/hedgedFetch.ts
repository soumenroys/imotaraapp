// src/lib/azure-tts/hedgedFetch.ts
//
// Option A (owner, 13 Dec 2026): "retry very slow clips". Azure normally answers a clip in about
// 0.3–2.2 s, but on 13 Dec one 25-character Bengali clip took 16.5 s. The phone sat in silence
// mid-reply. One slow request is usually just that request, so if Azure has not answered by
// HEDGE_AFTER_MS, a second identical request is sent; whichever answers first, wins, and the other
// is cancelled.
//
// ⚖️ Same voice, same text, same SSML ⇒ the audio is identical, so quality cannot change. Cost: a
// second synthesis only for the rare slow clip. Quota: unchanged — this is server-side, one client
// request.

export const HEDGE_AFTER_MS = 3_000;

/**
 * Runs `attempt` once; if it has not produced a response after `hedgeAfterMs`, runs it again and
 * returns the first OK response. If neither is OK, returns the first non-OK response (so the caller's
 * existing error handling sees a normal Azure answer); if both throw, rethrows the first error.
 * The losing request is aborted.
 */
export async function hedgedFetch(
  attempt: (signal: AbortSignal) => Promise<Response>,
  hedgeAfterMs = HEDGE_AFTER_MS,
  onHedge?: () => void,
): Promise<Response> {
  const controllers: AbortController[] = [];
  const launch = () => {
    const c = new AbortController();
    controllers.push(c);
    return attempt(c.signal).then(
      (res) => ({ res, c }),
      (err: unknown) => ({ err, c }),
    );
  };

  type Out = { res?: Response; err?: unknown; c: AbortController };
  const first = launch();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<"hedge">((r) => { timer = setTimeout(() => r("hedge"), hedgeAfterMs); });
  const early = await Promise.race([first, timedOut]);
  if (early !== "hedge") {
    clearTimeout(timer);
    const o = early as Out;
    if (o.err !== undefined) throw o.err;
    return o.res!;
  }

  onHedge?.();
  const second = launch();
  const pending = new Set<Promise<Out>>([first, second]);
  let firstBad: Out | null = null;
  while (pending.size > 0) {
    const tagged = [...pending].map((p) => p.then((o) => ({ o, p })));
    const { o, p } = await Promise.race(tagged);
    pending.delete(p);
    if (o.res && o.res.ok) {
      for (const c of controllers) if (c !== o.c) { try { c.abort(); } catch { /* done */ } }
      return o.res;
    }
    if (!firstBad) firstBad = o;
  }
  if (firstBad?.res) return firstBad.res;
  throw firstBad?.err;
}
