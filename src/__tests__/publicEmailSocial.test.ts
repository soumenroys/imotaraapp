// Owner 26 Dec 2026: the public email is social@imotara.com everywhere users or search engines read it.
// info@ stays ONLY where the firm's own alerts and platform mail are delivered (a recipient, never shown).
import fs from "fs";
import path from "path";
import { describe, it, expect } from "vitest";

const ROOT = process.cwd();
const walk = (d: string): string[] =>
  fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) return e.name === "__tests__" ? [] : walk(p);
    return /\.(tsx?|md|json|txt)$/.test(e.name) ? [p] : [];
  });

// A recipient line (`to: "info@…"`), and the three internal alert/mailbox settings.
const RECIPIENT = /\bto:\s*"info@imotara\.com"/;
const INTERNAL = ["src/lib/imotara/aiClient.ts", "src/lib/connect/mailer.ts", "src/lib/voice/rules.ts"];

describe("public email is social@", () => {
  it("info@ appears only as an internal recipient", () => {
    const hits: string[] = [];
    for (const f of [...walk(path.join(ROOT, "src")), ...walk(path.join(ROOT, "public"))]) {
      const rel = path.relative(ROOT, f);
      if (INTERNAL.includes(rel)) continue;
      fs.readFileSync(f, "utf8").split("\n").forEach((l, i) => {
        if (l.includes("info@imotara.com") && !RECIPIENT.test(l)) hits.push(`${rel}:${i + 1}`);
      });
    }
    expect(hits).toEqual([]);
  });
});
