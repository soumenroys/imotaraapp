/**
 * #235 (owner, 10 Dec 2026): the one log line written when a reply fell back to
 * the device/template — so "how often, why, and was the network really down?"
 * can be read from the logs. COUNTS ONLY: each value must be on its fixed list,
 * otherwise it is written as "other", so nothing a client sends can put words,
 * names or ids into the log.
 */
const PLATFORMS = ["ios", "android", "web"] as const;
const REASONS = ["quota", "offline", "timeout", "unreachable", "server", "stall"] as const;
const CONNECTIVITY = ["online", "offline", "unknown"] as const;
const OFFLINE_KINDS = ["none", "no_connection", "unreachable"] as const;

function pick<T extends readonly string[]>(list: T, v: unknown): T[number] | "other" {
  return typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T[number]) : "other";
}

export function formatReplyFallbackLine(body: unknown): string {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  return (
    `[reply-fallback] platform=${pick(PLATFORMS, b.platform)}` +
    ` reason=${pick(REASONS, b.reason)}` +
    ` connectivity=${pick(CONNECTIVITY, b.connectivity)}` +
    ` offline_kind=${pick(OFFLINE_KINDS, b.offlineKind)}`
  );
}
