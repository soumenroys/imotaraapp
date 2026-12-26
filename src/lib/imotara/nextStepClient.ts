// #335 (owner 26 Dec 2026): the page side of the next step under the newest reply.
// The words come from /api/chat-next (only when its switch is on); the buttons' fixed words from nextStepStrings.
export type NextStepLink = "stars" | "connect" | null;
export interface ChatNextStep { offer: string; next: string[]; link: NextStepLink }

export const NEXT_STEP_ENABLED_KEY = "imotara.nextstep.enabled.v1";

/** On unless the person turned it off in Settings. */
export function nextStepEnabled(): boolean {
  try { return localStorage.getItem(NEXT_STEP_ENABLED_KEY) !== "0"; } catch { return true; }
}
export function setNextStepEnabled(on: boolean): void {
  try { localStorage.setItem(NEXT_STEP_ENABLED_KEY, on ? "1" : "0"); } catch { /* private mode */ }
}

/** A clean step or null (switch off, skipped, nothing useful, network trouble — the reply is never affected). */
export function cleanClientStep(raw: unknown): ChatNextStep | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const offer = typeof r.offer === "string" ? r.offer.trim() : "";
  const next = Array.isArray(r.next) ? r.next.filter((x): x is string => typeof x === "string" && x.trim() !== "").map((x) => x.trim()).slice(0, 2) : [];
  const link: NextStepLink = r.link === "stars" || r.link === "connect" ? r.link : null;
  if (!offer && next.length === 0 && !link) return null;
  return { offer, next, link };
}

export async function fetchNextStep(input: {
  lang: string; userText: string; reply: string; prior: string[]; crisis: boolean; linkUsed: boolean; connectShown: boolean;
  headers?: Record<string, string>;
}): Promise<ChatNextStep | null> {
  const { headers, ...body } = input;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 15000);
    const res = await fetch("/api/chat-next", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(headers ?? {}) },
      body: JSON.stringify(body),
      signal: ctl.signal,
    }).finally(() => clearTimeout(t));
    if (!res.ok) return null;
    return cleanClientStep(await res.json());
  } catch {
    return null;
  }
}

/** What the model sees of an earlier reply: the reply plus the offer shown under it (so "Yes" makes sense). */
export function contentWithOffer(content: string, step?: ChatNextStep | null): string {
  return step?.offer ? `${content}\n\n${step.offer}` : content;
}

/** Resolves to `p`'s value, or null after `ms` (the voice offer never holds the mic shut for long). */
export function withinMs<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
}

// Chat → Your stars carries the topic in this tab's storage (never the URL); Your stars puts it in its box
// and the person still presses Send.
const STARS_DRAFT_KEY = "imotara.starsDraft.v1";
export function saveStarsDraft(text: string): void {
  try { const t = text.trim().slice(0, 300); if (t) sessionStorage.setItem(STARS_DRAFT_KEY, t); } catch { /* private mode */ }
}
export function takeStarsDraft(): string {
  try { const t = sessionStorage.getItem(STARS_DRAFT_KEY) ?? ""; sessionStorage.removeItem(STARS_DRAFT_KEY); return t; } catch { return ""; }
}
