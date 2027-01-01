// Owner 26 Dec 2026: the public email is social@imotara.com wherever users or search engines read it —
// EXCEPT payments: "payment related everything will be with info@" (invoices, refunds, pricing/quotes,
// wallet, seats/plans, payment problems). info@ also stays where the firm's own alerts are delivered.
import fs from "fs";
import path from "path";
import { describe, it, expect } from "vitest";
import { BUSINESS } from "@/lib/imotara/businessIdentity";

const ROOT = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
const walk = (d: string): string[] =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) return e.name === "__tests__" ? [] : walk(p);
    return /\.(tsx?|md|json|txt)$/.test(e.name) ? [p] : [];
  });

const RECIPIENT = /\bto:\s*"info@imotara\.com"/;
const INTERNAL = ["src/lib/imotara/aiClient.ts", "src/lib/connect/mailer.ts", "src/lib/voice/rules.ts", "src/lib/serviceHealth/run.ts"];
/** Payment pages where info@ is the right address on every line. */
const PAYMENT_FILES = ["src/app/connect/wallet-terms/page.tsx", "src/app/pricing/corporate/page.tsx", "src/lib/imotara/businessIdentity.ts"];
/** A line about money: info@ belongs there. */
const PAYMENT_LINE = /refund|payment|pricing|price|quote|razorpay|seat|plan|enterprise%20inquiry|license pool|over-charged|paid|currency|single sign-on/i;

describe("public email: social@, payments: info@", () => {
  it("identity has both, and they differ", () => {
    expect(BUSINESS.email).toBe("social@imotara.com");
    expect(BUSINESS.billingEmail).toBe("info@imotara.com");
  });

  it("info@ appears only for payments or as an internal recipient", () => {
    const hits: string[] = [];
    for (const f of [...walk(path.join(ROOT, "src")), ...walk(path.join(ROOT, "public"))]) {
      const rel = path.relative(ROOT, f);
      // #361 step 32: the "What's changing" notice in 22 languages — its info@ lines are the payments/refunds
      // contact ("Payments and refunds: info@…", credits refund), in each language, so the English words above can't match.
      if (rel.startsWith("src/lib/lang/pageText/notice/")) continue;
      if (INTERNAL.includes(rel) || PAYMENT_FILES.includes(rel) || rel.endsWith("helpKb.json")) continue;
      fs.readFileSync(f, "utf8").split("\n").forEach((l, i) => {
        if (l.includes("info@imotara.com") && !RECIPIENT.test(l) && !PAYMENT_LINE.test(l)) hits.push(`${rel}:${i + 1}`);
      });
    }
    expect(hits).toEqual([]);
  });

  it("refunds, invoices and the family-refund note use the payments address", () => {
    expect(read("src/app/refunds/page.tsx")).toContain("BUSINESS.billingEmail}?subject=Refund%20request");
    expect(read("src/lib/imotara/invoiceUtils.ts")).not.toContain("BUSINESS.email");
    expect(read("src/components/connect/FamilyTab.tsx")).toContain("Questions: ${BUSINESS.billingEmail}.");
    expect(read("src/app/pricing/corporate/page.tsx")).toContain("mailto:info@imotara.com?subject=");
  });
});
