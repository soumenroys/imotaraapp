// src/lib/imotara/tokensSwitch.ts
//
// #361: the ONE switch for the whole tokens model. Off (unset) ⇒ today's rules everywhere.
// Turned on only on Day 0, with the owner's OK. Switching it off again is the rollback.
export function tokensEnabled(): boolean {
  return (process.env.IMOTARA_TOKENS ?? "").trim().toLowerCase() === "on";
}
