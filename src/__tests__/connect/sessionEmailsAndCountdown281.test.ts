/**
 * Found in the 22 Dec 2026 #281 full-cycle test:
 *  • the user's remaining time ignored translation (a translated minute uses
 *    1.1 bought minutes), so it showed ~10 % more time than the balance buys
 *  • the session route sent its accept / end-of-session emails without
 *    after(), so Vercel could stop the function before they went out
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const page = readFileSync("src/app/connect/session/[id]/page.tsx", "utf8");
const route = readFileSync("src/app/api/connect/sessions/[id]/route.ts", "utf8");

describe("remaining-time countdown", () => {
  it("counts a translated chat minute as 1.1 bought minutes", () => {
    expect(page).toMatch(/session\?\.translation_enabled \? TRANSLATION_MINUTE_FACTOR : 1/);
  });
  it("the low-balance warning uses the same countdown", () => {
    expect(page).toMatch(/isLowBalance\s*=\s*displaySeconds !== null && displaySeconds <= 120/);
  });
});

describe("session route notifications", () => {
  it("never sends un-awaited (void / bare promise) notifications", () => {
    expect(route).not.toMatch(/void supabase\.auth\.admin\.getUserById/);
    expect(route).not.toMatch(/\n\s*Promise\.all\(\[\s*\n\s*\/\/ 1\. Look up invoice/);
  });
  it("the end-of-session emails run in after()", () => {
    expect(route).toMatch(/after\(\(\) => Promise\.all\(\[[\s\S]{0,200}Look up invoice/);
    for (const f of ["sendSessionSummaryEmail(", "sendPlatformRevenueEmail(", "sendConsultantEarningsEmail("]) expect(route).toContain(f);
  });
});

describe("balance shown to the user", () => {
  it("is not rounded to 1 decimal by the live update (₹81.84 showed as ₹82.00)", () => {
    expect(page).not.toMatch(/credit_minutes_used\)\)\.toFixed\(1\)/);
  });
});

describe("every way a session ends sends the three emails", () => {
  const r = (p: string) => readFileSync(p, "utf8");
  it.each([
    "src/app/api/connect/sessions/[id]/tick/route.ts",          // balance used up
    "src/app/api/cron/connect-orphans/route.ts",                 // abandoned (cleanup job)
    "src/app/api/connect/consultant/sessions/route.ts",          // stale, closed when the companion opens the list
  ])("%s", (p) => {
    expect(r(p)).toMatch(/after\(\s*(async )?\(\) =>[\s\S]{0,40}sendCompletionEmails\(/);
  });
  it("the shared helper sends user statement, companion earnings and Imotara revenue", () => {
    const lib = r("src/lib/connect/completionEmails.ts");
    for (const f of ["sendSessionSummaryEmail(", "sendConsultantEarningsEmail(", "sendPlatformRevenueEmail("]) expect(lib).toContain(f);
  });
});
