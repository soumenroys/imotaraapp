// #281 app (owner 22 Dec, option B): the call page opened INSIDE the phone apps.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isEmbedPath } from "@/components/layout/HideOnEmbed";
import { isUntrackedPath } from "@/lib/analytics/ga";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("embed pages are bare — no site pieces, no analytics", () => {
  it("only /embed/ paths count", () => {
    expect(isEmbedPath("/embed/call/x")).toBe(true);
    expect(isEmbedPath("/embedded")).toBe(false);
    expect(isEmbedPath("/connect/session/x")).toBe(false);
    expect(isEmbedPath(null)).toBe(false);
  });
  it("analytics never runs there (owner 21 Dec: no analytics in the apps)", () => {
    expect(isUntrackedPath("/embed/call/abc")).toBe(true);
  });
  it("the root layout hides header, tab bar, banners, consent, sign-in, worker, analytics, tally and footer on embed", () => {
    const l = read("src/app/layout.tsx");
    const hidden = l.split("<HideOnEmbed>").slice(1).map((b) => b.split("</HideOnEmbed>")[0]).join("\n");
    for (const c of ["<SiteHeader", "<ConsentGateMount", "<FirstVisitBanner", "<SignInPanel", "<ServiceWorkerRegistration", "<GoogleAnalytics", "<VisitTally", "<SiteFooter", "<OnboardingTour", "<PWAInstallPrompt", "<LocalDataNotice"]) {
      expect(hidden, c).toContain(c);
    }
  });
  it("the embed layout is never indexed", () => {
    expect(read("src/app/embed/layout.tsx")).toMatch(/robots: \{ index: false, follow: false \}/);
  });
});

describe("the in-app call page", () => {
  const p = read("src/app/embed/call/[id]/page.tsx");
  it("uses the app's token, never cookies", () => {
    expect(p).toMatch(/headers\.set\("Authorization", `Bearer \$\{tokenRef\.current\}`\)/);
    expect(p).toMatch(/credentials: "omit"/);
  });
  it("takes a renewed token from the app (iOS window + Android document)", () => {
    expect(p).toMatch(/window\.addEventListener\("message"/);
    expect(p).toMatch(/document\.addEventListener\("message"/);
  });
  it("tells the app when camera/mic are refused (fallback to the phone browser)", () => {
    const c = read("src/components/connect/CallPanel.tsx");
    expect(c).toMatch(/type: "media-refused"/);
    expect(p).toMatch(/ReactNativeWebView\?\.postMessage/);
  });
  it("starts at once full-screen; only for active audio/video sessions", () => {
    expect(p).toMatch(/autoStart\s+fullScreen/);
    expect(p).toMatch(/s\.mode !== "audio" && s\.mode !== "video"/);
  });
  it("gets the call page's camera + calling-service rules, not cached", () => {
    const n = read("next.config.ts");
    expect(n).toMatch(/source: "\/embed\/call\/:id"[\s\S]{0,300}CALL_PAGE_CSP[\s\S]{0,200}camera=\(self\)[\s\S]{0,120}no-store/);
  });
  it("the call panel's server requests all go through the swappable fetch", () => {
    const c = read("src/components/connect/CallPanel.tsx");
    expect(c.match(/fetchRef\.current\(/g)?.length).toBe(3);
    expect(c).not.toMatch(/await fetch\(/);
  });
});

describe("refused microphone/camera is never a silent call", () => {
  const c = read("src/components/connect/CallPanel.tsx");
  it("checks the permission answer: mic refused ⇒ stop; camera refused inside the app ⇒ stop (app falls back)", () => {
    expect(c).toMatch(/const access = \(await deviceManager\.askDevicePermission/);
    expect(c).toMatch(/access\.audio === false \|\| \(inApp && mode === "video" && access\.video === false\)/);
    expect(c).toMatch(/name: "NotAllowedError"/);
  });
});

describe("app support", () => {
  it("the list tells the app whether calls are switched on (registration form)", () => {
    expect(read("src/app/api/connect/consultants/route.ts").match(/calls_enabled: callsEnabled\(\)/g)?.length).toBe(2);
  });
  it("browser fallback: token only after '#', wiped from the address bar at once", () => {
    const p = read("src/app/embed/call/[id]/page.tsx");
    expect(p).toMatch(/window\.location\.hash\.match/);
    expect(p).toMatch(/history\.replaceState\(null, "", window\.location\.pathname \+ window\.location\.search\)/);
  });
});

describe("#281 in-app call page is truly full screen and dark (22 Dec emulator test)", () => {
  const root = join(__dirname, "..", "..");
  it("no page-enter wrapper on /embed/ (its transform shrank the fixed call box to height 0)", () => {
    const src = readFileSync(join(root, "components/imotara/PageTransition.tsx"), "utf8");
    expect(src).toMatch(/if \(isEmbedPath\(pathname\)\) return <>\{children\}<\/>;/);
  });
  it("the call page is always dark, without changing the person's saved theme", () => {
    const layout = readFileSync(join(root, "app/layout.tsx"), "utf8");
    // 31 Dec 2026: Stars/Yoga/Stories follow the app's theme; every other /embed/ page (calls, family) stays dark.
    expect(layout).toMatch(/if\(location\.pathname\.indexOf\("\/embed\/"\)===0\)\{/);
    expect(layout).toContain('!/^[/]embed[/](stars|yoga|stories)([/]|$)/.test(location.pathname))th="dark"');
    expect(layout).toMatch(/<HideOnEmbed><AppearanceInit \/><\/HideOnEmbed>/);
  });
});
