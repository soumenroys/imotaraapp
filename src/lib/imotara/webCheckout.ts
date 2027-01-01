"use client";
// #361 step 24: the website's payment window (the same one /upgrade uses — no change in look) as one
// helper, so the /tokens page does not copy the upgrade page. Order from /api/license/order-intent, the
// payment window, then /api/license/verify-payment. The webhook grants too, so a closed tab still gets
// the tokens (the ledger line is keyed by the payment id — never twice).

// Window.Razorpay is declared (as any) by the pages that already use it; read it through this type.
type PaymentWindow = new (o: unknown) => { open: () => void; on: (e: string, f: (r: unknown) => void) => void };
const paymentWindow = (): PaymentWindow | undefined =>
  typeof window === "undefined" ? undefined : ((window as unknown as { Razorpay?: PaymentWindow }).Razorpay);

const SRC = "https://checkout.razorpay.com/v1/checkout.js";

export function loadPaymentWindow(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (paymentWindow()) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector(`script[src="${SRC}"]`);
    const s = (existing as HTMLScriptElement | null) ?? document.createElement("script");
    s.addEventListener("load", () => resolve(!!paymentWindow()));
    s.addEventListener("error", () => resolve(false));
    if (!existing) { s.src = SRC; s.async = true; document.body.appendChild(s); }
  });
}

export type CheckoutOutcome =
  | { kind: "paid"; confirmed: boolean; tokenBalance: number | null }
  | { kind: "closed" }
  | { kind: "failed"; message: string }
  | { kind: "sign_in" };

export async function payForProduct(a: { productId: string; description: string; accessToken: string }): Promise<CheckoutOutcome> {
  const PW = (await loadPaymentWindow()) ? paymentWindow() : undefined;
  if (!PW) return { kind: "failed", message: "The payment window could not open. Please try again." };
  const res = await fetch("/api/license/order-intent", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${a.accessToken}` },
    body: JSON.stringify({ productId: a.productId }),
  }).catch(() => null);
  if (!res) return { kind: "failed", message: "No connection. Please try again." };
  if (res.status === 401) return { kind: "sign_in" };
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) return { kind: "failed", message: json?.error || "Could not start the payment. Please try again." };
  const rz = json.razorpay;

  return new Promise<CheckoutOutcome>((resolve) => {
    let done = false;
    const finish = (o: CheckoutOutcome) => { if (!done) { done = true; resolve(o); } };
    const w = new PW({
      key: rz.keyId,
      amount: rz.amount,
      currency: rz.currency || "INR",
      name: "Imotara",
      description: a.description,
      order_id: rz.orderId,
      method: { upi: true, card: true, netbanking: true, wallet: false },
      notes: { purpose: "imotara_license", productId: a.productId },
      theme: { color: "#6366f1" },
      handler: async (r: { razorpay_payment_id?: string }) => {
        const paymentId = r?.razorpay_payment_id;
        if (!paymentId) return finish({ kind: "paid", confirmed: false, tokenBalance: null });
        const c = await fetch("/api/license/verify-payment", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ paymentId, productId: a.productId }),
        }).then((x) => x.json()).catch(() => null);
        finish({ kind: "paid", confirmed: !!c?.ok, tokenBalance: typeof c?.tokenBalance === "number" ? c.tokenBalance : null });
      },
      modal: { ondismiss: () => finish({ kind: "closed" }) },
    });
    w.on("payment.failed", (r: unknown) => {
      const msg = (r as { error?: { description?: string } })?.error?.description;
      finish({ kind: "failed", message: msg || "The payment did not go through. No money was taken." });
    });
    w.open();
  });
}
