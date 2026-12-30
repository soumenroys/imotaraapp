// #344 ③ (owner 28 Dec 2026 approved the text; WA ESHB 2225 §5(3)): the published crisis protocol, reachable on
// the website (☰, footer, Help) and in the app, with last calendar year's count of crisis notices.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { previousCalendarYear } from "@/lib/safety/crisisNoticeCount";

vi.mock("@/lib/admin/teamAccounts", () => ({ teamUserIds: async () => new Set(["team-1"]) }));
const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

function fakeDb(rows: { user_id: string | null }[], fail = false) {
    const q: any = {
        select: () => q, eq: () => q, gte: () => q, lt: () => q,
        range: async (a: number, b: number) => (fail ? { data: null, error: { message: "x" } } : { data: rows.slice(a, b + 1), error: null }),
    };
    return { from: () => q } as any;
}

describe("#344 ③ crisis protocol", () => {
    it("previous calendar year", () => {
        expect(previousCalendarYear(new Date("2027-01-01T00:00:00Z"))).toBe(2026);
        expect(previousCalendarYear(new Date("2026-12-28T10:00:00Z"))).toBe(2025);
    });

    it("counts card rows, leaves team/test accounts out, keeps guests without an account; failure ⇒ null", async () => {
        const { crisisNoticesInYear } = await import("@/lib/safety/crisisNoticeCount");
        expect(await crisisNoticesInYear(fakeDb([{ user_id: "a" }, { user_id: "team-1" }, { user_id: null }, { user_id: "a" }]), 2026)).toBe(3);
        expect(await crisisNoticesInYear(fakeDb([], true), 2026)).toBeNull();
    });

    it("the page says what the owner approved (and only what is true)", () => {
        const page = read("src/app/crisis-protocol/page.tsx");
        for (const s of ["Crisis &amp; self-harm protocol", "not</strong> a therapist", "cannot call or send anyone for you",
            "eating disorders", "all 22 languages", "No person reads your messages", "can miss something",
            "crisis help card", "does not contact anyone", "even in a game", "at least every 3 hours",
            "never what you wrote", "removed if you delete your account", "Our own team&apos;s test accounts are left out",
            "social@imotara.com", "export const revalidate = 3600"]) {
            expect([s, page.includes(s)]).toEqual([s, true]);
        }
        expect(page).not.toMatch(/\bAI\b|chatbot|therapy app|evidence-based|CBT|DBT/);
    });

    it("reachable from the website menu, footer, Help page and sitemap", () => {
        expect(read("src/components/SiteHeader.tsx")).toContain('{ href: "/crisis-protocol", label: m.crisis, icon: LifeBuoy }'); // #363: words in 22 languages
        expect(read("src/components/SiteFooter.tsx")).toContain('href: "/crisis-protocol"');
        expect(read("src/content/help/safety-and-crisis.md")).toContain("(/crisis-protocol)");
        expect(read("src/app/sitemap.ts")).toContain("/crisis-protocol");
    });
});
