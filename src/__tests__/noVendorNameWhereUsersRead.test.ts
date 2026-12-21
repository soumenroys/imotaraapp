/**
 * 🔴 OWNER 21 Dec 2026: users see Imotara only. No outside company we use behind
 * the scenes is named anywhere a user can read — screens, help, the privacy
 * policy, llms.txt — unless a law or a store rule requires that name.
 *
 * Allowed on purpose (required, or the user picks them): Apple, Google Play,
 * Google Analytics (its terms require the policy to say so), the Google /
 * Microsoft / Apple / LinkedIn sign-in buttons, PayPal (the companion's own
 * payout account). Code identifiers and comments are not read by users.
 *
 * Checked: text between JSX tags and quoted strings that contain a space
 * (sentences), after comments are removed. Admin screens are owner-only.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const VENDORS =
    /\b(Supabase|Azure|Cloud Translation|Google Translate|MyMemory|Razorpay|RazorpayX|Resend|Hostinger|Vercel|Expo|100ms|Sarvam|OpenAI|Gemini|GPT|Bolna|Zadarma)\b/;

const ROOT = path.resolve(__dirname, "..", "..");

function walk(dir: string, out: string[] = []): string[] {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) {
            if (/admin|__tests__|\/api$/.test(p)) continue;
            walk(p, out);
        } else if (/\.(tsx)$/.test(e.name)) out.push(p);
    }
    return out;
}

function stripComments(s: string): string {
    return s
        .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "")
        .replace(/([^:"'`])\/\/.*$/gm, "$1");
}

/** Sentences a person could read: JSX text, and quoted strings with a space. */
function readableBits(src: string): string[] {
    const s = stripComments(src);
    const bits: string[] = [];
    for (const m of s.matchAll(/>([^<>{}]+)</g)) bits.push(m[1]);
    for (const m of s.matchAll(/"([^"\n]*\s[^"\n]*)"/g)) bits.push(m[1]);
    for (const m of s.matchAll(/`([^`\n]*\s[^`\n]*)`/g)) bits.push(m[1]);
    // A "bit" holding code (a mis-paired quote or a `>` from an arrow/generic) is not text.
    return bits.filter((b) => !/console\.|throw |Error\(|[;{}]|=>|\bfunction\b|\bwindow\b/.test(b));
}

describe("no back-end company name where users read (owner 21 Dec 2026)", () => {
    const files = [...walk(path.join(ROOT, "src/app")), ...walk(path.join(ROOT, "src/components"))];

    for (const f of files) {
        const rel = path.relative(ROOT, f);
        it(rel, () => {
            const hits = readableBits(fs.readFileSync(f, "utf8")).filter((b) => VENDORS.test(b));
            expect(hits, `${rel} names a back-end company where users read it`).toEqual([]);
        });
    }

    it("help docs and the help-chat bundle", () => {
        const dir = path.join(ROOT, "src/content/help");
        for (const n of fs.readdirSync(dir)) {
            if (!/\.(md|json)$/.test(n)) continue;
            expect(fs.readFileSync(path.join(dir, n), "utf8"), n).not.toMatch(VENDORS);
        }
    });

    it("llms.txt (read by search and answer engines)", () => {
        for (const n of ["llms.txt", "llms-full.txt"]) {
            const p = path.join(ROOT, "public", n);
            if (fs.existsSync(p)) expect(fs.readFileSync(p, "utf8"), n).not.toMatch(VENDORS);
        }
    });
});
