import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

// #356 (owner 28 Dec 2026, mock-up B): the first welcome screen is compact so Continue shows without
// scrolling on small phones — but EVERY line stays ("each line was written deliberately").
// Spacing only + 💛 beside the title; the software line follows the disclaimer in the same paragraph.
const GATE = fs.readFileSync(path.join(__dirname, "..", "components", "legal", "ConsentGate.tsx"), "utf8");

describe("#356 compact welcome keeps every line", () => {
    it("still shows heart, title, warm line, companion line, disclaimer, software line, help card, terms, Continue", () => {
        for (const bit of ["💛", "{copy.title}", "{copy.warm}", "{different.welcome}", "{copy.body}", "{copy.software}",
            "{copy.emergencyLead}", "copy.agree", "{copy.termsLabel}", "{copy.privacyLabel}", "{copy.cta}"]) {
            expect([bit, GATE.includes(bit)]).toEqual([bit, true]);
        }
    });

    it("the software line sits right after the disclaimer, inside the same paragraph", () => {
        const para = GATE.slice(GATE.indexOf("{copy.body}"), GATE.indexOf("</p>", GATE.indexOf("{copy.body}")));
        expect(para).toContain("{copy.software}");
        expect(para).not.toMatch(/<p[\s>]/); // no new paragraph between them
    });

    it("the 💛 sits beside the title (no separate halo block above it)", () => {
        expect(GATE).toMatch(/💛<\/span>\s*\{copy\.title\}/);
    });
});
