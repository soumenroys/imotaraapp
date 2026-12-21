// #299 (owner 21 Dec 2026): 46 web invites shown in 60 days, 0 accepted — and a refusal by the
// browser or a failed save left no trace. Both are now counted, anonymously, nothing else.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { FUNNEL_STEPS, parseTallyEvents } from "@/lib/analytics/visitTally";

describe("#299 invite failures are counted", () => {
    it("has the two new steps, and the endpoint accepts them", () => {
        expect(FUNNEL_STEPS.invite_push_refused).toBe(48);
        expect(FUNNEL_STEPS.invite_save_failed).toBe(49);
        expect(FUNNEL_STEPS.rating_asked).toBe(50); // #300, counted by the app
        expect(parseTallyEvents({ events: [{ kind: "funnel", bucket: 48, delta: 1 }, { kind: "funnel", bucket: 49, delta: 1 }] })).toHaveLength(2);
        expect(new Set(Object.values(FUNNEL_STEPS)).size).toBe(Object.keys(FUNNEL_STEPS).length);
    });
    it("the card counts a browser refusal and both kinds of failed save", () => {
        const card = readFileSync("src/components/imotara/CheckInInviteCard.tsx", "utf8");
        expect((card.match(/tallyFunnel\("invite_push_refused"\)/g) ?? []).length).toBe(1);
        expect((card.match(/tallyFunnel\("invite_save_failed"\)/g) ?? []).length).toBe(2);
        // A refusal still retires the card exactly as before.
        expect(card).toMatch(/decide\("declined"\);\s*tallyFunnel\("invite_push_refused"\)/);
    });
});
