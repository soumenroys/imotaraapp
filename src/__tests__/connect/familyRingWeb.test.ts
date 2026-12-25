/**
 * Web site-wide family ring (owner 25 Dec 2026): a family call rings on every
 * page, not only on the Family tab.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { familyRingText, ringHiddenOn, isFamilyTabOpen, setFamilyTabOpen, RING_POLL_MS, RING_RECHECK_FAMILY_MS } from "@/lib/connect/familyRingState";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const RING = read("src/components/connect/FamilyRing.tsx");

describe("web family ring", () => {
  it("is mounted for every page, outside the in-app (embed) pages", () => {
    const layout = read("src/app/layout.tsx");
    const i = layout.indexOf("<FamilyRing />");
    expect(i).toBeGreaterThan(0);
    // inside the HideOnEmbed block that holds the sign-in panel
    expect(layout.lastIndexOf("<HideOnEmbed>", i)).toBeGreaterThan(layout.lastIndexOf("</HideOnEmbed>", i));
  });

  it("never shows on the call page or embedded pages", () => {
    expect(ringHiddenOn("/embed/family")).toBe(true);
    expect(ringHiddenOn("/connect/family/call/abc")).toBe(true);
    expect(ringHiddenOn("/chat")).toBe(false);
    expect(ringHiddenOn("/connect")).toBe(false);
  });

  it("stays quiet while the Family tab shows the call itself", () => {
    expect(read("src/components/connect/FamilyTab.tsx")).toMatch(/setFamilyTabOpen\(true\); return \(\) => setFamilyTabOpen\(false\)/);
    setFamilyTabOpen(true); expect(isFamilyTabOpen()).toBe(true);
    setFamilyTabOpen(false); expect(isFamilyTabOpen()).toBe(false);
    expect(RING).toMatch(/!isFamilyTabOpen\(\)/);
  });

  it("guests and people without family send no repeated checks", () => {
    expect(RING).toMatch(/u && !u\.is_anonymous \? u\.id : null/);
    expect(RING).toMatch(/if \(known && !known\.has && !askFamily\) \{ setCall\(null\); return; \}/);
    expect(RING).toMatch(/document\.visibilityState !== "visible"\) return/);
    expect(RING_POLL_MS).toBe(15_000);
    expect(RING_RECHECK_FAMILY_MS).toBe(600_000);
  });

  it("the card goes away when the call stops ringing; Answer opens the call page with a full load", () => {
    expect(RING).toMatch(/c\.incoming && c\.status === "ringing"/);
    expect(RING).toMatch(/window\.location\.assign\(`\/connect\/family\/call\/\$\{call\.id\}`\)/);
  });

  it("the words match the app and name the caller when known", () => {
    expect(familyRingText("Asha", "video")).toBe("Asha wants to talk (video call).");
    expect(familyRingText(undefined, "chat")).toBe("Your family member wants to talk (chat).");
    expect(RING).not.toMatch(/\bAI\b|chatbot/);
  });
});
