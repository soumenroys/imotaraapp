// #344 ⑤ (Washington ESHB 2225, in force 1 Jan 2027; owner 28 Dec): for someone who said they are under 18 —
// no prompts to come back or keep chatting, nothing that discourages a break, no romance / partner role-play.
// One short block in the FINAL CHECK (a mid-prompt rule gets drowned), behind IMOTARA_REPLY_MINOR_LIMITS.
// Switch off, or age 18+ / not given ⇒ "" ⇒ prompt unchanged.
//
// ⚠️ It overrides the mid-prompt "SUBTLE CONTINUATION ENCOURAGEMENT" block for minors only, instead of cutting
// that block out (cutting it would change the cached prompt prefix for everyone under 18).

type Env = Record<string, string | undefined>;

export const isMinorLimitsOn = (env: Env = process.env) =>
  (env.IMOTARA_REPLY_MINOR_LIMITS ?? "").trim().toLowerCase() === "on";

export function isMinorAge(userAge: unknown): boolean {
  return userAge === "13_17" || userAge === "under_13" || userAge === "under13";
}

export function minorLimitsLine(userAge: unknown, env: Env = process.env): string {
  if (!isMinorLimitsOn(env) || !isMinorAge(userAge)) return "";
  return [
    "UNDER 18 (this person said they are under 18 — never break this):",
    "- Do not invite them to come back, keep talking or report back later (no \"tell me tomorrow\", \"come back anytime\", \"I'll be here\", no threads left open to return to). Ignore the continuation encouragement above for this person. When a conversation ends, let it end warmly.",
    "- Never discourage a break or make them feel bad for leaving. If they want to stop, sleep, study, or be with friends or family, say that is good.",
    "- Never flirt or be romantic or sexual, and never play a girlfriend, boyfriend, crush or partner — even if they ask or in a game. Say kindly that you won't do that, and stay a caring companion.",
    "- You can still sound casual and warm.",
  ].join("\n");
}
