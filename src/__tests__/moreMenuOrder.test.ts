// Owner 21 Dec 2026 (option A) → #363 owner 31 Dec 2026 (menu design A): the ☰ menu in small groups —
// Explore tiles on top (in SiteHeader), then Your space · Help & safety · More · legal; Admin last and faint.
// No page lost. Every word follows the one Imotara language (menuStrings).
import { describe, it, expect } from "vitest";
import { buildMoreSections } from "@/components/SiteHeader";
import { menuStrings } from "@/lib/imotara/menuStrings";

const labels = (s: ReturnType<typeof buildMoreSections>) =>
  s.map((sec) => ({ heading: sec.heading ?? null, items: sec.items.map((i) => i.label) }));

describe("☰ menu order (#363 design A)", () => {
  it("the groups in order, every row with an icon (#354)", () => {
    const s = buildMoreSections({ orgHref: null, shareLabel: "Share Imotara" });
    expect(labels(s)).toEqual([
      { heading: "Your space", items: ["Home", "How I feel", "Daily reflection", "History", "Settings"] },
      { heading: "Help & safety", items: ["Help", "Tutorial", "Crisis & safety protocol"] }, // #344 ③ (28 Dec)
      { heading: "More", items: ["Share Imotara", "Join as Wellness Companion", "About", "Blog", "Videos", "Careers"] },
      { heading: null, items: ["Privacy", "Terms", "Admin"] },
    ]);
    for (const i of s.flatMap((sec) => sec.items)) expect(i.icon).toBeTruthy();
  });

  it("org member: Organisation just above Settings", () => {
    const s = buildMoreSections({ orgHref: "/org/dashboard", shareLabel: "Share" });
    expect(s[0].items.map((i) => i.label).slice(-2)).toEqual(["Organisation", "Settings"]);
  });

  it("keeps every page the old menu had", () => {
    const hrefs = buildMoreSections({ orgHref: null, shareLabel: "x" })
      .flatMap((sec) => sec.items)
      .flatMap((i) => ("href" in i ? [i.href] : []));
    for (const h of ["/", "/history", "/feel", "/grow", "/connect/register", "/settings", "/tutorial", "/help", "/crisis-protocol", "/blog", "/blog/videos", "/about", "/careers", "/privacy", "/terms", "/admin"]) {
      expect(hrefs).toContain(h);
    }
  });

  it("Admin is the last item and shown faint", () => {
    const last = buildMoreSections({ orgHref: null, shareLabel: "x" }).at(-1)!.items.at(-1)!;
    expect(last).toMatchObject({ href: "/admin", faint: true });
  });

  it("speaks the chosen language (Bengali example)", () => {
    const s = buildMoreSections({ orgHref: null, shareLabel: "x", m: menuStrings("bn") });
    expect(s[0].heading).toBe("তোমার জায়গা");
    expect(s[1].items.map((i) => i.label)).toContain("সংকট ও নিরাপত্তা নিয়ম");
  });
  it("#361 step 24: Tokens row only while tokens are on, after History", () => {
    const off = buildMoreSections({ orgHref: null, shareLabel: "x" }).flatMap((x) => x.items).map((i) => ("href" in i ? i.href : ""));
    expect(off).not.toContain("/tokens");
    const on = buildMoreSections({ orgHref: null, shareLabel: "x", tokens: true })[0].items.map((i) => ("href" in i ? i.href : ""));
    expect(on.indexOf("/tokens")).toBe(on.indexOf("/history") + 1);
  });
});
