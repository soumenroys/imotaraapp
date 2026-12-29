// src/lib/serviceHealth/azureBilling.ts
// #359 — is Azure about to switch us off for money?
//
// 🔴 29 Dec 2026: the 5 Dec Azure invoice (due 11 Dec) was never paid because
// the card was declined. Azure said nothing that reached us, and 18 days later
// it DISABLED the subscription: voice and family calls went down until the
// owner paid. The voice check only notices AFTER the switch-off. This one looks
// at the bill itself, so an unpaid invoice mails the owner the day it is late.
//
// ⚠️ PURE — the route fetches, this decides, so every rule has a test.

import type { CheckResult } from "./decide";

/** Azure subscription states (ARM `state`). */
export type SubscriptionState = "Enabled" | "Warned" | "PastDue" | "Disabled" | "Deleted" | string;

export type AzureInvoice = {
  name: string;
  /** Due · OverDue · Paid · Void · Locked … (Azure's words) */
  status: string;
  dueDate: string | null;
  amountDue: { currency: string; value: number } | null;
};

/** Upcoming invoices this close to their due date are mentioned on the tile. */
export const INVOICE_SOON_DAYS = 7;

const DAY = 24 * 60 * 60 * 1000;

function money(a: AzureInvoice["amountDue"]): string {
  if (!a) return "amount not shown";
  const sym = a.currency === "INR" ? "₹" : a.currency === "USD" ? "$" : `${a.currency} `;
  return `${sym}${a.value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function day(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

const PAY_HINT = "Pay it in the Azure portal (Cost Management + Billing → Invoices) and check the card on file.";

/**
 * @param subState  the subscription's state, or null if it could not be read
 * @param invoices  recent invoices, or null if they could not be read
 */
export function azureBillingVerdict(subState: SubscriptionState | null, invoices: AzureInvoice[] | null, nowIso: string): CheckResult {
  const now = Date.parse(nowIso);

  if (subState === "Disabled" || subState === "Deleted") {
    return {
      state: "down",
      detail: `Azure has ${subState.toUpperCase()} the subscription — voice and family calls are off until the bill is paid. ${PAY_HINT}`,
    };
  }

  const unpaid = (invoices ?? []).filter((i) => (i.amountDue?.value ?? 0) > 0 && !/^(paid|void)$/i.test(i.status));
  const overdue = unpaid.filter((i) => /overdue|pastdue/i.test(i.status) || (i.dueDate !== null && Date.parse(i.dueDate) < now - DAY / 2));

  const problems: string[] = [];
  if (subState === "Warned" || subState === "PastDue") {
    problems.push(`Azure has put the subscription in '${subState}' state — it switches voice and family calls off if the bill stays unpaid.`);
  }
  for (const i of overdue) {
    const late = i.dueDate ? Math.max(0, Math.floor((now - Date.parse(i.dueDate)) / DAY)) : null;
    problems.push(`Invoice ${i.name} for ${money(i.amountDue)} was due ${i.dueDate ? day(i.dueDate) : "(date not shown)"}${late !== null ? ` — ${late} day${late === 1 ? "" : "s"} overdue` : ""}.`);
  }
  if (problems.length) {
    const tail = overdue.length && !problems[0].startsWith("Azure has put")
      ? " Unpaid, Azure switches voice and family calls off (it did on 29 Dec 2026, 18 days after the due date)."
      : "";
    return { state: "warn", detail: `${problems.join(" ")}${tail} ${PAY_HINT}` };
  }

  const parts: string[] = [];
  parts.push(subState ? `Subscription ${subState}.` : "Subscription state could not be read.");
  if (invoices === null) {
    parts.push("Invoices could not be read (check the monitor's billing permission).");
  } else {
    const soon = unpaid
      .filter((i) => i.dueDate && Date.parse(i.dueDate) - now <= INVOICE_SOON_DAYS * DAY)
      .sort((a, b) => Date.parse(a.dueDate!) - Date.parse(b.dueDate!));
    parts.push(soon.length
      ? `Next invoice ${money(soon[0].amountDue)} due ${day(soon[0].dueDate!)} — make sure the card works.`
      : "No unpaid invoices.");
  }
  // Could not read either side ⇒ the check itself is blind: say so in amber.
  const blind = subState === null || invoices === null;
  return { state: blind ? "warn" : "ok", detail: parts.join(" ") };
}

// What to tell the admin when the monitor cannot sign in to Azure. Only
// Azure's error code is ever shown — never the secret. The fix differs by
// code: on 29 Dec 2026 the first secret failed with AADSTS7000215 because the
// "Secret ID" column was copied instead of the "Value" column, and the old
// message ("may have expired") sent us looking in the wrong place.
const SIGN_IN_FIXES: Record<string, string> = {
  AADSTS7000215:
    "the secret in Vercel is wrong — most often the Secret ID was copied instead of the Value. In Microsoft Entra → App registrations → Imotara monitor → Certificates & secrets, make a new secret, copy its Value (shown only once), put it in Vercel AZURE_MONITOR_CLIENT_SECRET and redeploy.",
  AADSTS7000222:
    "the app secret has expired. In Microsoft Entra → App registrations → Imotara monitor → Certificates & secrets, make a new secret, copy its Value, put it in Vercel AZURE_MONITOR_CLIENT_SECRET and redeploy.",
  AADSTS700016:
    "Azure does not know this app — check AZURE_MONITOR_CLIENT_ID in Vercel (Application (client) ID of Imotara monitor) and that the app was not deleted.",
  AADSTS90002:
    "Azure does not know this directory — check AZURE_MONITOR_TENANT_ID in Vercel (Directory (tenant) ID).",
};

export function azureSignInError(code: string): string {
  const fix =
    SIGN_IN_FIXES[code] ??
    "check the Imotara monitor app in Microsoft Entra (App registrations) and the AZURE_MONITOR_* settings in Vercel.";
  return `The monitor could not sign in to Azure (${code}): ${fix}`;
}
