// #361 step 26 (owner OK 01 Jan 2027): token wording on /terms, /privacy, /refunds appears only with the switch on.
import { describe, it, expect, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { tokensLegalOn, tokensLegalDate } from "@/lib/imotara/tokensLegal";

const src = (p: string) => readFileSync(p, "utf8");
const ENV = { ...process.env };
afterEach(() => { process.env = { ...ENV }; });

describe("#361 step 26 legal text", () => {
  it("follows the one tokens switch", () => {
    delete process.env.IMOTARA_TOKENS;
    expect(tokensLegalOn()).toBe(false);
    process.env.IMOTARA_TOKENS = "on";
    expect(tokensLegalOn()).toBe(true);
  });

  it("'Last updated' is the Day 0 date when set, else the build date in India time", () => {
    process.env.IMOTARA_TOKENS_DAY0 = "Feb 14, 2027";
    expect(tokensLegalDate()).toBe("Feb 14, 2027");
    delete process.env.IMOTARA_TOKENS_DAY0;
    expect(tokensLegalDate(new Date("2027-01-31T20:00:00Z"))).toBe("Feb 1, 2027");
  });

  it("terms: the tokens section is behind the switch and says the agreed things", () => {
    const s = src("src/app/terms/page.tsx");
    const at = s.indexOf("{tokensLegalOn() && (");
    expect(at).toBeGreaterThan(0);
    const sec = s.slice(at, s.indexOf("{/* 6) Disclaimers */}"));
    for (const w of ["5b) Tokens and payments", "always a free way to talk", "Tokens don&apos;t expire", "Tokens are not money",
      "parent or guardian must agree", "keep their number", "go back to the person who bought them", "Unspent tokens are lost"])
      expect(sec).toContain(w);
    expect(sec).not.toMatch(/\bAI\b|chatbot|therap/i);
  });

  it("privacy: token records never contain what was said; 8 years without name or email", () => {
    const s = src("src/app/privacy/page.tsx");
    expect(s).toMatch(/tokensLegalOn\(\) && \(\s*<div>\s*<p className="text-sm font-semibold text-zinc-100">Token and payment records/);
    expect(s).toContain("never\n                    contain what you said");
    expect(s).toMatch(/kept for 8 years, separated\s+from your name and email/);
  });

  it("refunds: old wording stays with the switch off; new lines only with it on", () => {
    const s = src("src/app/refunds/page.tsx");
    expect(s).toContain("const tokensOn = tokensLegalOn();");
    expect(s).toContain("No form, no reason required."); // today's Plus line kept for switch-off
    for (const w of ["taken back from your balance", "Plus plans bought before tokens began", "1 credit = 1 token",
      "Family balances in rupees", "Free, daily, welcome and gift tokens"]) expect(s).toContain(w);
  });
});
