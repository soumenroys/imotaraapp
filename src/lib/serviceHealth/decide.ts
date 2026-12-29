// src/lib/serviceHealth/decide.ts
// #359 — given what a service was and what the check just saw, what now?
//
// ⚠️ PURE, so every threshold can be argued with in a test. The route does the
// I/O; this decides whether that I/O includes a mail.
//
// 🔑 Owner, 29 Dec 2026: mail when a service is unavailable, say for how long,
// and log when it is restored and how long it was down.

export type CheckState = "ok" | "warn" | "down" | "not_set";

export type CheckResult = {
  state: CheckState;
  /** What a person should read: what was seen and, when known, what to do. */
  detail: string;
  latencyMs?: number | null;
};

export type PrevStatus = {
  state: CheckState;
  since: string;
  failStreak: number;
  lastAlertAt: string | null;
  openIncidentId: number | null;
} | null;

/** Down this many checks in a row before the first mail (2 × 5 min ≈ 10 min). */
export const DOWN_CHECKS_BEFORE_ALERT = 2;
/** Still down after this long since the last mail ⇒ one reminder. */
export const REMIND_AFTER_MS = 6 * 60 * 60 * 1000;
/** A warning (e.g. SSL expiring) mails at most once a day. */
export const WARN_MAIL_EVERY_MS = 24 * 60 * 60 * 1000;

export type Action =
  | "none"
  | "open_incident"      // first failed check: log it, no mail yet (could be a blip)
  | "alert_down"         // failed long enough: mail
  | "remind_down"        // still down, 6 h since the last mail
  | "restored"           // back to ok after an outage that was mailed
  | "restored_quietly"   // back to ok after a blip that never mailed
  | "warn"               // a warning that has not been mailed in 24 h
  | "warn_cleared";

export type Decision = {
  state: CheckState;
  /** When the state now shown began. */
  since: string;
  failStreak: number;
  action: Action;
};

export function decide(prev: PrevStatus, result: CheckResult, nowIso: string): Decision {
  const now = Date.parse(nowIso);
  const prevState = prev?.state ?? "ok";
  const sameState = prevState === result.state;
  const since = sameState && prev ? prev.since : nowIso;
  const lastAlert = prev?.lastAlertAt ? Date.parse(prev.lastAlertAt) : null;

  if (result.state === "down") {
    const failStreak = (prevState === "down" ? prev?.failStreak ?? 0 : 0) + 1;
    let action: Action = "none";
    if (prevState !== "down") action = failStreak >= DOWN_CHECKS_BEFORE_ALERT ? "alert_down" : "open_incident";
    else if (failStreak === DOWN_CHECKS_BEFORE_ALERT) action = "alert_down";
    else if (failStreak > DOWN_CHECKS_BEFORE_ALERT && lastAlert !== null && now - lastAlert >= REMIND_AFTER_MS) action = "remind_down";
    return { state: "down", since, failStreak, action };
  }

  // Not down any more (or never was).
  if (prevState === "down") {
    const mailed = (prev?.failStreak ?? 0) >= DOWN_CHECKS_BEFORE_ALERT;
    return { state: result.state, since: nowIso, failStreak: 0, action: mailed ? "restored" : "restored_quietly" };
  }

  if (result.state === "warn") {
    const due = prevState !== "warn" || lastAlert === null || now - lastAlert >= WARN_MAIL_EVERY_MS;
    return { state: "warn", since, failStreak: 0, action: due ? "warn" : "none" };
  }

  if (prevState === "warn" && result.state === "ok") {
    return { state: "ok", since: nowIso, failStreak: 0, action: "warn_cleared" };
  }

  return { state: result.state, since, failStreak: 0, action: "none" };
}

/** "10 h 37 min" — how long, the way a person says it. */
export function formatDuration(ms: number): string {
  const totalMin = Math.max(0, Math.round(ms / 60000));
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d > 0) return `${d} d ${h} h ${m} min`;
  if (h > 0) return `${h} h ${m} min`;
  return `${m} min`;
}

/** "29 Dec 2026, 11:05 IST" */
export function istStamp(iso: string): string {
  const d = new Date(iso);
  const s = d.toLocaleString("en-GB", {
    timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: false,
  });
  return `${s.replace(" at", ",")} IST`;
}
