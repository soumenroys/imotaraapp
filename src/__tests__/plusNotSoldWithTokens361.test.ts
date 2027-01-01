// #361 step 33 rehearsal (01 Jan 2027): with tokens on, Plus is no longer sold (plan 31 Dec):
// /upgrade redirects to /tokens, and the two web checkouts refuse a Plus/Pro order. Switch off ⇒ as before.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const read = (p: string) => fs.readFileSync(path.join(__dirname, "..", "..", p), "utf8");

describe("Plus is not sold once tokens are on", () => {
  it("/upgrade → /tokens only when the build has IMOTARA_TOKENS=on, temporary (switch-back works)", () => {
    const cfg = read("next.config.ts");
    expect(cfg).toMatch(/\(process\.env\.IMOTARA_TOKENS \?\? ""\)\.trim\(\)\.toLowerCase\(\) === "on"\s*\n\s*\? \[\{ source: "\/upgrade", destination: "\/tokens", permanent: false \}\]\s*\n\s*: \[\]/);
  });
  it("Razorpay order: a subscription is refused with tokens on, before any order is created", () => {
    const s = read("src/app/api/license/order-intent/route.ts");
    const guard = s.indexOf('if (tokensEnabled() && product.type === "subscription")');
    expect(guard).toBeGreaterThan(0);
    expect(guard).toBeLessThan(s.indexOf("api.razorpay.com/v1/orders"));
    expect(s).toMatch(/code: "plus_not_sold" \}, \{ status: 409 \}/);
  });
  it("Stripe checkout: Plus/Pro refused with tokens on, before a session is created", () => {
    const s = read("src/app/api/payments/stripe/checkout/route.ts");
    const guard = s.indexOf("if (isSubscription && tokensEnabled())");
    expect(guard).toBeGreaterThan(0);
    expect(guard).toBeLessThan(s.lastIndexOf("stripe.checkout.sessions.create")); // the individual checkout (org seats stay open)
  });
});
