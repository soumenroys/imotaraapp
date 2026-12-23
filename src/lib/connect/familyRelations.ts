// #309 — family relations, shared by the server (family.ts) and the screens.
// No server code here: safe to import from client components.

export const FAMILY_RELATIONS = [
  "son", "daughter", "grandson", "granddaughter",
  "brother", "sister", "father", "mother",
  "uncle", "aunt", "nephew", "niece", "cousin",
  "husband", "wife", "other_relative",
] as const;
export type FamilyRelation = (typeof FAMILY_RELATIONS)[number];

export const RELATION_LABEL: Record<FamilyRelation, string> = {
  son: "Son", daughter: "Daughter", grandson: "Grandson", granddaughter: "Granddaughter",
  brother: "Brother", sister: "Sister", father: "Father", mother: "Mother",
  uncle: "Uncle", aunt: "Aunt", nephew: "Nephew", niece: "Niece", cousin: "Cousin",
  husband: "Husband", wife: "Wife", other_relative: "Relative",
};

export function isFamilyRelation(x: unknown): x is FamilyRelation {
  return typeof x === "string" && (FAMILY_RELATIONS as readonly string[]).includes(x);
}

/** "ABCD2345" ⇒ "ABCD-2345" (easier to read aloud). */
export function formatFamilyCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}
