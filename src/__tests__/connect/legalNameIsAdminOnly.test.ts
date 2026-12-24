/**
 * Owner 24 Dec 2026: a Connect person gives their real name for verification
 * but chooses the name people see (it may be a nickname). The real name
 * (connect_consultants.legal_name) must never reach users.
 *
 * ⛔ legal_name may appear only in: the sign-up route (writes it), the admin
 * routes and admin page (Imotara team), the sign-up page (the person's own
 * input) and the helper. Any other file under src/app that names it fails.
 */
import { describe, it, expect, afterEach } from "vitest";
import { execSync } from "child_process";
import { legalNameColumn, legalNameEnabled, validateLegalName, normalizeLegalName } from "@/lib/connect/legalName";

const ALLOWED = [
  "src/app/api/connect/consultant/register/route.ts",
  "src/app/api/admin/",
  "src/app/admin/page.tsx",
  "src/app/connect/register/page.tsx",
];

describe("the real name stays with the Imotara team", () => {
  const prev = process.env.NEXT_PUBLIC_CONNECT_LEGAL_NAME;
  afterEach(() => { process.env.NEXT_PUBLIC_CONNECT_LEGAL_NAME = prev; });

  it("no user-facing route or page reads legal_name", () => {
    const hits = execSync(`git grep -l "legal_name" -- src/app || true`, { encoding: "utf8" })
      .split("\n").filter(Boolean)
      .filter(f => !ALLOWED.some(a => f === a || (a.endsWith("/") && f.startsWith(a))));
    expect(hits).toEqual([]);
  });

  it("the admin column is added only when the switch is on (the column exists only after v54)", () => {
    process.env.NEXT_PUBLIC_CONNECT_LEGAL_NAME = "";
    expect(legalNameEnabled()).toBe(false);
    expect(legalNameColumn()).toBe("");
    process.env.NEXT_PUBLIC_CONNECT_LEGAL_NAME = "on";
    expect(legalNameColumn()).toBe(", legal_name");
  });

  it("accepts real names in any script, refuses empty or odd input", () => {
    expect(validateLegalName("Soma Dutta")).toBe("");
    expect(validateLegalName("সোমা দত্ত")).toBe("");
    expect(validateLegalName("अनीता शर्मा")).toBe("");
    expect(validateLegalName("Mary O’Neil-Smith")).toBe("");
    expect(validateLegalName("")).not.toBe("");
    expect(validateLegalName("A")).not.toBe("");
    expect(validateLegalName("<script>")).not.toBe("");
    expect(validateLegalName("x".repeat(101))).not.toBe("");
    expect(normalizeLegalName("  Soma   Dutta ")).toBe("Soma Dutta");
  });
});
