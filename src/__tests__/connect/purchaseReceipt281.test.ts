// 22 Dec 2026 E2E (test-mode purchase): the tax invoice said "8.08 min" (the
// internal balance unit) for 5 video-call minutes, and named the payment
// provider (owner 21 Dec: no provider names where users read).
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
const r = (p: string) => readFileSync(p, "utf8");

describe("purchase receipt + tax invoice", () => {
  const create = r("src/app/api/connect/wallet/recharge/create/route.ts");
  const verify = r("src/app/api/connect/wallet/recharge/verify/route.ts");
  it("the order keeps what was bought (mode + minutes)", () => {
    expect(create).toMatch(/bought_mode: buyMode, bought_minutes: minutesNum/);
  });
  it("a missing column never blocks a purchase — PGRST204 is what the API returns", () => {
    expect(create).toMatch(/insertError\.code === "PGRST204"/);
  });
  it("the invoice describes what was bought, not the balance unit", () => {
    expect(verify).toMatch(/Session with \$\{consultantName\} · \$\{bought \?\? `\$\{minutes\} min`\}/);
    expect(verify).toMatch(/r\.bought_mode === "video" \? "video call"/);
  });
  it("no payment provider name on the invoice", () => {
    expect(r("src/lib/imotara/invoiceUtils.ts")).toMatch(/razorpay: {4}"Online payment \(UPI \/ card\)"/);
  });
  it("the receipt mail shows minutes bought", () => {
    expect(r("src/lib/connect/mailer.ts")).toMatch(/Minutes bought: {3}\$\{boughtStr\}/);
  });
});
