// Ring addresses per device (owner 24 Dec 2026, #309): a person may use Family on a
// phone, a tablet and a TV — each device keeps its own push address and a family call
// rings all of them. The single `expo_connect_push_token` (last device) is kept as it
// was for the Connect session notices that read it.

export const PUSH_TOKEN_RE = /^Expo(nent)?PushToken\[.+\]$/;
export const MAX_PUSH_TOKENS = 5;

/** Newest first, no repeats, at most MAX_PUSH_TOKENS. */
export function addPushToken(list: unknown, token: string, max = MAX_PUSH_TOKENS): string[] {
  const old = Array.isArray(list) ? list.filter((t): t is string => typeof t === "string" && PUSH_TOKEN_RE.test(t)) : [];
  return [token, ...old.filter((t) => t !== token)].slice(0, max);
}

/** Every saved ring address of a person (the device list, plus the older single field). */
export function pushTokensOf(meta: Record<string, unknown> | null | undefined): string[] {
  const m = meta ?? {};
  const list = Array.isArray(m.expo_connect_push_tokens) ? m.expo_connect_push_tokens : [];
  const single = typeof m.expo_connect_push_token === "string" ? [m.expo_connect_push_token] : [];
  return [...new Set([...list, ...single].filter((t): t is string => typeof t === "string" && PUSH_TOKEN_RE.test(t)))];
}

/** #332 F6: the list without this device (sign-out on a shared TV / tablet). */
export function removePushToken(list: unknown, token: string): string[] {
  const old = Array.isArray(list) ? list.filter((t): t is string => typeof t === "string" && PUSH_TOKEN_RE.test(t)) : [];
  return old.filter((t) => t !== token);
}
