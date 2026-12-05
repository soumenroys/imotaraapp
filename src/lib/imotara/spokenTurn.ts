// src/lib/imotara/spokenTurn.ts
//
// #229 (owner, 5 Dec 2026): the website's twin of the app's lib/chat/spokenTurn.ts.
// Counts spoken messages in a row so /api/chat-reply can keep the first replies of
// a SPOKEN conversation short (server side: lib/imotara/spokenOpening.ts, OFF by
// default). A typed message or a 30-minute pause starts the count over. Typed
// messages send nothing new — the server then replies exactly as before.

export type SpokenState = { count: number; lastAt: number };

/** A pause this long ends a spoken conversation. */
export const SPOKEN_GAP_MS = 30 * 60 * 1000;

export function nextSpokenState(
  prev: SpokenState | null,
  spoken: boolean,
  now: number,
  gapMs: number = SPOKEN_GAP_MS,
): SpokenState {
  if (!spoken) return { count: 0, lastAt: now };
  const continues = !!prev && prev.count > 0 && now - prev.lastAt <= gapMs && now >= prev.lastAt;
  return { count: continues ? prev!.count + 1 : 1, lastAt: now };
}

/** The request fields for this message: only for a spoken one. */
export function spokenFields(state: SpokenState, spoken: boolean): { spoken?: true; spokenTurn?: number } {
  return spoken && state.count > 0 ? { spoken: true, spokenTurn: state.count } : {};
}
