// src/lib/connect/ageGate.ts
// #309 ⑧ Connect age rules (owner 24 Dec 2026):
//   • Public Connect (booking a companion, registering as a public companion) = 18+.
//   • Family in Connect = 13+; 13–17 needs a parent's / guardian's OK (= /terms).
//   • Under 13: no Connect at all.
// The answer comes from the age the person gave in Settings, synced to
// user_metadata by /api/connect/user/age-gate:
//   connect_age_restricted (boolean, since 2026) · connect_age_range ("under_13" | "13_17", #309 ⑧).
// No age given ⇒ treated as an adult (owner 23 Dec: #315 "ask everyone" is skipped for now).
// A restricted flag WITHOUT a range (set before #309 ⑧) ⇒ "minor": family with consent, never public.

export type ConnectAge = "under_13" | "minor" | "adult";

/** The age ranges we keep on the server — nothing about adults is stored. */
export const STORED_AGE_RANGES = ["under_13", "13_17"] as const;
export type StoredAgeRange = (typeof STORED_AGE_RANGES)[number];

export function storedAgeRange(x: unknown): StoredAgeRange | null {
  return (STORED_AGE_RANGES as readonly unknown[]).includes(x) ? (x as StoredAgeRange) : null;
}

export function connectAgeOf(meta: Record<string, unknown> | null | undefined): ConnectAge {
  if (meta?.connect_age_range === "under_13") return "under_13";
  if (meta?.connect_age_restricted === true || meta?.connect_age_range === "13_17") return "minor";
  return "adult";
}

export const UNDER_13_MESSAGE = "Imotara Connect is for people aged 13 and older.";
export const PUBLIC_ADULTS_MESSAGE = "Talking with the public in Imotara Connect is for people aged 18 and older. You can still use Family with a parent's or guardian's OK.";
