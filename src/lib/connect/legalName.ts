// Owner 24 Dec 2026: anyone joining Connect (doctor, companion, family member)
// gives their REAL name for verification, and chooses the name people see.
// The "name people see" box starts as the real name; they may change it to a
// nickname. The real name is for the Imotara admin only — never in a public
// select, a profile, a call screen or a user-facing mail.
//
// Stored in connect_consultants.legal_name (docs/sql/connect_v54_legal_name.sql).
// Switch: NEXT_PUBLIC_CONNECT_LEGAL_NAME === "on" — turn on only AFTER that SQL
// has run, or the insert fails on the unknown column.

export function legalNameEnabled(): boolean {
  return process.env.NEXT_PUBLIC_CONNECT_LEGAL_NAME === "on";
}

/** Letters of any script, marks, spaces, apostrophes, dots and hyphens; 2–100 characters. */
const LEGAL_NAME_RE = /^[\p{L}\p{M}\s'’.\-]{2,100}$/u;

export function normalizeLegalName(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
}

/** Error text, or "" when fine. */
export function validateLegalName(raw: unknown): string {
  const v = normalizeLegalName(raw);
  if (!v) return "Enter your full name as it appears on your ID.";
  if (!LEGAL_NAME_RE.test(v)) return "Full name may only contain letters, spaces, dots, hyphens and apostrophes (2–100 characters).";
  return "";
}

/** For ADMIN selects only: ", legal_name" when the switch is on (the column exists only after the v54 SQL). */
export function legalNameColumn(): string {
  return legalNameEnabled() ? ", legal_name" : "";
}
