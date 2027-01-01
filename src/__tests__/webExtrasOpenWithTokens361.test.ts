// #361 step 33 rehearsal: with IMOTARA_TOKENS=on the server already opened the former Plus extras
// (step 19), but the web pages still showed "last 7 days … Upgrade to Plus", a "Plus" export badge
// and locked Settings/Grow rows. The pages now follow the same list, told by /api/license/status.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TOKEN_FREE_EXTRAS } from "@/lib/imotara/featureGates";

const read = (p: string) => readFileSync(join(__dirname, "..", "..", p), "utf8");

describe("web pages open the former Plus extras exactly when the server does", () => {
  it("one list, shared by server and pages", () => {
    for (const f of ["HISTORY_UNLIMITED", "HISTORY_DAYS_LIMIT", "TRENDS_INSIGHTS", "EXPORT_DATA", "TTS_ADVANCED", "SEARCH_MODE", "REPLY_CADENCE", "COMPANION_LETTER", "GROWTH_ARC"]) {
      expect(TOKEN_FREE_EXTRAS.has(f)).toBe(true);
    }
    // never the safety or org features
    for (const f of ["CHILD_SAFE_MODE", "MULTI_PROFILE"]) expect(TOKEN_FREE_EXTRAS.has(f)).toBe(false);
    expect(read("src/lib/imotara/serverGate.ts")).toContain('export { TOKEN_FREE_EXTRAS } from "@/lib/imotara/featureGates";');
  });
  it("/api/license/status says tokensExtras in every ok answer, same rule as serverGate", () => {
    const s = read("src/app/api/license/status/route.ts");
    expect(s.split("tokensExtras: tokensEnabled(),").length - 1).toBe(2); // signed-out + fail-open
    expect(s).toContain("let tokensExtras = tokensEnabled();");
    expect(s).toContain('if (!tokensExtras && tokensMode() === "internal") {');
    expect(s).toContain("tokensScreensForUserId(getSupabaseAdmin() as never, userId)");
  });
  it("useFeatureGate opens the list (history = no day limit) only when tokensExtras is true", () => {
    const h = read("src/hooks/useFeatureGate.ts");
    expect(h).toContain("if (license.tokensExtras && TOKEN_FREE_EXTRAS.has(feature)) {");
    expect(h).toContain("{ enabled: true, params: { days: Infinity } }");
    expect(read("src/hooks/useLicense.ts")).toContain("tokensExtras: snap.data?.tokensExtras === true,");
  });
});
