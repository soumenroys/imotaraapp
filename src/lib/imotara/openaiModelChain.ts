// src/lib/imotara/openaiModelChain.ts
//
// 🔑 Owner, 5 Dec 2026 (option A): when OpenAI RETIRES the reply model, move on to the
// next model we chose in advance, instead of silently running every reply on the
// Gemini backup. Gemini already self-heals (GEMINI_LAST_RESORT_MODEL); OpenAI did not.
//
//   IMOTARA_AI_MODEL        the model in use (today gpt-4.1)
//   IMOTARA_AI_MODEL_NEXT   comma list, tried in order once the one before it is retired
//                           (default below). Set it in Vercel — no code deploy needed.
//
// "Retired" is decided ONLY from OpenAI's own answer: HTTP 404, or an error whose
// code/message says the model is not found / does not exist / is deprecated.
// A timeout, 5xx, 429 or billing error is NOT retirement — those keep the old path
// (Gemini backup + "OpenAI unavailable" alert), so a bad hour never switches models.
//
// The switch lives in this server instance's memory: once gpt-4.1 has answered
// "model not found", the next requests on that instance go straight to the next
// model (no extra failed call per reply). A fresh instance learns it again with
// one failed call. Nothing is written anywhere.
//
// ⚠️ Own module because aiClient.ts is "use server" (only async exports allowed there).

/** Newer OpenAI models, nearest first. Read from OpenAI's model list on 5 Dec 2026. */
export const DEFAULT_NEXT_MODELS = ["gpt-5.1", "gpt-5.5"] as const;

const retired = new Set<string>();

function configuredChain(): string[] {
  const primary = (process.env.IMOTARA_AI_MODEL || "gpt-4.1-mini").trim();
  const nextRaw = process.env.IMOTARA_AI_MODEL_NEXT;
  const next = (nextRaw && nextRaw.trim() ? nextRaw.split(",") : [...DEFAULT_NEXT_MODELS])
    .map((s) => s.trim())
    .filter(Boolean);
  return [primary, ...next].filter((m, i, all) => all.indexOf(m) === i);
}

/** The model to use now: the first one in the chain not yet seen retired, or null if all are. */
export function currentOpenAIModel(): string | null {
  return configuredChain().find((m) => !retired.has(m)) ?? null;
}

/** Record that `model` is retired. Returns the model to try next, or null when none is left. */
export function markOpenAIModelRetired(model: string): string | null {
  retired.add(model);
  return currentOpenAIModel();
}

/** Did OpenAI say this model no longer exists? (Not: slow, down, rate-limited, unpaid.) */
export function isModelRetiredError(status: number, bodyText: string): boolean {
  if (status === 404) return true;
  if (status !== 400) return false;
  return /model_not_found|does not exist|has been deprecated|is deprecated|no longer (available|supported)/i.test(bodyText || "");
}

/**
 * The model-specific part of a chat request. gpt-4.x takes max_tokens + temperature;
 * the gpt-5 family and o-series are reasoning models: they take max_completion_tokens,
 * accept no custom temperature, and are asked not to "think" so the reply starts fast.
 * (gpt-5.1 and later accept reasoning_effort "none"; the original gpt-5 only "minimal".)
 */
export function modelRequestFields(
  model: string,
  maxTokens: number,
  temperature: number,
): Record<string, unknown> {
  const m = model.toLowerCase();
  const reasoning = /^gpt-5|^o\d/.test(m);
  if (!reasoning) return { max_tokens: maxTokens, temperature };
  const effort = /^gpt-5(-|$)/.test(m) || /^o\d/.test(m) ? "minimal" : "none";
  return { max_completion_tokens: maxTokens, reasoning_effort: effort };
}

/**
 * For the small direct callers (help chat, voice word conversion): send with the current
 * model; if OpenAI says that model is retired, mark it and send again with the next one.
 * Returns the first response that is not a retirement answer (ok or not), or null when
 * no model is left. Never retries on any other error.
 */
export async function sendWithModelChain(send: (model: string) => Promise<Response>): Promise<Response | null> {
  for (let model = currentOpenAIModel(); model; ) {
    const res = await send(model);
    if (res.ok) return res;
    const body = await res.clone().text().catch(() => "");
    if (!isModelRetiredError(res.status, body)) return res;
    console.error(`[imotara][openai] model "${model}" is retired (HTTP ${res.status}) — trying the next model set in advance`);
    model = markOpenAIModelRetired(model);
  }
  return null;
}

/** Test-only: forget what this instance has seen. */
export function __resetRetiredModelsForTests(): void {
  retired.clear();
}
