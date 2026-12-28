// Owner 21 Dec 2026 (option A): the website's ··· menu (and the phone drawer) in small groups —
// you first, then Help, Share & join, About Imotara, legal; Admin last and faint. No item lost.
import { describe, it, expect } from "vitest";
import { buildMoreSections } from "@/components/SiteHeader";

const labels = (s: ReturnType<typeof buildMoreSections>) =>
  s.map((sec) => ({ heading: sec.heading ?? null, items: sec.items.map((i) => i.label) }));

describe("··· menu order (owner 21 Dec, option A)", () => {
  it("the groups in order, every row with an icon (#354)", () => {
    const s = buildMoreSections({ orgHref: null, shareLabel: "Share Imotara" });
    expect(labels(s)).toEqual([
      { heading: null, items: ["Settings"] },
      { heading: "Help", items: ["Tutorial", "Help", "Crisis & safety protocol"] }, // #344 ③ (28 Dec)
      { heading: "Share & join", items: ["Share Imotara", "Join as Wellness Companion"] },
      { heading: "About Imotara", items: ["About", "Blog", "Careers"] },
      { heading: null, items: ["Privacy", "Terms", "Admin"] },
    ]);
    for (const i of s.flatMap((sec) => sec.items)) expect(i.icon).toBeTruthy();
  });

  it("org member: Organisation above Settings", () => {
    const s = buildMoreSections({ orgHref: "/org/dashboard", shareLabel: "Share" });
    expect(s[0].items.map((i) => i.label)).toEqual(["Organisation", "Settings"]);
  });

  it("keeps every page the old menu had", () => {
    const hrefs = buildMoreSections({ orgHref: null, shareLabel: "x" })
      .flatMap((sec) => sec.items)
      .flatMap((i) => ("href" in i ? [i.href] : []));
    for (const h of ["/connect/register", "/settings", "/tutorial", "/help", "/blog", "/about", "/careers", "/privacy", "/terms", "/admin"]) {
      expect(hrefs).toContain(h);
    }
  });

  it("Admin is the last item and shown faint", () => {
    const last = buildMoreSections({ orgHref: null, shareLabel: "x" }).at(-1)!.items.at(-1)!;
    expect(last).toMatchObject({ href: "/admin", faint: true });
  });
});
