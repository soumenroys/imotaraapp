/**
 * Found in the #281 end-to-end test, 22 Dec 2026: since the 16 Oct 2026
 * disclosure fix (docs/sql/connect_consultants_column_disclosure_fix.sql) the
 * browser may not read connect_consultants at all. The session page still
 * embedded connect_consultants(...) in a browser query, so the whole read
 * failed and BOTH sides of every session saw "Session not found".
 * Locks: no browser page or component touches that table directly; the
 * session page loads through the server route.
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { if (p !== join("src", "app", "api")) walk(p, out); }
    else if (/\.(tsx?|jsx?)$/.test(name)) out.push(p);
  }
  return out;
}

describe("the browser never reads the companion table", () => {
  const files = [...walk(join("src", "app")), ...walk(join("src", "components"))]
    .filter((f) => readFileSync(f, "utf8").includes('"use client"'));

  it("finds the browser files to check", () => {
    expect(files.length).toBeGreaterThan(20);
    expect(files).toContain(join("src", "app", "connect", "session", "[id]", "page.tsx"));
  });

  it.each(files)("%s has no direct read of connect_consultants", (f) => {
    const src = readFileSync(f, "utf8");
    expect(src).not.toMatch(/from\(\s*["']connect_consultants["']\s*\)/);
    expect(src).not.toMatch(/connect_consultants\s*\(/);
  });

  it("the session page loads through the server route", () => {
    const src = readFileSync(join("src", "app", "connect", "session", "[id]", "page.tsx"), "utf8");
    expect(src).toContain("fetch(`/api/connect/sessions/${sessionId}`");
  });

  it("the server route returns what the page shows", () => {
    const src = readFileSync(join("src", "app", "api", "connect", "sessions", "[id]", "route.ts"), "utf8");
    for (const col of ["user_timezone", "consultant_timezone", "translation_enabled", "connect_consultants(display_name"]) {
      expect(src).toContain(col);
    }
  });
});
