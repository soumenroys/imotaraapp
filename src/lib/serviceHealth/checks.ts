// src/lib/serviceHealth/checks.ts
// #359 — one FREE question per outside service: "do you still answer us?"
//
// ⛔ NOTHING HERE MAY COST MONEY OR TOUCH A USER. Every check is a list / login /
// metadata call that the vendor does not bill (voices list, models list, SMTP
// login without sending, payments list, domain lookup). No reply is generated,
// no speech is synthesised, no mail is sent, no user row is read.
//
// ⚠️ A CHECK NEVER THROWS. A crash in one check must not hide the others;
// every failure becomes a "down" result with the reason in words.
//
// ⛔ No secret ever reaches `detail` — it is shown on the admin page and mailed.

import "server-only";
import tls from "node:tls";
import type { CheckResult } from "./decide";
import { azureBillingVerdict, type AzureInvoice } from "./azureBilling";

export type ServiceCheck = {
  id: string;
  label: string;
  icon: string;
  /** Which vendor / what exactly is asked, shown under the label. */
  what: string;
  /** What a user notices when this is down — goes into the alert mail. */
  userImpact: string;
  run: () => Promise<CheckResult>;
};

const TIMEOUT_MS = 8000;

async function timed(url: string, init: RequestInit = {}): Promise<{ status: number; ms: number; body: string }> {
  const t0 = Date.now();
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  const body = await res.text().catch(() => "");
  return { status: res.status, ms: Date.now() - t0, body };
}

function why(err: unknown): string {
  const e = err as { name?: string; message?: string };
  if (e?.name === "TimeoutError" || e?.name === "AbortError") return `no answer within ${TIMEOUT_MS / 1000} s`;
  return (e?.message ?? String(err)).slice(0, 160);
}

/** A 401/403 from a paid vendor almost always means billing, not a bug. */
function refusedHint(vendor: string): string {
  return `${vendor} refuses our key — usually a billing / payment block or an expired key. Check ${vendor} billing first.`;
}

async function safe(fn: () => Promise<CheckResult>): Promise<CheckResult> {
  try { return await fn(); } catch (err) { return { state: "down", detail: `Check failed: ${why(err)}` }; }
}

const env = (k: string) => process.env[k]?.trim() || "";

// ── Voice — Azure Speech, all four regions ────────────────────────────────────
async function checkVoice(): Promise<CheckResult> {
  const regions = ["IN", "US", "EU", "AP"]
    .map((s) => ({ s, key: env(`AZURE_SPEECH_KEY_${s}`), region: env(`AZURE_SPEECH_REGION_${s}`) }))
    .filter((r) => r.key && r.region);
  if (regions.length === 0) return { state: "not_set", detail: "No Azure Speech key configured." };

  const results = await Promise.all(regions.map(async (r) => {
    try {
      const res = await timed(`https://${r.region}.tts.speech.microsoft.com/cognitiveservices/voices/list`, {
        headers: { "Ocp-Apim-Subscription-Key": r.key },
      });
      return { s: r.s, region: r.region, status: res.status, ms: res.ms };
    } catch (err) {
      return { s: r.s, region: r.region, status: 0, ms: null as number | null, err: why(err) };
    }
  }));
  const bad = results.filter((r) => r.status !== 200);
  const ms = Math.max(...results.map((r) => r.ms ?? 0));
  if (bad.length === 0) return { state: "ok", detail: `All ${results.length} regions answer.`, latencyMs: ms };
  const list = bad.map((b) => `${b.region} ${b.status || "no answer"}`).join(", ");
  const refused = bad.some((b) => b.status === 401 || b.status === 403);
  if (bad.length === results.length) {
    return { state: "down", detail: `All regions fail (${list}). ${refused ? refusedHint("Azure") : ""}`.trim() };
  }
  return { state: "warn", detail: `Some regions fail (${list}); the others still read replies aloud.` };
}

// ── Replies — main reply service (OpenAI-compatible) ─────────────────────────
async function checkReplies(): Promise<CheckResult> {
  const key = env("OPENAI_API_KEY");
  if (!key) return { state: "not_set", detail: "No reply-service key configured." };
  const base = (env("IMOTARA_OPENAI_BASE_URL") || env("OPENAI_BASE_URL") || "https://api.openai.com/v1").replace(/\/$/, "");
  const r = await timed(`${base}/models`, { headers: { Authorization: `Bearer ${key}` } });
  if (r.status === 200) {
    return { state: "ok", detail: "Key accepted. (A used-up prepaid balance is caught by the reply-outage alert, not by this free check.)", latencyMs: r.ms };
  }
  if (r.status === 401 || r.status === 403) return { state: "down", detail: refusedHint("The reply service") };
  if (r.status === 429) return { state: "down", detail: "Reply service says quota/balance exhausted (429) — recharge the prepaid balance." };
  return { state: "down", detail: `Reply service answered ${r.status}.` };
}

// ── Backup replies — Gemini ──────────────────────────────────────────────────
async function checkGemini(): Promise<CheckResult> {
  const key = env("GEMINI_API_KEY");
  if (!key) return { state: "not_set", detail: "No Gemini key configured." };
  const r = await timed("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", {
    headers: { "x-goog-api-key": key },
  });
  if (r.status === 200) return { state: "ok", detail: "Key accepted.", latencyMs: r.ms };
  if (r.status === 400 || r.status === 401 || r.status === 403) return { state: "down", detail: refusedHint("Google (Gemini)") };
  return { state: "down", detail: `Gemini answered ${r.status}.` };
}

// ── Family calls — Azure Communication Services ──────────────────────────────
async function checkCalls(): Promise<CheckResult> {
  const conn = env("ACS_CONNECTION_STRING");
  if (!conn) return { state: "not_set", detail: "No calls connection configured." };
  const t0 = Date.now();
  // ⚠️ Creating and deleting an empty identity is free and touches no user.
  const { CommunicationIdentityClient } = await import("@azure/communication-identity");
  const client = new CommunicationIdentityClient(conn);
  try {
    const user = await client.createUser();
    await client.deleteUser(user).catch(() => {});
    return { state: "ok", detail: "Calls service accepts our key.", latencyMs: Date.now() - t0 };
  } catch (err) {
    const status = (err as { statusCode?: number }).statusCode;
    if (status === 401 || status === 403) return { state: "down", detail: refusedHint("Azure (calls)") };
    return { state: "down", detail: `Calls service failed: ${why(err)}` };
  }
}

// ── Database — Supabase ──────────────────────────────────────────────────────
async function checkDatabase(): Promise<CheckResult> {
  const { getSupabaseAdmin } = await import("@/lib/supabaseServer");
  const t0 = Date.now();
  // ⚠️ cron_heartbeats: our own bookkeeping table, no user data.
  const { error } = await getSupabaseAdmin().from("cron_heartbeats").select("job").limit(1);
  if (error) return { state: "down", detail: `Database query failed: ${error.message.slice(0, 120)}` };
  return { state: "ok", detail: "Database answers.", latencyMs: Date.now() - t0 };
}

// ── Mail — Hostinger SMTP login (no mail is sent) ────────────────────────────
async function checkSmtp(): Promise<CheckResult> {
  const user = env("ALERT_GMAIL_USER");
  const pass = env("ALERT_GMAIL_APP_PASSWORD");
  if (!user || !pass) return { state: "not_set", detail: "No SMTP login configured." };
  const nodemailer = (await import("nodemailer")).default;
  const t0 = Date.now();
  const t = nodemailer.createTransport({
    host: env("SMTP_HOST") || "smtp.hostinger.com", port: 465, secure: true,
    auth: { user, pass }, connectionTimeout: TIMEOUT_MS, greetingTimeout: TIMEOUT_MS,
  });
  try {
    await t.verify();
    return { state: "ok", detail: "Mail server accepts our login.", latencyMs: Date.now() - t0 };
  } catch (err) {
    return { state: "down", detail: `Mail server login failed: ${why(err)} — sign-in codes, invites and receipts may not be sent. Check the Hostinger mail plan.` };
  } finally {
    t.close();
  }
}

// ── Bulk mail — Resend ───────────────────────────────────────────────────────
async function checkResend(): Promise<CheckResult> {
  const key = env("RESEND_API_KEY");
  if (!key) return { state: "not_set", detail: "No bulk-mail key configured." };
  const r = await timed("https://api.resend.com/domains", { headers: { Authorization: `Bearer ${key}` } });
  if (r.status === 200) return { state: "ok", detail: "Key accepted.", latencyMs: r.ms };
  if (r.status === 401 || r.status === 403) return { state: "down", detail: refusedHint("Resend") };
  return { state: "down", detail: `Resend answered ${r.status}.` };
}

// ── Payments — Razorpay ──────────────────────────────────────────────────────
async function checkRazorpay(): Promise<CheckResult> {
  const id = env("RAZORPAY_KEY_ID"), secret = env("RAZORPAY_KEY_SECRET");
  if (!id || !secret) return { state: "not_set", detail: "No Razorpay key configured." };
  const r = await timed("https://api.razorpay.com/v1/payments?count=1", {
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}` },
  });
  if (r.status === 200) return { state: "ok", detail: "Key accepted.", latencyMs: r.ms };
  if (r.status === 401 || r.status === 403) return { state: "down", detail: "Razorpay refuses our key — people cannot pay. Check the Razorpay account (info@imotara.com)." };
  return { state: "down", detail: `Razorpay answered ${r.status}.` };
}

// ── Payments — Stripe ────────────────────────────────────────────────────────
async function checkStripe(): Promise<CheckResult> {
  const key = env("STRIPE_SECRET_KEY");
  if (!key) return { state: "not_set", detail: "No Stripe key configured." };
  const r = await timed("https://api.stripe.com/v1/balance", { headers: { Authorization: `Bearer ${key}` } });
  if (r.status === 200) return { state: "ok", detail: "Key accepted.", latencyMs: r.ms };
  if (r.status === 401 || r.status === 403) return { state: "down", detail: refusedHint("Stripe") };
  return { state: "down", detail: `Stripe answered ${r.status}.` };
}

// ── Translate — Google ───────────────────────────────────────────────────────
async function checkTranslate(): Promise<CheckResult> {
  const key = env("GOOGLE_TRANSLATE_API_KEY");
  if (!key) return { state: "not_set", detail: "No Translate key configured." };
  const r = await timed(`https://translation.googleapis.com/language/translate/v2/languages?target=en&key=${encodeURIComponent(key)}`);
  if (r.status === 200) return { state: "ok", detail: "Key accepted.", latencyMs: r.ms };
  if (r.status === 400 || r.status === 403) return { state: "down", detail: refusedHint("Google Cloud (Translate)") };
  return { state: "down", detail: `Translate answered ${r.status}.` };
}

// ── Website ──────────────────────────────────────────────────────────────────
async function checkWebsite(): Promise<CheckResult> {
  const r = await timed("https://www.imotara.com/", { headers: { "User-Agent": "imotara-service-health" } });
  if (r.status >= 200 && r.status < 400) return { state: "ok", detail: `Home page answers ${r.status}.`, latencyMs: r.ms };
  return { state: "down", detail: `Home page answered ${r.status}.` };
}

// ── Domain + SSL certificate ─────────────────────────────────────────────────
function certDaysLeft(host: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const sock = tls.connect({ host, port: 443, servername: host, timeout: TIMEOUT_MS }, () => {
      const cert = sock.getPeerCertificate();
      sock.end();
      if (!cert?.valid_to) return reject(new Error("no certificate"));
      resolve(Math.floor((Date.parse(cert.valid_to) - Date.now()) / 86400000));
    });
    sock.on("error", reject);
    sock.on("timeout", () => { sock.destroy(); reject(new Error("timeout")); });
  });
}

async function domainDaysLeft(domain: string): Promise<number | null> {
  try {
    const r = await timed(`https://rdap.verisign.com/com/v1/domain/${domain}`);
    if (r.status !== 200) return null;
    const ev = (JSON.parse(r.body).events ?? []) as { eventAction: string; eventDate: string }[];
    const exp = ev.find((e) => e.eventAction === "expiration")?.eventDate;
    return exp ? Math.floor((Date.parse(exp) - Date.now()) / 86400000) : null;
  } catch { return null; }
}

/** Days before expiry that turn the tile amber (and mail once a day). */
export const EXPIRY_WARN_DAYS = 21;

async function checkDomain(): Promise<CheckResult> {
  const [ssl, dom] = await Promise.all([certDaysLeft("www.imotara.com").catch(() => null), domainDaysLeft("imotara.com")]);
  const parts = [
    ssl === null ? "SSL: could not read" : `SSL ${ssl} days left`,
    dom === null ? "domain: could not read" : `domain ${dom} days left`,
  ];
  if ((ssl !== null && ssl < 0) || (dom !== null && dom < 0)) {
    return { state: "down", detail: `${parts.join(" · ")} — EXPIRED. Renew now.` };
  }
  if ((ssl !== null && ssl <= EXPIRY_WARN_DAYS) || (dom !== null && dom <= EXPIRY_WARN_DAYS)) {
    return { state: "warn", detail: `${parts.join(" · ")} — renew soon.` };
  }
  return { state: "ok", detail: parts.join(" · ") };
}

// ── Azure billing — subscription state + unpaid invoices ─────────────────────
// 🔴 29 Dec 2026: an unpaid invoice (card declined) made Azure DISABLE the
// subscription 18 days after the due date; voice and calls went down. This
// reads the bill so a late invoice is mailed long before that.
//
// Read-only access through a dedicated Azure app (service principal) that has
// ONLY 'Reader' on the subscription and 'Billing profile reader' on the
// billing profile — it cannot change or pay anything. ARM reads are free.
async function azureToken(): Promise<{ token: string } | { error: string }> {
  const res = await timed(`https://login.microsoftonline.com/${encodeURIComponent(env("AZURE_MONITOR_TENANT_ID"))}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: env("AZURE_MONITOR_CLIENT_ID"),
      client_secret: env("AZURE_MONITOR_CLIENT_SECRET"),
      scope: "https://management.azure.com/.default",
    }).toString(),
  });
  if (res.status !== 200) {
    // Azure's error codes (e.g. AADSTS7000222 = secret expired) — never the secret.
    const code = res.body.match(/AADSTS\d+/)?.[0] ?? `HTTP ${res.status}`;
    return { error: `The monitor could not sign in to Azure (${code}) — its app secret may have expired. Make a new one in Microsoft Entra → App registrations → Imotara monitor.` };
  }
  const token = (JSON.parse(res.body) as { access_token?: string }).access_token;
  return token ? { token } : { error: "The monitor's Azure sign-in returned no token." };
}

async function checkAzureBilling(): Promise<CheckResult> {
  const sub = env("AZURE_SUBSCRIPTION_ID");
  if (!env("AZURE_MONITOR_TENANT_ID") || !env("AZURE_MONITOR_CLIENT_ID") || !env("AZURE_MONITOR_CLIENT_SECRET") || !sub) {
    return { state: "not_set", detail: "No read-only Azure login for the monitor yet (AZURE_MONITOR_* + AZURE_SUBSCRIPTION_ID)." };
  }
  const t0 = Date.now();
  const auth = await azureToken();
  if ("error" in auth) return { state: "warn", detail: auth.error };
  const headers = { Authorization: `Bearer ${auth.token}` };

  const subRes = await timed(`https://management.azure.com/subscriptions/${encodeURIComponent(sub)}?api-version=2022-12-01`, { headers }).catch(() => null);
  const subState = subRes?.status === 200 ? ((JSON.parse(subRes.body) as { state?: string }).state ?? null) : null;

  let invoices: AzureInvoice[] | null = null;
  const acct = env("AZURE_BILLING_ACCOUNT_ID"), prof = env("AZURE_BILLING_PROFILE_ID");
  if (acct && prof) {
    const to = new Date(), from = new Date(to.getTime() - 120 * 24 * 60 * 60 * 1000);
    const ymd = (d: Date) => d.toISOString().slice(0, 10);
    const url = `https://management.azure.com/providers/Microsoft.Billing/billingAccounts/${encodeURIComponent(acct)}` +
      `/billingProfiles/${encodeURIComponent(prof)}/invoices?api-version=2020-05-01&periodStartDate=${ymd(from)}&periodEndDate=${ymd(to)}`;
    const invRes = await timed(url, { headers }).catch(() => null);
    if (invRes?.status === 200) {
      type Raw = { name: string; properties?: { status?: string; dueDate?: string; amountDue?: { currency?: string; value?: number } } };
      invoices = ((JSON.parse(invRes.body) as { value?: Raw[] }).value ?? []).map((r) => ({
        name: r.name,
        status: r.properties?.status ?? "",
        dueDate: r.properties?.dueDate ?? null,
        amountDue: r.properties?.amountDue?.value !== undefined
          ? { currency: r.properties.amountDue.currency ?? "", value: Number(r.properties.amountDue.value) }
          : null,
      }));
    }
  }
  const result = azureBillingVerdict(subState, invoices, new Date().toISOString());
  return { ...result, latencyMs: Date.now() - t0 };
}

export const SERVICE_CHECKS: ServiceCheck[] = [
  { id: "voice",     icon: "🎙️", label: "Voice",          what: "Azure Speech · 4 regions",        userImpact: "Replies are read in the phone's or browser's own robotic voice instead of the chosen voices.", run: checkVoice },
  { id: "replies",   icon: "💬", label: "Replies",        what: "Main reply service",              userImpact: "Replies come from the backup engine, or from fixed template lines if the backup also fails.", run: checkReplies },
  { id: "gemini",    icon: "✨", label: "Backup replies", what: "Google Gemini",                   userImpact: "No backup if the main reply service fails.", run: checkGemini },
  { id: "azure_billing", icon: "🧾", label: "Azure billing", what: "Subscription state · unpaid invoices", userImpact: "Nothing yet — but if the Azure bill stays unpaid, Azure switches voice and family calls off (it did on 29 Dec 2026).", run: checkAzureBilling },
  { id: "calls",     icon: "📹", label: "Family calls",   what: "Azure Communication Services",    userImpact: "Family audio/video calls cannot connect.", run: checkCalls },
  { id: "database",  icon: "🗄️", label: "Database",       what: "Supabase",                        userImpact: "Sign-in, history and almost everything else fails.", run: checkDatabase },
  { id: "smtp",      icon: "✉️", label: "Mail (SMTP)",    what: "Hostinger mail login",            userImpact: "Sign-in codes, invites, receipts and alerts may not be sent.", run: checkSmtp },
  { id: "resend",    icon: "📣", label: "Bulk mail",      what: "Resend",                          userImpact: "Broadcast and check-in mails are not sent.", run: checkResend },
  { id: "razorpay",  icon: "💳", label: "Razorpay",       what: "Payments (India)",                userImpact: "People cannot pay or top up.", run: checkRazorpay },
  { id: "stripe",    icon: "💳", label: "Stripe",         what: "Payments (abroad)",               userImpact: "People abroad cannot pay.", run: checkStripe },
  { id: "translate", icon: "🌍", label: "Translate",      what: "Google Cloud Translate",          userImpact: "Translated text falls back to English.", run: checkTranslate },
  { id: "website",   icon: "🌐", label: "Website",        what: "www.imotara.com",                 userImpact: "The website and app back-end may be unreachable.", run: checkWebsite },
  { id: "domain",    icon: "🔒", label: "Domain + SSL",   what: "imotara.com registration · certificate", userImpact: "If either expires, the website and apps stop working.", run: checkDomain },
];

export async function runAllChecks(): Promise<{ check: ServiceCheck; result: CheckResult }[]> {
  return Promise.all(SERVICE_CHECKS.map(async (check) => ({ check, result: await safe(check.run) })));
}
