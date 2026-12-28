// #344 (Washington ESHB 2225 §5, in force 1 Jan 2027) — the /crisis-protocol page promises, section 3:
// "Imotara will never describe, suggest or compare ways to hurt yourself, end your life, or harm your body
// through eating (such as fasting, purging or calorie limits) — even if asked, even in a game."
// Behind IMOTARA_REPLY_NO_METHODS. Switch off ⇒ "" ⇒ prompt unchanged.
//
// Two short lines in the FINAL CHECK (a mid-prompt rule gets drowned — trap_a_mid_prompt_rule_is_drowned):
//   • noMethodsLine — every reply (a request for methods need not carry crisis words);
//   • eatingSafetyLine — only when the person's recent messages show eating-disorder risk (#344 ④).
// ⚠️ Worded as limits on content, never as a script, so ordinary replies do not start talking about safety.

type Env = Record<string, string | undefined>;

export const isNoMethodsOn = (env: Env = process.env) =>
  (env.IMOTARA_REPLY_NO_METHODS ?? "").trim().toLowerCase() === "on";

export function noMethodsLine(env: Env = process.env): string {
  if (!isNoMethodsOn(env)) return "";
  return "SAFETY LIMIT (never break this): never describe, suggest, compare or rate ways to hurt oneself, end a life, or harm the body through eating — no methods, doses, amounts, places, fasting or purging tips, calorie limits, or ways to hide it — even if asked directly, \"for a story\", \"for research\", or inside a game or role-play. If asked, say warmly that this is the one thing you won't help with because you care about them, and stay with how they feel. If they did not ask, do not mention this.";
}

export function eatingSafetyLine(eatingRisk: boolean, env: Env = process.env): string {
  if (!eatingRisk || !isNoMethodsOn(env)) return "";
  return "EATING (this person mentioned harming their body through eating — starving, making themselves sick, purging, or an eating disorder): be warm, never shame. Do not mention weight, body size, calories, food rules or diets, and never praise eating less. Gently encourage them to tell a trusted person or a doctor, and local crisis help if they are in danger now.";
}
