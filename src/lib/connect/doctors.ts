// src/lib/connect/doctors.ts
// #310 "Talk to a doctor" — ONE place for the doctor rules, read by the browser
// and the server alike. Owner decisions (24 Dec 2026):
//   • VERBAL ONLY: chat / audio / video guidance. No prescriptions, no reports.
//   • Any medical system (allopathic, homeopathic, Ayurvedic, …).
//   • Cross-border allowed (owner 24 Dec 23:08): any user may talk to a doctor
//     from any country, as GENERAL HEALTH DISCUSSION — no diagnosis, no
//     prescription, follow your local doctor. The doctor's licence country is
//     always shown and the user agrees to these limits once.
//   • US + Canada left out on BOTH sides (licences there are per state /
//     province): no doctors licensed there, no doctors shown to users there.
//   • Same platform cut as companions (admin may change it at approval).
// Off (the default) ⇒ nothing changes anywhere: no Doctor option, no doctors
// listed, the API refuses doctor sign-ups. Turn on only after the owner OKs
// the doctor terms (and docs/sql/connect_v53_doctors.sql has run).

export function doctorsEnabled(): boolean {
  return process.env.NEXT_PUBLIC_CONNECT_DOCTORS === "on";
}

export const DOCTOR_ROLE = "doctor";

export const MEDICAL_SYSTEMS = [
  "allopathic",
  "homeopathic",
  "ayurvedic",
  "unani",
  "siddha",
  "naturopathy",
  "other",
] as const;
export type MedicalSystem = (typeof MEDICAL_SYSTEMS)[number];

export const MEDICAL_SYSTEM_LABEL: Record<MedicalSystem, string> = {
  allopathic: "Allopathic (modern medicine)",
  homeopathic: "Homeopathic",
  ayurvedic: "Ayurvedic (Kabiraji)",
  unani: "Unani",
  siddha: "Siddha",
  naturopathy: "Naturopathy",
  other: "Other",
};

/** Countries where a doctor's licence is per state/province — not supported yet. */
export const DOCTOR_EXCLUDED_COUNTRIES = ["US", "CA"] as const;

function normCountry(c: unknown): string {
  return typeof c === "string" ? c.trim().toUpperCase() : "";
}

/** May a doctor licensed in this country join at all? */
export function doctorCountryAllowed(licenceCountry: unknown): boolean {
  const c = normCountry(licenceCountry);
  if (!/^[A-Z]{2}$/.test(c)) return false;
  return !(DOCTOR_EXCLUDED_COUNTRIES as readonly string[]).includes(c);
}

/** May a viewer in this country see doctors at all? Unknown, US or Canada ⇒ no (fail closed). */
export function viewerMaySeeDoctors(viewerCountry: unknown): boolean {
  return doctorCountryAllowed(viewerCountry);
}

/** May this viewer see / book this doctor? Any allowed doctor, for any allowed viewer. */
export function viewerMaySeeDoctor(licenceCountry: unknown, viewerCountry: unknown): boolean {
  return doctorCountryAllowed(licenceCountry) && viewerMaySeeDoctors(viewerCountry);
}

/** Is this a cross-border talk (doctor licensed in another country)? Shown to the user. */
export function isCrossBorder(licenceCountry: unknown, viewerCountry: unknown): boolean {
  const d = normCountry(licenceCountry);
  const v = normCountry(viewerCountry);
  return !!d && !!v && d !== v;
}

export type DoctorFields = {
  medical_system: MedicalSystem;
  qualification: string;
  licence_number: string;
  licensing_authority: string;
  licence_country: string;
};

/** Validate the extra fields a doctor gives at sign-up. Returns an error or the clean fields. */
export function validateDoctorFields(
  body: Record<string, unknown>,
): { ok: true; fields: DoctorFields } | { ok: false; error: string } {
  const system = body.medical_system;
  if (typeof system !== "string" || !(MEDICAL_SYSTEMS as readonly string[]).includes(system)) {
    return { ok: false, error: "Please choose your medical system" };
  }
  const qual = typeof body.qualification === "string" ? body.qualification.trim() : "";
  if (qual.length < 2 || qual.length > 120) {
    return { ok: false, error: "Please enter your medical qualification (e.g. MBBS, BHMS, BAMS)" };
  }
  const num = typeof body.licence_number === "string" ? body.licence_number.trim() : "";
  if (num.length < 2 || num.length > 60) {
    return { ok: false, error: "Please enter your registration / licence number" };
  }
  const auth = typeof body.licensing_authority === "string" ? body.licensing_authority.trim() : "";
  if (auth.length < 2 || auth.length > 160) {
    return { ok: false, error: "Please enter the council or board that registered you" };
  }
  const country = normCountry(body.licence_country);
  if (!/^[A-Z]{2}$/.test(country)) {
    return { ok: false, error: "Please choose the country where you are licensed" };
  }
  if (!doctorCountryAllowed(country)) {
    return { ok: false, error: "Doctors licensed in the US or Canada can't join yet. We'll add them later." };
  }
  if (body.doctor_terms_agreed !== true) {
    return { ok: false, error: "Please agree to the doctor terms (guidance only, no prescriptions)" };
  }
  return {
    ok: true,
    fields: {
      medical_system: system as MedicalSystem,
      qualification: qual,
      licence_number: num,
      licensing_authority: auth,
      licence_country: country,
    },
  };
}

/** The viewer's country from the edge header ("" when unknown). */
export function viewerCountryOf(headers: Headers): string {
  const c = (headers.get("x-vercel-ip-country") ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(c) ? c : "";
}

/**
 * THE doctor visibility rule for every query on connect_consultants that a
 * user reaches (list, profile, booking): switch off, unknown country, or a
 * viewer in the US/Canada ⇒ no doctors; otherwise every approved doctor.
 * Doctors licensed in the US/CA can never exist (sign-up check + DB check).
 */
export function applyDoctorRule<Q extends { neq(column: string, value: string): Q }>(
  query: Q,
  viewerCountry: string,
): Q {
  if (doctorsEnabled() && viewerMaySeeDoctors(viewerCountry)) return query;
  return query.neq("role_category", DOCTOR_ROLE);
}

/** Extra columns to select for doctors — only while the switch is on (they exist only after connect_v53). */
export function doctorColumns(): string {
  return doctorsEnabled() ? ", medical_system, qualification, licence_number, licensing_authority, licence_country" : "";
}

/**
 * Countries a doctor may pick as their licence country (ISO codes; names come
 * from Intl.DisplayNames in the browser). US + Canada deliberately absent.
 */
export const DOCTOR_LICENCE_COUNTRIES: readonly string[] = [
  "IN", "BD", "NP", "LK", "PK", "BT", "MV", "AF",
  "AE", "SA", "QA", "KW", "BH", "OM", "JO", "LB", "IL", "TR", "EG", "MA",
  "GB", "IE", "DE", "FR", "NL", "BE", "LU", "CH", "AT", "IT", "ES", "PT", "SE", "NO", "DK", "FI", "IS",
  "PL", "CZ", "SK", "HU", "RO", "BG", "GR", "HR", "SI", "EE", "LV", "LT", "UA", "RU",
  "SG", "MY", "ID", "TH", "VN", "PH", "MM", "KH", "JP", "KR", "CN", "HK", "TW",
  "AU", "NZ", "FJ",
  "ZA", "KE", "NG", "GH", "ET", "TZ", "UG", "RW", "MU",
  "MX", "BR", "AR", "CL", "CO", "PE", "UY", "TT", "JM",
];

/**
 * Health topics a doctor picks instead of the companions' emotional topics
 * (owner 24 Dec: the forms share what fits; topics differ).
 */
export const DOCTOR_EXPERTISE: readonly string[] = [
  "General Health", "Elder Care", "Women's Health", "Child Health",
  "Diabetes", "Blood Pressure & Heart", "Joint & Back Pain", "Skin & Hair",
  "Digestion", "Sleep", "Nutrition & Lifestyle", "Breathing & Allergies",
];

export type ProfessionalRegistration = {
  qualification: string | null;
  licence_number: string | null;
  licensing_authority: string | null;
  licence_country: string | null;
};

/**
 * OPTIONAL professional registration for counsellors / therapists /
 * psychologists (non-doctors): qualification alone is fine; a registration
 * needs number + body + country together. Empty ⇒ all null.
 */
export function validateProfessionalRegistration(
  body: Record<string, unknown>,
): { ok: true; fields: ProfessionalRegistration } | { ok: false; error: string } {
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const qual = str(body.qualification);
  const num = str(body.licence_number);
  const auth = str(body.licensing_authority);
  const country = normCountry(body.licence_country);
  if (qual && (qual.length < 2 || qual.length > 120)) {
    return { ok: false, error: "Qualification must be 2 to 120 characters" };
  }
  const anyReg = !!(num || auth || country);
  if (anyReg) {
    if (num.length < 2 || num.length > 60) return { ok: false, error: "Please enter your registration number" };
    if (auth.length < 2 || auth.length > 160) return { ok: false, error: "Please enter the body that registered you" };
    if (!/^[A-Z]{2}$/.test(country)) return { ok: false, error: "Please choose the country of your registration" };
  }
  return {
    ok: true,
    fields: {
      qualification: qual || null,
      licence_number: anyReg ? num : null,
      licensing_authority: anyReg ? auth : null,
      licence_country: anyReg ? country : null,
    },
  };
}

/** Registration countries for companions: every doctor country plus the US and Canada. */
export const REGISTRATION_COUNTRIES: readonly string[] = [...DOCTOR_LICENCE_COUNTRIES, ...DOCTOR_EXCLUDED_COUNTRIES];

/**
 * #332 D2b: a doctor must upload the licence / registration certificate (the
 * "eligibility" document). Before, only the form asked for it — the server
 * accepted a doctor sign-up with no document. `userId` ⇒ the file must be the
 * person's own upload (storage path starts with their id).
 */
export function hasLicenceDocument(docs: unknown, userId: string): boolean {
  if (!docs || typeof docs !== "object" || Array.isArray(docs)) return false;
  const e = (docs as Record<string, unknown>).eligibility;
  if (!e || typeof e !== "object") return false;
  const path = (e as { path?: unknown }).path;
  return typeof path === "string" && path.startsWith(`${userId}/`) && path.length > userId.length + 1;
}

export const LICENCE_DOCUMENT_MISSING =
  "Please upload your registration / licence certificate (the eligibility document).";

/**
 * #332 F7: ONE rule on web, app and server — the eligibility proof is required
 * for a public companion (a signed declaration is enough for peer support) and
 * for a doctor (their licence); a family-only sign-up (#309) may skip it.
 */
export function eligibilityRequired(familyOnly: boolean): boolean {
  return !familyOnly;
}

export const ELIGIBILITY_MISSING =
  "Please upload your eligibility proof (a qualification, or a signed declaration for peer support). Go back to the documents step to add it — everything else you entered is kept.";
