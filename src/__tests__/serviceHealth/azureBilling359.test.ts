import { describe, it, expect } from "vitest";
import { azureBillingVerdict, azureSignInError, type AzureInvoice } from "@/lib/serviceHealth/azureBilling";

const NOW = "2026-12-12T06:00:00.000Z";
const inv = (p: Partial<AzureInvoice>): AzureInvoice => ({
  name: "G205117989", status: "Due", dueDate: "2026-12-11T00:00:00Z", amountDue: { currency: "INR", value: 1729.32 }, ...p,
});

describe("#359 Azure billing check (29 Dec 2026: unpaid invoice ⇒ Azure disabled voice + calls)", () => {
  it("the 29 Dec case: an invoice one day past due turns the tile amber and names it", () => {
    const r = azureBillingVerdict("Enabled", [inv({})], NOW);
    expect(r.state).toBe("warn");
    expect(r.detail).toContain("G205117989");
    expect(r.detail).toContain("₹1,729.32");
    expect(r.detail).toMatch(/1 day overdue/);
    expect(r.detail).toMatch(/switches voice and family calls off/);
  });

  it("Azure's own 'OverDue' status counts even without a due date", () => {
    expect(azureBillingVerdict("Enabled", [inv({ status: "OverDue", dueDate: null })], NOW).state).toBe("warn");
  });

  it("subscription disabled ⇒ down", () => {
    const r = azureBillingVerdict("Disabled", [inv({})], NOW);
    expect(r.state).toBe("down");
    expect(r.detail).toMatch(/DISABLED/);
  });

  it("subscription 'Warned' ⇒ amber even with no invoice list", () => {
    expect(azureBillingVerdict("Warned", [], NOW).state).toBe("warn");
  });

  it("paid, void and zero invoices are fine; an upcoming one is mentioned", () => {
    const r = azureBillingVerdict("Enabled", [
      inv({ status: "Paid" }), inv({ status: "Void" }), inv({ amountDue: { currency: "INR", value: 0 } }),
      inv({ name: "G2", dueDate: "2026-12-15T00:00:00Z" }),
    ], NOW);
    expect(r.state).toBe("ok");
    expect(r.detail).toMatch(/Next invoice ₹1,729.32 due 15 Dec 2026/);
  });

  it("a blind check (invoices unreadable) is amber, never a silent green", () => {
    const r = azureBillingVerdict("Enabled", null, NOW);
    expect(r.state).toBe("warn");
    expect(r.detail).toMatch(/could not be read/);
  });
});

describe("#359 Azure sign-in error wording (29 Dec 2026: Secret ID copied instead of Value)", () => {
  it("AADSTS7000215 says the Secret ID was probably copied, not that the secret expired", () => {
    const m = azureSignInError("AADSTS7000215");
    expect(m).toContain("AADSTS7000215");
    expect(m).toContain("Secret ID was copied instead of the Value");
    expect(m).not.toContain("expired");
  });
  it("AADSTS7000222 says the secret expired", () => {
    expect(azureSignInError("AADSTS7000222")).toContain("expired");
  });
  it("an unknown code still names the code and where to look", () => {
    const m = azureSignInError("HTTP 500");
    expect(m).toContain("HTTP 500");
    expect(m).toContain("AZURE_MONITOR_");
  });
});
