// #361 step 28: inside the apps, a token pack for a family balance is bought with the app's OWN store
// (Google Play / App Store) — never a web or rupee payment. Older apps (no ?store=1) keep today's behaviour.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const page = readFileSync("src/app/embed/family/page.tsx", "utf8");
const tab = readFileSync("src/components/connect/FamilyTab.tsx", "utf8");

describe("family page inside the app", () => {
  it("?store=1 ⇒ 'Add tokens' asks the app ({type:addTokens, linkId}) and waits for tokens-result", () => {
    expect(page).toMatch(/const storeTokens = params\.get\("store"\) === "1";/);
    expect(page).toMatch(/tellApp\(\{ type: "addTokens", linkId \}\)/);
    expect(page).toMatch(/if \(m\.type === "tokens-result"\)/);
    expect(page).toMatch(/addTokensInApp=\{storeTokens \? addTokensInApp : undefined\}/);
  });
  it("a token-mode link with the app's store never opens the web checkout; iPhone (pay=0) can add tokens", () => {
    expect(tab).toMatch(/if \(addTokensInApp && l\.tokens !== undefined && data\.tokenRates\) \{ void addTokensInApp\(l\.id\)\.then\(\(\) => load\(\)\); return; \}/);
    expect(tab).toMatch(/\(canAddMoney \|\| \(!!addTokensInApp && l\.tokens !== undefined && !!data\.tokenRates\)\)/);
    expect(tab).toMatch(/if \(d\?\.needMoney && tokenLink && addTokensInApp\)/);
  });
});

describe("'Buy' on pages shown inside the app opens the app's Tokens screen", () => {
  it("Stories and Yoga send {type:upgrade} in the app (Stars already did)", () => {
    for (const f of ["src/app/stories/[id]/StoryReader.tsx", "src/app/yoga/YogaClient.tsx", "src/app/stars/StarsClient.tsx"]) {
      const code = readFileSync(f, "utf8");
      const links = code.split("\n").filter((l) => l.includes("<a href=\"/tokens\""));
      expect(links.length).toBeGreaterThan(0);
      for (const a of links) expect(a).toMatch(/if \(inApp\(\)\) \{ e\.preventDefault\(\); askApp\(\{ type: "upgrade", to: "credits" \}\); \}/);
    }
  });
});
