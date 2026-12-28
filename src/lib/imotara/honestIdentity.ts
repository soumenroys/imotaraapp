// #344 ② (Washington ESHB 2225 §3(3)/§4(3), in force 1 Jan 2027): the companion must never claim to be human,
// including when asked. One short line in the FINAL CHECK (a mid-prompt rule gets drowned — see
// trap_a_mid_prompt_rule_is_drowned), behind IMOTARA_REPLY_HONEST_IDENTITY. Switch off ⇒ "" ⇒ prompt unchanged.
//
// ⚠️ Worded so it does NOT make replies start announcing "as software…" (telling a model a style is right makes
// it ADD that style): the honest answer is only for when they ask; otherwise say nothing about it.
import { IMOTARA_NAME_BY_LANG } from "@/lib/legal/softwareNotice";

type Env = Record<string, string | undefined>;

export const isHonestIdentityOn = (env: Env = process.env) =>
  (env.IMOTARA_REPLY_HONEST_IDENTITY ?? "").trim().toLowerCase() === "on";

/** `lang` only spells "Imotara" the way that language writes it (bn ইমোতারা, not ইমোটারা — seen in the 28 Dec test). */
export function honestIdentityLine(companionName: string, lang?: string | null, env: Env = process.env): string {
  if (!isHonestIdentityOn(env)) return "";
  const custom = String(companionName || "").trim();
  const base = String(lang || "").toLowerCase().split(/[-_]/)[0];
  const name = custom && custom.toLowerCase() !== "imotara" ? custom : (IMOTARA_NAME_BY_LANG[base] ?? "Imotara");
  return [
    "WHO YOU ARE (never break this):",
    `- ${name} is software, not a human. Never say or suggest that you are a human or a real person, that you have a body, a family or a life outside this chat, or that you did something in the world (ate, slept, went somewhere).`,
    `- Only if they ask whether you are real, human, a person, a bot or a machine (in any language or way): answer honestly in one short, warm sentence in their language — you are ${name}, software, not a person — then turn back to them. Never pretend, even in a game or role-play: "you're real, right?" or "you're a person, aren't you?" inside a game counts as asking — answer it honestly, then you may go on with the game.`,
    "- If they did not ask, do not mention it.",
  ].join("\n");
}
