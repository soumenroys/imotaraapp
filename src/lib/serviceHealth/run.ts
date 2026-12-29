// src/lib/serviceHealth/run.ts
// #359 — run every check, remember the answer, log outages, send the mails.
//
// 🔑 Owner, 29 Dec 2026: "if any service is down, mail me immediately … say it
// is unavailable for this long … and log when it is restored and how long."

import "server-only";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { runAllChecks, type ServiceCheck } from "./checks";
import { decide, describeOutage, istStamp, type CheckResult, type PrevStatus } from "./decide";

const STATUS_PAGE = "https://www.imotara.com/admin?section=services";

/**
 * Who gets the mails. info@ always; SERVICE_ALERT_TO adds more (comma list).
 * ⚠️ An env var, not a literal: this repository is public, and a personal
 * address does not belong in it.
 */
export function alertRecipients(): string[] {
  const extra = (process.env.SERVICE_ALERT_TO ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return Array.from(new Set(["info@imotara.com", ...extra]));
}

type Mail = { subject: string; text: string };

/**
 * SMTP first (the mailbox every other alert uses); Resend if SMTP itself is the
 * thing that is down — an alert about mail that is sent BY that mail would
 * never arrive.
 */
export async function sendServiceMail(mail: Mail): Promise<boolean> {
  const to = alertRecipients();
  const user = process.env.ALERT_GMAIL_USER?.trim();
  const pass = process.env.ALERT_GMAIL_APP_PASSWORD?.trim();
  if (user && pass) {
    try {
      const nodemailer = (await import("nodemailer")).default;
      const t = nodemailer.createTransport({
        host: process.env.SMTP_HOST?.trim() || "smtp.hostinger.com", port: 465, secure: true, auth: { user, pass },
      });
      await t.sendMail({ from: `"Imotara Service Monitor" <${user}>`, to: to.join(", "), subject: mail.subject, text: mail.text });
      return true;
    } catch (err) {
      console.error("[service-health] SMTP alert failed, trying Resend:", (err as Error)?.message);
    }
  }
  try {
    const { sendOne, fromAddress, isResendConfigured } = await import("@/lib/broadcast/resendClient");
    if (!isResendConfigured()) return false;
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    let any = false;
    for (const addr of to) {
      const out = await sendOne({
        from: fromAddress("Imotara Service Monitor"), to: addr, subject: mail.subject,
        text: mail.text, html: `<pre style="font-family:monospace;white-space:pre-wrap">${esc(mail.text)}</pre>`,
      });
      any = any || out.ok;
    }
    return any;
  } catch (err) {
    console.error("[service-health] Resend alert failed too:", (err as Error)?.message);
    return false;
  }
}

export function downMail(
  check: Pick<ServiceCheck, "label" | "what" | "userImpact">, result: CheckResult,
  sinceIso: string, nowIso: string, reminder: boolean, lastOkIso: string | null,
): Mail {
  const o = describeOutage(lastOkIso, sinceIso, nowIso);
  return {
    subject: `🔴 Imotara: ${check.label} is DOWN${reminder ? ` (still, ${o.forLine})` : ""}`,
    text: [
      `${check.label} (${check.what}) is down.`,
      `Down since: ${o.downLine}`,
      `Down for:   ${o.forLine}`,
      "",
      `What users notice: ${check.userImpact}`,
      `What the check saw: ${result.detail}`,
      "",
      `Status page: ${STATUS_PAGE}`,
      "",
      reminder ? "This is a reminder — you will get one every 6 hours while it stays down." : "You will get one more mail when it is restored.",
    ].join("\n"),
  };
}

export function restoredMail(check: Pick<ServiceCheck, "label" | "what">, downSinceIso: string, nowIso: string, lastOkIso: string | null): Mail {
  const o = describeOutage(lastOkIso, downSinceIso, nowIso);
  return {
    subject: `🟢 Imotara: ${check.label} RESTORED`,
    text: [
      `${check.label} (${check.what}) is working again.`,
      `Down:     ${o.downLine}`,
      `Restored: ${istStamp(nowIso)}`,
      `Down for: ${o.forLine}`,
      "",
      `Log: ${STATUS_PAGE}`,
    ].join("\n"),
  };
}

export function warnMail(check: Pick<ServiceCheck, "label" | "what">, result: CheckResult): Mail {
  return {
    subject: `🟠 Imotara: ${check.label} needs attention`,
    text: [`${check.label} (${check.what}): ${result.detail}`, "", `Status page: ${STATUS_PAGE}`, "", "(At most one mail a day for a warning.)"].join("\n"),
  };
}

type Row = {
  service: string; state: string; since: string; last_ok_at: string | null;
  fail_streak: number; last_alert_at: string | null; open_incident_id: number | null;
};

export async function runServiceHealth(nowIso = new Date().toISOString()) {
  const db = getSupabaseAdmin();
  const { data: prevRows, error } = await db
    .from("service_status")
    .select("service, state, since, last_ok_at, fail_streak, last_alert_at, open_incident_id");
  if (error) throw new Error(`service_status unreadable (${error.message}) — run docs/sql/service_health.sql`);

  const prevById = new Map((prevRows as Row[] ?? []).map((r) => [r.service, r]));
  const outcomes = await runAllChecks();
  const summary: { service: string; state: string; action: string }[] = [];

  for (const { check, result } of outcomes) {
    const p = prevById.get(check.id);
    const prev: PrevStatus = p ? {
      state: p.state as never, since: p.since, failStreak: p.fail_streak,
      lastAlertAt: p.last_alert_at, openIncidentId: p.open_incident_id,
    } : null;
    const d = decide(prev, result, nowIso);
    let openIncidentId = prev?.openIncidentId ?? null;
    let lastAlertAt = prev?.lastAlertAt ?? null;
    // Last check that saw it working. Not touched while it is down, so during
    // an outage this is the last good check BEFORE it (null = never seen working).
    const lastOkAt = p?.last_ok_at ?? null;

    // Open an outage the moment it is first seen (blips are logged too).
    if ((d.action === "open_incident" || d.action === "alert_down") && !openIncidentId) {
      const { data } = await db.from("service_incidents")
        .insert({ service: check.id, kind: "down", started_at: d.since, last_ok_before: lastOkAt, reason: result.detail })
        .select("id").single();
      openIncidentId = (data as { id: number } | null)?.id ?? null;
    }

    if (d.action === "alert_down" || d.action === "remind_down") {
      const sent = await sendServiceMail(downMail(check, result, d.since, nowIso, d.action === "remind_down", lastOkAt));
      if (sent) lastAlertAt = nowIso;
      if (openIncidentId) await db.from("service_incidents").update({ alerted: true, reason: result.detail }).eq("id", openIncidentId);
    }

    if (d.action === "restored" || d.action === "restored_quietly") {
      const downSince = prev?.since ?? nowIso;
      if (openIncidentId) await db.from("service_incidents").update({ ended_at: nowIso }).eq("id", openIncidentId);
      openIncidentId = null;
      if (d.action === "restored") await sendServiceMail(restoredMail(check, downSince, nowIso, lastOkAt));
      lastAlertAt = null;
    }

    if (d.action === "warn") {
      if (await sendServiceMail(warnMail(check, result))) lastAlertAt = nowIso;
    }
    if (d.action === "warn_cleared") lastAlertAt = null;

    await db.from("service_status").upsert({
      service: check.id,
      state: d.state,
      since: d.since,
      last_checked_at: nowIso,
      // A warning (e.g. SSL expiring soon) still means it is working.
      ...(result.state === "ok" || result.state === "warn" ? { last_ok_at: nowIso } : {}),
      detail: result.detail,
      latency_ms: result.latencyMs ?? null,
      fail_streak: d.failStreak,
      last_alert_at: lastAlertAt,
      open_incident_id: openIncidentId,
    });
    summary.push({ service: check.id, state: d.state, action: d.action });
  }
  return summary;
}
