// Owner 20 Dec 2026: signing in from Settings or the home page goes to the chat; other pages keep
// their place (upgrade purchase resumes, org/connect flows continue).
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { afterSignInTarget } from "@/lib/auth/signInOptions";

describe("afterSignInTarget", () => {
  it("home pages and Settings ⇒ chat", () => {
    for (const p of ["/", "/bn", "/hi", "/bn/", "/settings", "/settings?tab=x", "/settings/", "", null, undefined, "https://x"]) {
      expect(afterSignInTarget(p as string)).toBe("/chat");
    }
  });
  it("every other page keeps its place", () => {
    for (const p of ["/chat", "/upgrade", "/org/new", "/connect", "/history", "/blog/x", "/bnx", "/settingsx", "/tv"]) {
      expect(afterSignInTarget(p)).toBe(p);
    }
  });
  it("the header and Settings use it", () => {
    const header = fs.readFileSync(path.join(__dirname, "../components/SiteHeader.tsx"), "utf8");
    expect(header).toContain("openSignIn(afterSignInTarget(pathname))");
    const settings = fs.readFileSync(path.join(__dirname, "../app/settings/page.tsx"), "utf8");
    expect(settings).not.toContain(': "/settings";');
    expect(settings.match(/: "\/chat"; \/\/ owner 20 Dec/g)?.length).toBe(2);
  });
});
