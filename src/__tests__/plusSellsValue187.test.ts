/**
 * #187 D1 (owner 5 Dec 2026): the Plus card sells what Plus GIVES, value first, in plain words.
 * - It must not lead with a message count ("Unlimited replies" may stay, but not first).
 * - It must not name a provider anywhere a visitor can read on the upgrade page.
 * - It must not list something free users already get (the daily check-in is free).
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const src = fs.readFileSync(path.join(process.cwd(), "src/app/upgrade/page.tsx"), "utf8");
const visible = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

function plusFeatures(): string[] {
    const block = visible.match(/id: "plus",[\s\S]*?features: \[([\s\S]*?)\],/);
    expect(block).toBeTruthy();
    return [...block![1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
}

describe("#187 Plus sells value, not message count", () => {
    it("leads with keeping your conversations, not with a reply count", () => {
        const f = plusFeatures();
        expect(f[0]).toMatch(/conversations/i);
        expect(f[0]).not.toMatch(/repl(y|ies)/i);
        expect(f.indexOf("Unlimited replies")).toBeGreaterThan(2);
    });

    it("lists no free feature (daily check-in is free for everyone)", () => {
        for (const line of plusFeatures()) expect(line).not.toMatch(/check-?in/i);
    });

    it("names no provider in visible upgrade-page text", () => {
        expect(visible).not.toMatch(/\bAzure\b|Cognitive Services|OpenAI|Gemini|\bGPT\b|Claude/);
    });
});
