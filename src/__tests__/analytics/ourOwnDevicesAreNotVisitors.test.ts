// src/__tests__/analytics/ourOwnDevicesAreNotVisitors.test.ts
// 🔑 #297 (21 Dec 2026): Analytics counted our SAML tests (mocksaml.com, 25 sessions in 28 days) and our
// own browsers as visitors. ⇒ lib/analytics/internalVisitor.ts
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { internalMarkFromLocation } from "@/lib/analytics/internalVisitor";

const at = (pathname: string, search = "", referrer = "") => internalMarkFromLocation({ pathname, search, referrer });

describe("which page loads mark the device as ours", () => {
  it("an /admin page marks it", () => {
    expect(at("/admin")).toBe("mark");
    expect(at("/admin/social")).toBe("mark");
  });
  it("coming back from the SAML test provider marks it", () => {
    expect(at("/auth/callback", "", "https://mocksaml.com/saml/login")).toBe("mark");
    expect(at("/", "", "https://www.mocksaml.com/")).toBe("mark");
  });
  it("?internal=1 marks, ?internal=0 undoes", () => {
    expect(at("/", "?internal=1")).toBe("mark");
    expect(at("/chat", "?internal=0")).toBe("unmark");
  });
  it("ordinary visitors are never marked", () => {
    expect(at("/")).toBeNull();
    expect(at("/chat", "?from=share", "https://example.test/")).toBeNull();
    expect(at("/administrator-guide")).toBeNull();
    expect(at("/", "", "https://x.test/mocksaml.com")).toBeNull();
    expect(at("/", "", "not a url")).toBeNull();
    expect(internalMarkFromLocation({ pathname: null, search: null, referrer: null })).toBeNull();
  });
});

describe("both counters listen to the mark", () => {
  it("Analytics labels the device internal", () => {
    const ga = readFileSync("src/components/analytics/GoogleAnalytics.tsx", "utf8");
    expect(ga).toMatch(/noteInternalDevice\(\)/);
    expect(ga).toMatch(/traffic_type: 'internal'/);
  });
  it("our anonymous tally sends nothing from it", () => {
    const client = readFileSync("src/lib/analytics/visitTallyClient.ts", "utf8");
    expect(client).toMatch(/if \(isInternalDevice\(\)\) return;/);
    const comp = readFileSync("src/components/analytics/VisitTally.tsx", "utf8");
    // the mark is taken BEFORE the /admin early return, or admin visits would never mark
    expect(comp.indexOf("noteInternalDevice();")).toBeLessThan(comp.indexOf("if (untracked) return;"));
  });
});
