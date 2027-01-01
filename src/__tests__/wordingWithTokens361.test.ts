// #361 step 33 (owner OK 01 Jan 2027, mock-up 361_step33_Web_Wording_Mockup): with IMOTARA_TOKENS=on no
// page still sells "Imotara Plus ₹149 / 20 replies a day / 7-day history". Today (switch off) every page
// stays exactly as it was — each token text sits behind the switch.
import { describe, it, expect, vi, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { localDigits } from "@/lib/lang/localDigits";
import { HOME_FAQ_SCHEMA, homeFaqSchema, FREE_ANSWER_PLUS, FREE_ANSWER_TOKENS } from "@/lib/seo/homeFaqSchema";
import { AUDIENCE_PAGES, plansForTokens } from "@/data/audiencePages";
import helpKb from "@/content/help/helpKb.json";

const read = (p: string) => readFileSync(join(__dirname, "..", "..", p), "utf8");
const OLD = /Imotara Plus|₹149|20 (cloud |full )?replies|7 days of history|Get Plus|upgrade to an unlimited/i;

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

describe("own digits", () => {
  it("Bengali, Marathi, Arabic use their digits; others keep 0–9", () => {
    expect(localDigits("6 of 6 · 1,200", "bn")).toBe("৬ of ৬ · ১,২০০");
    expect(localDigits("12", "mr")).toBe("१२");
    expect(localDigits("60", "ar")).toBe("٦٠");
    for (const l of ["en", "hi", "ta", "ur", "ja", undefined]) expect(localDigits("6 of 6", l)).toBe("6 of 6");
  });
});

describe("Home FAQ 'Is Imotara free?'", () => {
  it("token answer only with the switch; the visible FAQ uses the same strings", () => {
    expect(JSON.stringify(homeFaqSchema(false))).toBe(JSON.stringify(HOME_FAQ_SCHEMA));
    const on = JSON.stringify(homeFaqSchema(true));
    expect(on).toContain(FREE_ANSWER_TOKENS);
    expect(on).not.toContain(FREE_ANSWER_PLUS);
    expect(FREE_ANSWER_TOKENS).not.toMatch(OLD);
    const home = read("src/app/HomeClient.tsx");
    expect(home).toContain("a: tokensOn ? FREE_ANSWER_TOKENS : FREE_ANSWER_PLUS,");
    expect(read("src/app/page.tsx")).toContain("<Home tokensOn={tokensEnabled()} />");
  });
  it("the two info pages switch too", () => {
    for (const p of ["src/app/ai-emotional-support/page.tsx", "src/app/ai-mental-wellness/page.tsx"]) {
      expect(read(p)).toContain("a: tokensEnabled()");
    }
  });
});

describe("/for/… plan tables", () => {
  it("consumer tables swap Free + Plus for the token rows; institution tables untouched", () => {
    let consumerPages = 0;
    for (const page of Object.values(AUDIENCE_PAGES)) {
      const { rows, consumer } = plansForTokens(page.plans);
      if (consumer) {
        consumerPages++;
        expect(rows.map((r) => `${r.name} ${r.who} ${r.cost}`).join(" ")).not.toMatch(OLD);
        expect(rows.some((r) => r.name === "Token packs")).toBe(true);
      } else {
        expect(rows).toBe(page.plans);
      }
    }
    expect(consumerPages).toBeGreaterThan(0);
  });
});

describe("help articles and the help chat", () => {
  it("today's docs unchanged; the token set has no Plus selling and keeps every doc", () => {
    const kb = helpKb as { docs: { id: string; content: string }[]; docsTokens: { id: string; content: string }[] };
    expect(kb.docsTokens.map((d) => d.id)).toEqual(kb.docs.map((d) => d.id));
    const tokPlans = kb.docsTokens.find((d) => d.id === "plans-and-payments")!;
    expect(tokPlans.content).toMatch(/^# Tokens & Payments/);
    for (const d of kb.docsTokens) expect(`${d.id}: ${d.content}`).not.toMatch(/Imotara Plus:|₹149|20 cloud replies|Get Plus|upgrade to an unlimited/);
    // payments contact stays info@ (owner rule); token refund rule matches /refunds
    expect(tokPlans.content).toContain("info@imotara.com");
    expect(tokPlans.content).toContain("within 3 days of paying, as long as none of that pack's tokens have been used");
    expect(tokPlans.content).toContain("midnight India time (IST)");
  });
  it("help chat retrieval uses the token set only when the switch is on", async () => {
    vi.stubEnv("IMOTARA_TOKENS", "on");
    const on = await import("@/lib/help/helpSearch");
    expect(on.retrieveHelpContext("what plans and prices, how much does it cost").contextText).not.toContain("₹149");
    vi.resetModules();
    vi.stubEnv("IMOTARA_TOKENS", "");
    const off = await import("@/lib/help/helpSearch");
    expect(off.retrieveHelpContext("what plans and prices, how much does it cost").contextText).toContain("₹149");
  });
});

describe("pages and labels (source guards)", () => {
  it("Settings plan card: token version + Tokens button only when tokens are on", () => {
    const s = read("src/app/settings/page.tsx");
    expect(s).toContain('] : planTokensOn ? [');
    expect(s).toContain("tokT.extrasFree,");
    expect(s).toContain('{tier === "free" && planTokensOn && (');
    expect(s).toContain('{tier === "free" && !planTokensOn && (');
    expect(read("src/lib/lang/pageText/tokens/en.json")).toContain('"extrasFree": "History, export and insights: free"');
  });
  it("footer, header, Stars, tutorial, help page", () => {
    expect(read("src/components/SiteFooter.tsx")).toContain('{ href: "/tokens", label: "Tokens", emoji: "🪙" }');
    expect(read("src/components/SiteHeader.tsx").split('(license.tokensExtras ? "/tokens" : "/upgrade")').length - 1).toBe(2);
    expect(read("src/app/stars/StarsClient.tsx")).toContain('data-testid="stars-limit-tokens">{tokT.addTokens}</a>');
    const tut = read("src/app/tutorial/page.tsx");
    expect(tut).toContain("const features = tokensOn ? featuresForTokens(activeTab, FEATURES[activeTab] ?? []) : (FEATURES[activeTab] ?? []);");
    expect(tut).toContain('tip: "The free replies reset at midnight India time (IST) — not 24 hours from first use."');
    expect(read("src/app/help/page.tsx")).toContain('title: "Tokens & Payments",');
    expect(read("src/components/imotara/TokenChatLine.tsx")).toContain("localDigits(raw.text, lang)");
  });
});
