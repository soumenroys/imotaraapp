// src/lib/connect/mailer.ts
// Transactional email sender for Imotara Connect — recharge invoices and session notifications.

import "server-only";
import nodemailer from "nodemailer";

const SMTP_HOST      = process.env.SMTP_HOST                ?? "smtp.hostinger.com";
const FROM_USER      = process.env.ALERT_GMAIL_USER?.trim() ?? "";
const FROM_PASS      = process.env.ALERT_GMAIL_APP_PASSWORD?.trim() ?? "";
const FROM_LABEL     = `"Imotara Connect" <${FROM_USER}>`;
const SUPPORT        = "social@imotara.com"; // standing rule 22 Dec: public email = social@
const CONNECT_URL    = "https://imotara.com/connect";
// Internal address that receives platform revenue notifications after every session.
const PLATFORM_EMAIL = process.env.CONNECT_PLATFORM_EMAIL ?? "info@imotara.com";

function makeTransporter() {
  if (!FROM_USER || !FROM_PASS) return null;
  return nodemailer.createTransport({
    host: SMTP_HOST, port: 465, secure: true,
    auth: { user: FROM_USER, pass: FROM_PASS },
  });
}

function fmt(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en", {
      style: "currency", currency,
      minimumFractionDigits: 2, maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

function footer() {
  return [
    ``,
    `──────────────────────────────────────────`,
    `Questions? Contact us at ${SUPPORT}`,
    `Imotara Connect · imotara.com`,
  ].join("\n");
}

// Escapes user-supplied strings before interpolating them into HTML templates
// to prevent XSS if a consultant or user sets a display name containing HTML chars.
function htmlEscape(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function send(to: string, subject: string, text: string, html?: string) {
  const t = makeTransporter();
  if (!t) {
    console.warn("[connect/mailer] SMTP not configured — email skipped:", subject);
    return;
  }
  try {
    await t.sendMail({ from: FROM_LABEL, to, subject, text, html });
  } catch (err) {
    console.error("[connect/mailer] send failed:", subject, err);
  }
}

/**
 * Invoice email to user after a successful Connect session recharge.
 */
export async function sendRechargeInvoiceEmail(data: {
  userEmail:       string;
  userName?:       string | null;
  consultantName:  string;
  minutesCredited: number;
  /** What was bought, e.g. "5 min video call" — shown instead of the internal balance unit when known. */
  boughtLabel?:    string;
  amount:          number;
  currency:        string;
  paymentId:       string;
  invoiceNumber?:  string;
}) {
  const greet  = data.userName ? `Hi ${data.userName},` : "Hi,";
  const boughtStr = data.boughtLabel ?? `${data.minutesCredited} min`;
  const amtStr = fmt(data.amount, data.currency);
  const subject = `Imotara Connect — Payment Receipt (${amtStr})`;
  const text = [
    greet,
    ``,
    `Your payment has been received. Here are your receipt details:`,
    ``,
    `  Companion:        ${data.consultantName}`,
    `  Minutes bought:   ${boughtStr}`,
    `  Amount paid:      ${amtStr}`,
    `  Payment ref:      ${data.paymentId}`,
    data.invoiceNumber ? `  Invoice number:   ${data.invoiceNumber}` : "",
    ``,
    `Your session minutes are now available. Visit Imotara Connect to start your session:`,
    `${CONNECT_URL}`,
    footer(),
  ].filter((l) => l !== "").join("\n");

  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"/>
<style>
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#111827;background:#f9fafb;padding:24px;margin:0}
.card{background:#fff;border-radius:12px;max-width:560px;margin:auto;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.07)}
.hdr{background:linear-gradient(135deg,#4f46e5,#0ea5e9);padding:28px 36px;color:#fff}
.hdr-title{font-size:20px;font-weight:700}.hdr-sub{font-size:12px;opacity:.8;margin-top:4px}
.body{padding:32px 36px}
.row{display:flex;justify-content:space-between;font-size:14px;margin-bottom:10px}
.lbl{color:#6b7280}.val{font-weight:500}
.amt{background:#f5f3ff;border-radius:8px;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;margin-top:18px}
.amt-lbl{font-size:13px;color:#4f46e5;font-weight:600}.amt-val{font-size:22px;font-weight:700;color:#312e81}
.cta{display:block;margin:24px auto 0;background:#4f46e5;color:#fff;text-decoration:none;border-radius:8px;padding:12px 24px;text-align:center;font-weight:600;font-size:14px;max-width:200px}
.ftr{background:#f9fafb;padding:16px 36px;font-size:11px;color:#9ca3af;text-align:center}
</style></head><body>
<div class="card">
  <div class="hdr"><div class="hdr-title">Payment Receipt</div><div class="hdr-sub">Imotara Connect</div></div>
  <div class="body">
    <div class="row"><span class="lbl">Companion</span><span class="val">${htmlEscape(data.consultantName)}</span></div>
    <div class="row"><span class="lbl">Minutes bought</span><span class="val">${htmlEscape(boughtStr)}</span></div>
    <div class="row"><span class="lbl">Payment reference</span><span class="val" style="font-family:monospace;font-size:12px">${htmlEscape(data.paymentId)}</span></div>
    ${data.invoiceNumber ? `<div class="row"><span class="lbl">Invoice number</span><span class="val">${htmlEscape(data.invoiceNumber)}</span></div>` : ""}
    <div class="amt"><span class="amt-lbl">Total paid</span><span class="amt-val">${amtStr}</span></div>
    <a href="${CONNECT_URL}" class="cta">Start Your Session</a>
  </div>
  <div class="ftr">Questions? Contact us at ${SUPPORT}<br/>Imotara Connect · imotara.com</div>
</div>
</body></html>`;

  await send(data.userEmail, subject, text, html);
}

/**
 * #332 P10: receipt for money added to a FAMILY shared balance (#309).
 * Sent once per payment, by whichever of verify / webhook added it.
 */
export async function sendFamilyTopUpReceiptEmail(data: {
  userEmail:      string;
  amount:         number; // rupees
  currency:       string;
  paymentId:      string;
  invoiceNumber?: string;
}) {
  const amtStr = fmt(data.amount, data.currency);
  const subject = `Imotara Connect — Payment Receipt (${amtStr})`;
  const text = [
    "Hi,",
    ``,
    `Your payment has been received and added to your family's shared balance.`,
    ``,
    `  Added to:         Family shared balance`,
    `  Amount paid:      ${amtStr}`,
    `  Payment ref:      ${data.paymentId}`,
    data.invoiceNumber ? `  Invoice number:   ${data.invoiceNumber}` : "",
    ``,
    `Open Family in Imotara Connect to call your family member:`,
    `${CONNECT_URL}?tab=family`,
    footer(),
  ].filter((l) => l !== "").join("\n");
  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"/></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#111827;background:#f9fafb;padding:24px;margin:0">
<div style="background:#fff;border-radius:12px;max-width:560px;margin:auto;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.07)">
  <div style="background:linear-gradient(135deg,#4f46e5,#0ea5e9);padding:28px 36px;color:#fff"><div style="font-size:20px;font-weight:700">Payment Receipt</div><div style="font-size:12px;opacity:.8;margin-top:4px">Imotara Connect · Family</div></div>
  <div style="padding:32px 36px;font-size:14px;line-height:1.7">
    <div><span style="color:#6b7280">Added to</span> — Family shared balance</div>
    <div><span style="color:#6b7280">Payment reference</span> — <span style="font-family:monospace;font-size:12px">${htmlEscape(data.paymentId)}</span></div>
    ${data.invoiceNumber ? `<div><span style="color:#6b7280">Invoice number</span> — ${htmlEscape(data.invoiceNumber)}</div>` : ""}
    <div style="background:#f5f3ff;border-radius:8px;padding:14px 18px;margin-top:18px;font-weight:700;color:#312e81">Total paid: ${amtStr}</div>
  </div>
  <div style="background:#f9fafb;padding:16px 36px;font-size:11px;color:#9ca3af;text-align:center">Questions? Contact us at ${SUPPORT}<br/>Imotara Connect · imotara.com</div>
</div></body></html>`;
  await send(data.userEmail, subject, text, html);
}

/**
 * #332 F4: tell a person that a family member asked to be added (#309). Before,
 * they only saw it if they happened to open the Family tab.
 */
export async function sendFamilyRequestEmail(data: { to: string; who: string }) {
  const subject = `${data.who} wants to add you as family on Imotara`;
  const url = `${CONNECT_URL}?tab=family`;
  const text = [
    "Hi,",
    ``,
    `${data.who} asked to add you as family on Imotara Connect, so the two of you can talk there.`,
    ``,
    `Open Family in Imotara to accept or decline:`,
    url,
    ``,
    `If you don't know this person, simply decline — nothing changes for you.`,
    footer(),
  ].join("\n");
  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"/></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#111827;background:#f9fafb;padding:24px;margin:0">
<div style="background:#fff;border-radius:12px;max-width:560px;margin:auto;padding:28px 32px;box-shadow:0 4px 16px rgba(0,0,0,0.07);font-size:14px;line-height:1.7">
  <p><strong>${htmlEscape(data.who)}</strong> asked to add you as family on Imotara Connect, so the two of you can talk there.</p>
  <p><a href="${url}" style="display:inline-block;background:#4f46e5;color:#fff;text-decoration:none;border-radius:8px;padding:10px 20px;font-weight:600">Open Family</a></p>
  <p style="color:#6b7280;font-size:12px">If you don't know this person, simply decline — nothing changes for you. Questions: ${SUPPORT}</p>
</div></body></html>`;
  await send(data.to, subject, text, html);
}

/**
 * Session completion summary to user — shows what was charged from their pre-paid balance.
 */
export async function sendSessionSummaryEmail(data: {
  userEmail:       string;
  userName?:       string | null;
  consultantName:  string;
  minutesUsed:     number;
  amountCharged:   number;
  currency:        string;
  sessionId:       string;
  invoiceNumber?:  string;
  /** #282: session notes charge (₹, already taken from the balance) and whether the summary is ready. */
  notesCharge?:    number;
  notesReady?:     boolean;
}) {
  const greet  = data.userName ? `Hi ${data.userName},` : "Hi,";
  const notesCharge = data.notesCharge && data.notesCharge > 0 ? data.notesCharge : 0;
  const amtStr = fmt(data.amountCharged + notesCharge, data.currency);
  const notesStr = notesCharge > 0 ? fmt(notesCharge, data.currency) : "";
  const sessionUrl = `${CONNECT_URL}/session/${encodeURIComponent(data.sessionId)}`;
  const subject = `Session complete — ${amtStr} charged | ${data.consultantName}`;
  const historyUrl = `${CONNECT_URL}?tab=sessions`;
  const text = [
    greet,
    ``,
    `Your session on Imotara Connect has completed. Here is your session statement:`,
    ``,
    `  Companion:       ${data.consultantName}`,
    `  Duration:        ${data.minutesUsed} min`,
    notesStr ? `  Session:         ${fmt(data.amountCharged, data.currency)}` : "",
    notesStr ? `  Session notes:   ${notesStr}` : "",
    `  Amount charged:  ${amtStr}   (deducted from your pre-paid balance)`,
    `  Session ref:     ${data.sessionId}`,
    data.invoiceNumber ? `  Invoice ref:     ${data.invoiceNumber}` : "",
    ``,
    data.notesReady ? `Your session summary is ready. Only you and your companion can see it, in the app:` : "",
    data.notesReady ? sessionUrl : "",
    data.notesReady ? `` : "",
    `View your full session history at:`,
    historyUrl,
    ``,
    `To book another session: ${CONNECT_URL}`,
    footer(),
  ].filter((l) => l !== "").join("\n");

  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"/>
<style>
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#111827;background:#f9fafb;padding:24px;margin:0}
.card{background:#fff;border-radius:12px;max-width:560px;margin:auto;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.07)}
.hdr{background:linear-gradient(135deg,#4f46e5,#0ea5e9);padding:28px 36px;color:#fff}
.hdr-title{font-size:20px;font-weight:700}.hdr-sub{font-size:12px;opacity:.8;margin-top:4px}
.body{padding:32px 36px}
.row{display:flex;justify-content:space-between;font-size:14px;margin-bottom:10px}
.lbl{color:#6b7280}.val{font-weight:500}
.amt{background:#ecfdf5;border-radius:8px;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;margin-top:18px}
.amt-lbl{font-size:13px;color:#059669;font-weight:600}.amt-val{font-size:22px;font-weight:700;color:#065f46}
.cta{display:block;margin:24px auto 0;background:#4f46e5;color:#fff;text-decoration:none;border-radius:8px;padding:12px 24px;text-align:center;font-weight:600;font-size:14px;max-width:200px}
.ftr{background:#f9fafb;padding:16px 36px;font-size:11px;color:#9ca3af;text-align:center}
</style></head><body>
<div class="card">
  <div class="hdr"><div class="hdr-title">Session Statement</div><div class="hdr-sub">Imotara Connect</div></div>
  <div class="body">
    <p style="font-size:14px;color:#374151;margin-bottom:20px">Your session has completed. The following amount was deducted from your pre-paid balance.</p>
    <div class="row"><span class="lbl">Companion</span><span class="val">${htmlEscape(data.consultantName)}</span></div>
    <div class="row"><span class="lbl">Duration</span><span class="val">${data.minutesUsed} min</span></div>
    <div class="row"><span class="lbl">Session reference</span><span class="val" style="font-family:monospace;font-size:12px">${htmlEscape(data.sessionId)}</span></div>
    ${data.invoiceNumber ? `<div class="row"><span class="lbl">Invoice reference</span><span class="val">${htmlEscape(data.invoiceNumber)}</span></div>` : ""}
    ${notesStr ? `<div class="row"><span class="lbl">Session</span><span class="val">${fmt(data.amountCharged, data.currency)}</span></div><div class="row"><span class="lbl">Session notes</span><span class="val">${notesStr}</span></div>` : ""}
    <div class="amt"><span class="amt-lbl">Amount charged</span><span class="amt-val">${amtStr}</span></div>
    ${data.notesReady ? `<p style="font-size:14px;color:#374151;margin-top:20px">Your session summary is ready. Only you and your companion can see it, in the app.</p><a href="${sessionUrl}" class="cta">Open your summary</a>` : ""}
    <a href="${historyUrl}" class="cta">View Session History</a>
    <p style="text-align:center;margin-top:12px;font-size:12px;color:#6b7280">
      <a href="${CONNECT_URL}" style="color:#4f46e5;text-decoration:none">Book another session →</a>
    </p>
  </div>
  <div class="ftr">Questions? Contact us at ${SUPPORT}<br/>Imotara Connect · imotara.com</div>
</div>
</body></html>`;

  await send(data.userEmail, subject, text, html);
}

/**
 * Earnings statement to consultant when a session completes.
 * #261 (owner, 15 Dec 2026): EARNINGS ONLY — the platform fee is per companion
 * and never shown to them (no %, no fee amount, no total). The client's email
 * is not shown either (companion screens never show it).
 */
export async function sendConsultantEarningsEmail(data: {
  consultantEmail:  string;
  consultantName:   string;
  minutesUsed:      number;
  earnedAmount:     number;   // the companion's share (what is credited)
  platformFee?:     number;   // ⛔ not shown — kept so callers need not change
  totalCharged?:    number;   // ⛔ not shown
  currency:         string;
  sessionId:        string;
  userEmail?:       string;
  /** #282: a session summary is ready for the companion (in the app only). */
  notesReady?:      boolean;
}) {
  const earnedStr  = fmt(data.earnedAmount, data.currency);
  const sessionUrl = `${CONNECT_URL}/session/${encodeURIComponent(data.sessionId)}`;
  const subject    = `Earnings credited — ${earnedStr} from ${data.minutesUsed}-min session`;

  const text = [
    `Hi ${data.consultantName},`,
    ``,
    `A session has completed and your earnings have been credited to your Connect wallet.`,
    ``,
    `  Session duration:          ${data.minutesUsed} min`,
    `  Your earnings:             ${earnedStr}  ← credited to your wallet`,
    `  Session ref:               ${data.sessionId}`,
    ``,
    `Your updated earnings balance is available in your Connect dashboard:`,
    `${CONNECT_URL}?tab=earnings`,
    ``,
    data.notesReady ? `The session summary is ready in the app (only you and the person can see it):` : "",
    data.notesReady ? sessionUrl : "",
    data.notesReady ? `` : "",
    `Payouts are processed weekly. Questions? ${SUPPORT}`,
    footer(),
  ].filter((l) => l !== "").join("\n");

  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"/>
<style>
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#111827;background:#f9fafb;padding:24px;margin:0}
.card{background:#fff;border-radius:12px;max-width:580px;margin:auto;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.07)}
.hdr{background:linear-gradient(135deg,#059669,#0ea5e9);padding:28px 36px;color:#fff}
.hdr-title{font-size:20px;font-weight:700}.hdr-sub{font-size:12px;opacity:.8;margin-top:4px}
.body{padding:32px 36px}
.row{display:flex;justify-content:space-between;font-size:14px;margin-bottom:10px}
.lbl{color:#6b7280}.val{font-weight:500}
.split{background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:16px 18px;margin-top:16px}
.split-title{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#9ca3af;margin-bottom:12px}
.split-row{display:flex;justify-content:space-between;font-size:13px;margin-bottom:8px}
.split-row:last-child{margin-bottom:0}
.earn-row{display:flex;justify-content:space-between;font-size:13px;font-weight:700;color:#059669;margin-bottom:8px}
.amt{background:#ecfdf5;border-radius:8px;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;margin-top:18px}
.amt-lbl{font-size:13px;color:#059669;font-weight:600}.amt-val{font-size:22px;font-weight:700;color:#065f46}
.cta{display:block;margin:24px auto 0;background:#059669;color:#fff;text-decoration:none;border-radius:8px;padding:12px 24px;text-align:center;font-weight:600;font-size:14px;max-width:240px}
.ftr{background:#f9fafb;padding:16px 36px;font-size:11px;color:#9ca3af;text-align:center}
</style></head><body>
<div class="card">
  <div class="hdr"><div class="hdr-title">Earnings Credited</div><div class="hdr-sub">Imotara Connect · Session Statement</div></div>
  <div class="body">
    <div class="row"><span class="lbl">Session duration</span><span class="val">${data.minutesUsed} min</span></div>
    <div class="row"><span class="lbl">Session reference</span><span class="val" style="font-family:monospace;font-size:12px">${htmlEscape(data.sessionId)}</span></div>
    <div class="amt"><span class="amt-lbl">Credited to your wallet</span><span class="amt-val">${earnedStr}</span></div>
    <a href="${CONNECT_URL}?tab=earnings" class="cta">View Earnings Dashboard</a>
    ${data.notesReady ? `<p style="font-size:14px;color:#374151;margin-top:20px;text-align:center">The session summary is ready in the app. Only you and the person can see it.</p><a href="${sessionUrl}" class="cta">Open the summary</a>` : ""}
  </div>
  <div class="ftr">Payouts processed weekly · Questions? ${SUPPORT}<br/>Imotara Connect · imotara.com</div>
</div>
</body></html>`;

  await send(data.consultantEmail, subject, text, html);
}

/**
 * Internal platform revenue notification to Imotara after every session completion.
 * Recipient: CONNECT_PLATFORM_EMAIL env var (default: info@imotara.com).
 * Shows the full 3-way split so the team has a complete audit trail per session.
 */
export async function sendPlatformRevenueEmail(data: {
  sessionId:      string;
  userEmail:      string;
  consultantName: string;
  minutesUsed:    number;
  totalCharged:   number;   // what the user's balance was debited
  platformFee:    number;   // Imotara's share (companion's own fee + any translation)
  consultantEarned: number; // consultant's share
  currency:       string;
  invoiceNumber?: string;
  /** #282: session notes charge — all of it is platform revenue. Money only: notes text never goes in this mail. */
  notesCharge?:   number;
}) {
  const notesCharge = data.notesCharge && data.notesCharge > 0 ? data.notesCharge : 0;
  const notesStr   = notesCharge > 0 ? fmt(notesCharge, data.currency) : "";
  const totalStr   = fmt(data.totalCharged, data.currency);
  const feeStr     = fmt(data.platformFee, data.currency);
  const earnedStr  = fmt(data.consultantEarned, data.currency);
  // #261: the fee is per companion — show the real shares, never a fixed 20/80.
  const pct = (n: number) => data.totalCharged > 0 ? `${((n / data.totalCharged) * 100).toFixed(1)}%` : "—";
  const feePct     = pct(data.platformFee);
  const earnedPct  = pct(data.consultantEarned);
  const now        = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", hour12: false });
  const subject    = `[Connect Revenue] ${feeStr} platform fee — ${data.consultantName} · ${data.minutesUsed} min`;

  const text = [
    `Imotara Connect — Session Revenue Notification`,
    `══════════════════════════════════════════════`,
    ``,
    `A Connect session has completed.`,
    ``,
    `  Session ref:              ${data.sessionId}`,
    data.invoiceNumber ? `  Invoice:                  ${data.invoiceNumber}` : "",
    `  Completed at:             ${now} IST`,
    `  Duration:                 ${data.minutesUsed} min`,
    `  User:                     ${data.userEmail}`,
    `  Companion:                ${data.consultantName}`,
    ``,
    `Payment breakdown`,
    `─────────────────`,
    `  Total charged to user:    ${totalStr}  (100%)`,
    `  Imotara platform fee:     ${feeStr}  (${feePct}) ← your revenue (incl. any translation)`,
    `  Consultant credited:      ${earnedStr}  (${earnedPct}) ← their wallet`,
    notesStr ? `  Session notes (extra):    ${notesStr}  ← all platform (speech-to-text + summary, cost × 1.5)` : "",
    ``,
    `Verify in Supabase: connect_sessions where id = ${data.sessionId}`,
  ].filter((l) => l !== "").join("\n");

  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"/>
<style>
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#111827;background:#f9fafb;padding:24px;margin:0}
.card{background:#fff;border-radius:12px;max-width:600px;margin:auto;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.07)}
.hdr{background:linear-gradient(135deg,#1e1b4b,#312e81);padding:28px 36px;color:#fff}
.hdr-title{font-size:18px;font-weight:700}.hdr-sub{font-size:12px;opacity:.7;margin-top:4px}
.body{padding:32px 36px}
.row{display:flex;justify-content:space-between;font-size:14px;margin-bottom:10px}
.lbl{color:#6b7280}.val{font-weight:500}
.split{border:2px solid #e5e7eb;border-radius:10px;overflow:hidden;margin-top:20px}
.split-hdr{background:#f5f3ff;padding:10px 18px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#6d28d9}
.split-body{padding:16px 18px}
.srow{display:flex;justify-content:space-between;font-size:14px;padding:8px 0;border-bottom:1px solid #f3f4f6}
.srow:last-child{border-bottom:none}
.rev{font-weight:700;color:#4f46e5}
.dim{color:#9ca3af}
.badge{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600}
.badge-rev{background:#ede9fe;color:#4f46e5}
.ftr{background:#f9fafb;padding:16px 36px;font-size:11px;color:#9ca3af;text-align:center}
</style></head><body>
<div class="card">
  <div class="hdr">
    <div class="hdr-title">Connect Revenue Notification</div>
    <div class="hdr-sub">Imotara Internal · ${now} IST</div>
  </div>
  <div class="body">
    <div class="row"><span class="lbl">Session ref</span><span class="val" style="font-family:monospace;font-size:12px">${htmlEscape(data.sessionId)}</span></div>
    ${data.invoiceNumber ? `<div class="row"><span class="lbl">Invoice</span><span class="val">${htmlEscape(data.invoiceNumber)}</span></div>` : ""}
    <div class="row"><span class="lbl">Duration</span><span class="val">${data.minutesUsed} min</span></div>
    <div class="row"><span class="lbl">User</span><span class="val">${htmlEscape(data.userEmail)}</span></div>
    <div class="row"><span class="lbl">Companion</span><span class="val">${htmlEscape(data.consultantName)}</span></div>
    <div class="split">
      <div class="split-hdr">3-Way Payment Breakdown</div>
      <div class="split-body">
        <div class="srow">
          <span>Total charged to user</span>
          <span style="font-weight:600">${totalStr} <span style="color:#9ca3af;font-size:12px">(100%)</span></span>
        </div>
        <div class="srow">
          <span class="rev">Imotara platform fee <span class="badge badge-rev">YOUR REVENUE</span></span>
          <span class="rev">${feeStr} <span style="font-size:12px;font-weight:400">(${feePct})</span></span>
        </div>
        <div class="srow">
          <span class="dim">Consultant credited</span>
          <span class="dim">${earnedStr} <span style="font-size:12px">(${earnedPct})</span></span>
        </div>
        ${notesStr ? `<div class="srow"><span class="rev">Session notes (extra, all platform)</span><span class="rev">${notesStr}</span></div>` : ""}
      </div>
    </div>
  </div>
  <div class="ftr">Imotara Connect internal notification · Not for distribution</div>
</div>
</body></html>`;

  await send(PLATFORM_EMAIL, subject, text, html);
}

/**
 * Confirmation email to user when their session request has been submitted.
 */
export async function sendSessionRequestEmail(data: {
  userEmail:      string;
  userName?:      string | null;
  consultantName: string;
  sessionType:    "instant" | "scheduled";
  sessionId:      string;
}) {
  const greet   = data.userName ? `Hi ${data.userName},` : "Hi,";
  const typeStr = data.sessionType === "instant" ? "instant" : "scheduled";
  const subject = `Imotara Connect — Session request sent to ${data.consultantName}`;
  const text = [
    greet,
    ``,
    `Your ${typeStr} session request has been sent to ${data.consultantName}.`,
    ``,
    `What happens next?`,
    data.sessionType === "instant"
      ? `  Your companion has been notified and will accept or decline your request shortly.`
      : `  Your companion will review your request and accept or decline it soon.`,
    ``,
    `  Session ref: ${data.sessionId}`,
    ``,
    `Once accepted, head to Imotara Connect to start your session:`,
    `${CONNECT_URL}`,
    footer(),
  ].join("\n");

  await send(data.userEmail, subject, text);
}

/**
 * Notification email to user when a consultant accepts their session.
 */
export async function sendSessionAcceptedEmail(data: {
  userEmail:      string;
  userName?:      string | null;
  consultantName: string;
  sessionId:      string;
  /** #331: a booked session the companion just started at its time. */
  started?:       boolean;
}) {
  const greet   = data.userName ? `Hi ${data.userName},` : "Hi,";
  const subject = data.started
    ? `Imotara Connect — ${data.consultantName} has started your booked session`
    : `Imotara Connect — ${data.consultantName} accepted your session request`;
  const text = [
    greet,
    ``,
    data.started
      ? `${data.consultantName} has started your booked session.`
      : `Great news! ${data.consultantName} has accepted your session request.`,
    ``,
    `Your session is now active. Head to Imotara Connect to start chatting:`,
    `${CONNECT_URL}`,
    ``,
    `  Session ref: ${data.sessionId}`,
    footer(),
  ].join("\n");

  await send(data.userEmail, subject, text);
}

/** #331: the companion confirmed a booking. Nothing starts until its time. */
export async function sendSessionConfirmedEmail(data: {
  userEmail:      string;
  consultantName: string;
  sessionId:      string;
  when:           string;
}) {
  const subject = `Imotara Connect — ${data.consultantName} confirmed your session${data.when ? ` for ${data.when}` : ""}`;
  const text = [
    "Hi,",
    ``,
    `${data.consultantName} has confirmed your booked session${data.when ? ` for ${data.when}` : ""}.`,
    ``,
    `Nothing is charged until the session starts. At that time, open Imotara Connect —`,
    `your companion will start the session and you can join from Sessions:`,
    `${CONNECT_URL}`,
    ``,
    `If you can no longer make it, you can cancel the booking in Sessions.`,
    ``,
    `  Session ref: ${data.sessionId}`,
    footer(),
  ].join("\n");

  await send(data.userEmail, subject, text);
}

/**
 * Bug #34 fix: Welcome email sent to org owner when admin creates a new organization.
 */
export async function sendOrgWelcomeEmail(data: {
  ownerEmail: string;
  ownerName?: string | null;
  orgName:    string;
  orgSlug:    string;
}) {
  const APP_URL = "https://imotara.com";
  const ORG_URL = `${APP_URL}/org`;
  const greet     = data.ownerName ? `Hi ${data.ownerName},` : "Hi,";
  const htmlGreet = data.ownerName ? `Hi ${htmlEscape(data.ownerName)},` : "Hi,";
  const subject   = `Welcome to Imotara — Your organization "${data.orgName}" is ready`;

  const text = [
    greet,
    ``,
    `Your Imotara organization has been set up by the Imotara team.`,
    ``,
    `  Organization: ${data.orgName}`,
    `  Slug:         ${data.orgSlug}`,
    ``,
    `To access your organization dashboard, sign in to Imotara and visit:`,
    `${ORG_URL}`,
    ``,
    `You can manage members, invite your team, and view usage from the organization panel.`,
    ``,
    `If you have any questions, reach us at ${SUPPORT}.`,
    ``,
    `Welcome aboard,`,
    `The Imotara Team`,
    footer(),
  ].join("\n");

  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"/>
<style>
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#111827;background:#f9fafb;padding:24px;margin:0}
.card{background:#fff;border-radius:12px;max-width:560px;margin:auto;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,.07)}
.hdr{background:linear-gradient(135deg,#7c3aed,#4f46e5);padding:28px 36px;color:#fff}
.hdr-title{font-size:20px;font-weight:700}.hdr-sub{font-size:13px;opacity:.8;margin-top:4px}
.body{padding:32px 36px}.detail{background:#f5f3ff;border-radius:10px;padding:16px 20px;margin:20px 0}
.detail p{margin:4px 0;font-size:14px;color:#374151}.detail strong{color:#7c3aed}
.cta{display:inline-block;margin-top:20px;background:#7c3aed;color:#fff;padding:12px 28px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px}
.footer{font-size:11px;color:#9ca3af;padding:16px 36px;border-top:1px solid #f3f4f6}
</style></head><body>
<div class="card">
  <div class="hdr"><div class="hdr-title">Welcome to Imotara</div><div class="hdr-sub">Your organization is ready</div></div>
  <div class="body">
    <p>${htmlGreet}</p>
    <p>Your Imotara organization has been set up. You can now invite your team and manage everything from the organization dashboard.</p>
    <div class="detail">
      <p><strong>Organization:</strong> ${htmlEscape(data.orgName)}</p>
      <p><strong>Slug:</strong> ${htmlEscape(data.orgSlug)}</p>
    </div>
    <p>Sign in to Imotara with your Google or Apple account to access your dashboard:</p>
    <a href="${ORG_URL}" class="cta">Open Organization Dashboard →</a>
    <p style="margin-top:24px;font-size:13px;color:#6b7280">Questions? Contact us at <a href="mailto:${SUPPORT}">${SUPPORT}</a></p>
  </div>
  <div class="footer">Imotara · <a href="${APP_URL}">${APP_URL}</a></div>
</div></body></html>`;

  await send(data.ownerEmail, subject, text, html);
}

// Admin-provisioned org-admin/member — sends an invite link only, never a
// plaintext password (Option A: recipient sets their own password by
// clicking through). Works both for brand-new accounts (Supabase "invite"
// link type) and existing accounts that just need a password set for the
// first time ("recovery" link type) — the caller picks which, the email
// copy is the same either way since the recipient experience is identical.
//
// Styling note: every element below carries its critical styles INLINE, not
// just via the <style> block — Gmail and several other clients strip <style>
// tags unreliably, which is exactly what made the CTA button's white text
// disappear against its purple background in testing. The <style> block is
// kept only for clients that do honor it; nothing depends on it working.
export async function sendOrgInviteEmail(data: {
  to:        string;
  orgName:   string;
  role:      string;
  acceptUrl: string;
}) {
  const APP_URL      = "https://imotara.com";
  const LOGO_URL     = `${APP_URL}/android-chrome-192.png`;
  const PLAY_URL     = "https://play.google.com/store/apps/details?id=com.imotara.imotara";
  const APPSTORE_URL = "https://apps.apple.com/in/app/imotara/id6756697569";
  const roleLabel    = data.role.charAt(0).toUpperCase() + data.role.slice(1);
  const subject      = `You've been invited to join "${data.orgName}" on Imotara`;

  // Static, pre-generated PNGs hosted at these fixed paths (see
  // scripts/generate-qr-codes.js) — NOT data: URIs. Gmail and several other
  // clients silently strip inline base64 images for security reasons, which
  // is exactly what made the QR codes render as broken images in testing.
  const qrWeb      = `${APP_URL}/qr-website.png`;
  const qrPlay     = `${APP_URL}/qr-android.png`;
  const qrAppStore = `${APP_URL}/qr-ios.png`;

  const text = [
    `Hi,`,
    ``,
    `You've been invited to join "${data.orgName}" on Imotara as ${roleLabel === "Admin" ? "an" : "a"} ${roleLabel}.`,
    ``,
    `Accept the invite and set your password here:`,
    `${data.acceptUrl}`,
    ``,
    `This link expires in 24 hours. If you weren't expecting this invite, you can safely ignore this email — no account access is granted until the link above is used.`,
    ``,
    `Get Imotara: ${APP_URL} · Android: ${PLAY_URL} · iOS: ${APPSTORE_URL}`,
    footer(),
  ].join("\n");

  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"/>
<style>
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#111827;background:#f9fafb;padding:24px;margin:0}
.card{background:#fff;border-radius:12px;max-width:560px;margin:auto;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,.07)}
.hdr{background:linear-gradient(135deg,#7c3aed,#4f46e5);padding:28px 36px;color:#fff;text-align:center}
.hdr-title{font-size:20px;font-weight:700}.hdr-sub{font-size:13px;opacity:.8;margin-top:4px}
.body{padding:32px 36px}.detail{background:#f5f3ff;border-radius:10px;padding:16px 20px;margin:20px 0}
.detail p{margin:4px 0;font-size:14px;color:#374151}.detail strong{color:#7c3aed}
.note{margin-top:20px;font-size:12px;color:#9ca3af}
.footer{font-size:11px;color:#9ca3af;padding:16px 36px;border-top:1px solid #f3f4f6}
.qr-col{text-align:center;font-size:11px;color:#6b7280;padding:0 10px}
</style></head><body>
<div class="card">
  <div class="hdr" style="background:linear-gradient(135deg,#7c3aed,#4f46e5);padding:28px 36px;color:#ffffff;text-align:center">
    <img src="${LOGO_URL}" width="48" height="48" alt="Imotara" style="border-radius:12px;display:block;margin:0 auto 12px" />
    <div class="hdr-title" style="font-size:20px;font-weight:700;color:#ffffff">You've been invited</div>
    <div class="hdr-sub" style="font-size:13px;opacity:.85;margin-top:4px;color:#ffffff">Join ${htmlEscape(data.orgName)} on Imotara</div>
  </div>
  <div class="body">
    <p>Hi,</p>
    <p>You've been invited to join <strong>${htmlEscape(data.orgName)}</strong> on Imotara as ${roleLabel === "Admin" ? "an" : "a"} <strong>${htmlEscape(roleLabel)}</strong>.</p>
    <div class="detail">
      <p><strong>Organization:</strong> ${htmlEscape(data.orgName)}</p>
      <p><strong>Role:</strong> ${htmlEscape(roleLabel)}</p>
    </div>
    <a href="${data.acceptUrl}" style="display:inline-block;margin-top:20px;background-color:#7c3aed;color:#ffffff !important;padding:12px 28px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px;-webkit-text-fill-color:#ffffff">Accept invite &amp; set your password →</a>
    <p class="note">This link expires in 24 hours. If you weren't expecting this invite, you can safely ignore this email — no account access is granted until the link above is used.</p>

    <table role="presentation" width="100%" style="margin-top:28px;border-top:1px solid #f3f4f6;padding-top:20px" cellpadding="0" cellspacing="0">
      <tr>
        <td class="qr-col" style="text-align:center;font-size:11px;color:#6b7280;padding:0 10px">
          <a href="${APP_URL}" style="text-decoration:none;color:#6b7280">
            <img src="${qrWeb}" width="80" height="80" alt="imotara.com QR code" style="display:block;margin:0 auto 6px;border-radius:6px" /><br/>imotara.com
          </a>
        </td>
        <td class="qr-col" style="text-align:center;font-size:11px;color:#6b7280;padding:0 10px">
          <a href="${PLAY_URL}" style="text-decoration:none;color:#6b7280">
            <img src="${qrPlay}" width="80" height="80" alt="Get it on Google Play QR code" style="display:block;margin:0 auto 6px;border-radius:6px" /><br/>Android
          </a>
        </td>
        <td class="qr-col" style="text-align:center;font-size:11px;color:#6b7280;padding:0 10px">
          <a href="${APPSTORE_URL}" style="text-decoration:none;color:#6b7280">
            <img src="${qrAppStore}" width="80" height="80" alt="Download on the App Store QR code" style="display:block;margin:0 auto 6px;border-radius:6px" /><br/>iOS
          </a>
        </td>
      </tr>
    </table>
  </div>
  <div class="footer">Imotara · <a href="${APP_URL}">${APP_URL}</a></div>
</div></body></html>`;

  await send(data.to, subject, text, html);
}

export async function sendOrgVerificationDecisionEmail(data: {
  ownerEmail: string;
  ownerName?: string | null;
  orgName:    string;
  approved:   boolean;
  reviewNote?: string | null;
}) {
  const APP_URL = "https://imotara.com";
  const ORG_URL = `${APP_URL}/org/dashboard/settings`;
  const greet     = data.ownerName ? `Hi ${data.ownerName},` : "Hi,";
  const htmlGreet = data.ownerName ? `Hi ${htmlEscape(data.ownerName)},` : "Hi,";
  const subject   = data.approved
    ? `Your organization "${data.orgName}" is verified`
    : `Update on your "${data.orgName}" verification request`;

  const text = [
    greet,
    ``,
    data.approved
      ? `Good news — we've reviewed and approved your organization's verification documents.`
      : `We've reviewed your organization's verification documents and are unable to approve them as submitted.`,
    ``,
    `  Organization: ${data.orgName}`,
    `  Status:       ${data.approved ? "Verified" : "Not verified"}`,
    data.reviewNote ? `  Note:         ${data.reviewNote}` : ``,
    ``,
    data.approved
      ? `No further action is needed.`
      : `You can resubmit updated documentation any time from your organization dashboard.`,
    ``,
    `${ORG_URL}`,
    ``,
    `If you have any questions, reach us at ${SUPPORT}.`,
    ``,
    `The Imotara Team`,
    footer(),
  ].filter((l) => l !== ``).join("\n");

  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"/>
<style>
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#111827;background:#f9fafb;padding:24px;margin:0}
.card{background:#fff;border-radius:12px;max-width:560px;margin:auto;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,.07)}
.hdr{background:linear-gradient(135deg,${data.approved ? "#16a34a,#15803d" : "#7c3aed,#4f46e5"});padding:28px 36px;color:#fff}
.hdr-title{font-size:20px;font-weight:700}.hdr-sub{font-size:13px;opacity:.8;margin-top:4px}
.body{padding:32px 36px}.detail{background:${data.approved ? "#f0fdf4" : "#f5f3ff"};border-radius:10px;padding:16px 20px;margin:20px 0}
.detail p{margin:4px 0;font-size:14px;color:#374151}.detail strong{color:${data.approved ? "#16a34a" : "#7c3aed"}}
.cta{display:inline-block;margin-top:20px;background:#7c3aed;color:#fff;padding:12px 28px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px}
.footer{font-size:11px;color:#9ca3af;padding:16px 36px;border-top:1px solid #f3f4f6}
</style></head><body>
<div class="card">
  <div class="hdr"><div class="hdr-title">${data.approved ? "Organization verified" : "Verification update"}</div><div class="hdr-sub">${htmlEscape(data.orgName)}</div></div>
  <div class="body">
    <p>${htmlGreet}</p>
    <p>${data.approved
      ? "Good news — we've reviewed and approved your organization's verification documents."
      : "We've reviewed your organization's verification documents and are unable to approve them as submitted."}</p>
    <div class="detail">
      <p><strong>Status:</strong> ${data.approved ? "Verified" : "Not verified"}</p>
      ${data.reviewNote ? `<p><strong>Note:</strong> ${htmlEscape(data.reviewNote)}</p>` : ""}
    </div>
    <p>${data.approved ? "No further action is needed." : "You can resubmit updated documentation any time from your organization dashboard."}</p>
    <a href="${ORG_URL}" class="cta">Open Organization Dashboard →</a>
    <p style="margin-top:24px;font-size:13px;color:#6b7280">Questions? Contact us at <a href="mailto:${SUPPORT}">${SUPPORT}</a></p>
  </div>
  <div class="footer">Imotara · <a href="${APP_URL}">${APP_URL}</a></div>
</div></body></html>`;

  await send(data.ownerEmail, subject, text, html);
}
