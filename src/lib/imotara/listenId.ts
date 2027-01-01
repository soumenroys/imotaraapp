// #361 step 18 (1 Jan 2027): one id for one listen (a story, a guided yoga session) — sent with every voice
// request of that listen so the server charges it once (lib/imotara/voiceCharge.ts).
export function newListenId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  } catch { /* old browser */ }
  return `l${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}
