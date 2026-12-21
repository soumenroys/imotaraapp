// src/lib/connect/callsEnabled.ts
// #281: ONE switch for Connect audio/video calls, read by the browser and the
// server alike. Off (the default) ⇒ everything behaves exactly as before:
// audio/video stay "Coming soon", the API refuses them, no call is sold or
// started. Turn on only after (1) docs/sql/connect_v46 has run, (2) the
// ACS_CONNECTION_STRING key is in Vercel, (3) the owner OKs.
export function callsEnabled(): boolean {
  return process.env.NEXT_PUBLIC_CONNECT_CALLS === "on";
}

/** Session types a companion may offer / a user may book right now. */
export function bookableSessionTypes(): string[] {
  return callsEnabled() ? ["chat", "audio", "video"] : ["chat"];
}
