/**
 * #281, found in the 22 Dec 2026 end-to-end test: the site-wide headers
 * blocked every call (camera=() and no calling hosts in connect-src), so both
 * sides stayed on "Connecting…". Locks: the session page alone gets the
 * camera and the calling hosts; every other page keeps the strict headers;
 * the calling service's telemetry host stays blocked everywhere.
 */
import { describe, it, expect } from "vitest";
import nextConfig from "../../../next.config";

type H = { source: string; headers: { key: string; value: string }[] };
const pick = (list: H[], path: string, key: string) => {
  // later matching entries win, as in Next.js
  let v: string | undefined;
  for (const e of list) {
    const re = new RegExp("^" + e.source.replace("/(.*)", "/.*").replace(/:id\b/, "[^/]+") + "$");
    if (re.test(path)) for (const h of e.headers) if (h.key === key) v = h.value;
  }
  return v ?? "";
};

describe("call page headers", async () => {
  const list = (await (nextConfig as { headers: () => Promise<H[]> }).headers()) as H[];
  const session = "/connect/session/0b2e8ac3-35d6-46ec-8842-f66f7ca41e30";

  it("the session page may use camera and microphone", () => {
    expect(pick(list, session, "Permissions-Policy")).toContain("camera=(self)");
    expect(pick(list, session, "Permissions-Policy")).toContain("microphone=(self)");
  });

  it("the session page may reach the calling service", () => {
    const csp = pick(list, session, "Content-Security-Policy");
    for (const h of ["https://*.skype.com", "wss://*.communication.microsoft.com", "https://*.communication.azure.com", "https://*.teams.microsoft.com"]) {
      expect(csp).toContain(h);
    }
    expect(csp).toContain("frame-ancestors 'none'"); // the rest of the policy is unchanged
  });

  it.each(["/", "/chat", "/connect", "/settings", "/connect/register"])("%s keeps the strict headers", (p) => {
    expect(pick(list, p, "Permissions-Policy")).toContain("camera=()");
    expect(pick(list, p, "Content-Security-Policy")).not.toContain("skype.com");
  });

  it("the calling service's telemetry stays blocked everywhere", () => {
    for (const p of [session, "/"]) expect(pick(list, p, "Content-Security-Policy")).not.toContain("events.data.microsoft.com");
  });
});

describe("arriving by moving inside the site", () => {
  it("a call session page reloads once to get its own headers, before Join", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/app/connect/session/[id]/page.tsx", "utf8");
    expect(src).toContain('performance.getEntriesByType("navigation")');
    expect(src).toMatch(/loadedAt && loadedAt !== window\.location\.pathname\) window\.location\.reload\(\)/);
    expect(src).toMatch(/if \(!isCallMode\(callMode\)\) return;/); // chat sessions never reload
  });
});

describe("the call's video boxes", () => {
  it("are never added or removed by React while the call shows — only hidden", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync("src/components/connect/CallPanel.tsx", "utf8");
    // the boxes the calling library draws into are rendered unconditionally…
    expect(src).not.toMatch(/&&\s*\(\s*<div\s+ref=\{(remote|local)BoxRef\}/);
    expect(src).not.toMatch(/\?\s*\(\s*<div\s+ref=\{(remote|local)BoxRef\}/);
    // …and switched with a class instead
    expect(src).toMatch(/ref=\{remoteBoxRef\}\s*className=\{`[^`]*\$\{mode === "video" && remoteVideo \? "" : "hidden"\}`\}/);
    expect(src).toMatch(/ref=\{localBoxRef\}\s*className=\{`[^`]*"hidden"\}`\}/);
  });
});

/**
 * #309, found in the 24 Dec 2026 platform test: the family call pages had no
 * call headers (and were reached by a move inside the site), so every family
 * audio/video call stayed on "Getting the call ready…" / "Camera or microphone
 * could not be used".
 */
describe("family call pages (#309)", async () => {
  const list = (await (nextConfig as { headers: () => Promise<H[]> }).headers()) as H[];
  const id = "0b2e8ac3-35d6-46ec-8842-f66f7ca41e30";
  it.each([`/connect/family/call/${id}`, `/embed/family/call/${id}`])("%s may use camera + microphone and reach the calling service", (p) => {
    expect(pick(list, p, "Permissions-Policy")).toContain("camera=(self)");
    expect(pick(list, p, "Permissions-Policy")).toContain("microphone=(self)");
    const csp = pick(list, p, "Content-Security-Policy");
    for (const h of ["https://*.skype.com", "wss://*.communication.microsoft.com", "https://*.communication.azure.com"]) expect(csp).toContain(h);
    expect(csp).not.toContain("events.data.microsoft.com");
  });
  it.each(["/connect/family", "/embed/family"])("%s (the list) keeps the strict headers", (p) => {
    expect(pick(list, p, "Permissions-Policy")).toContain("camera=()");
    expect(pick(list, p, "Content-Security-Policy")).not.toContain("skype.com");
  });
  it("a call is opened with a full page load, and the call view reloads once if it was not", async () => {
    const { readFileSync } = await import("node:fs");
    expect(readFileSync("src/components/connect/FamilyTab.tsx", "utf8")).toMatch(/window\.location\.assign\(`\/connect\/family\/call\//);
    expect(readFileSync("src/app/embed/family/page.tsx", "utf8")).toMatch(/window\.location\.assign\(`\/embed\/family\/call\//);
    const v = readFileSync("src/components/connect/FamilyCallView.tsx", "utf8");
    expect(v).toContain('performance.getEntriesByType("navigation")');
    expect(v).toMatch(/if \(!callMode \|\| callMode === "chat"\) return;/);
  });
});
