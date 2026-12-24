// #310 "Talk to a doctor" (owner 24 Dec 2026): verbal only, any medical system,
// cross-border allowed as general discussion (owner 23:08), US + Canada left out
// on both sides, and nothing at all while the switch is off.
import { describe, it, expect, afterEach, vi } from "vitest";
import { readFileSync } from "node:fs";
import {
  applyDoctorRule, doctorColumns, doctorCountryAllowed, doctorsEnabled, isCrossBorder,
  validateDoctorFields, validateProfessionalRegistration, viewerCountryOf, viewerMaySeeDoctor, viewerMaySeeDoctors,
  DOCTOR_EXPERTISE,
} from "@/lib/connect/doctors";

type Call = [string, string, string?];
function fakeQuery() {
  const calls: Call[] = [];
  const q = {
    neq(c: string, v: string) { calls.push(["neq", c, v]); return q; },
  };
  return { q, calls };
}

const good = {
  medical_system: "homeopathic", qualification: "BHMS", licence_number: "WB-12345",
  licensing_authority: "West Bengal Council of Homoeopathic Medicine",
  licence_country: "in", doctor_terms_agreed: true,
};

afterEach(() => vi.unstubAllEnvs());

describe("#310 doctors switch", () => {
  it("is off by default: no doctors in any query, no doctor columns", () => {
    vi.stubEnv("NEXT_PUBLIC_CONNECT_DOCTORS", "");
    expect(doctorsEnabled()).toBe(false);
    const { q, calls } = fakeQuery();
    applyDoctorRule(q, "IN");
    expect(calls).toEqual([["neq", "role_category", "doctor"]]);
    expect(doctorColumns()).toBe("");
  });

  it("when on: every doctor, for a viewer in an allowed country (cross-border OK)", () => {
    vi.stubEnv("NEXT_PUBLIC_CONNECT_DOCTORS", "on");
    const { q, calls } = fakeQuery();
    applyDoctorRule(q, "IN");
    expect(calls).toEqual([]);
    expect(doctorColumns()).toContain("licence_country");
  });

  it("when on: no doctors for viewers in the US or Canada", () => {
    vi.stubEnv("NEXT_PUBLIC_CONNECT_DOCTORS", "on");
    for (const c of ["US", "CA"]) {
      const { q, calls } = fakeQuery();
      applyDoctorRule(q, c);
      expect(calls).toEqual([["neq", "role_category", "doctor"]]);
    }
  });

  it("when on but the viewer's country is unknown: no doctors (fail closed)", () => {
    vi.stubEnv("NEXT_PUBLIC_CONNECT_DOCTORS", "on");
    const { q, calls } = fakeQuery();
    applyDoctorRule(q, "");
    expect(calls).toEqual([["neq", "role_category", "doctor"]]);
  });

  it("never lets a header value inject a filter", () => {
    const h = new Headers({ "x-vercel-ip-country": "IN),status.eq.pending" });
    expect(viewerCountryOf(h)).toBe("");
    expect(viewerCountryOf(new Headers({ "x-vercel-ip-country": "bd" }))).toBe("BD");
  });
});

describe("#310 who may see a doctor", () => {
  it("cross-border allowed, and marked as such", () => {
    expect(viewerMaySeeDoctor("IN", "IN")).toBe(true);
    expect(viewerMaySeeDoctor("IN", "BD")).toBe(true);
    expect(viewerMaySeeDoctor("IN", "")).toBe(false);
    expect(isCrossBorder("IN", "BD")).toBe(true);
    expect(isCrossBorder("IN", "in")).toBe(false);
  });
  it("US and Canada are not supported yet", () => {
    expect(doctorCountryAllowed("US")).toBe(false);
    expect(doctorCountryAllowed("ca")).toBe(false);
    expect(doctorCountryAllowed("GB")).toBe(true);
    expect(viewerMaySeeDoctor("US", "US")).toBe(false);
    expect(viewerMaySeeDoctor("IN", "US")).toBe(false);
    expect(viewerMaySeeDoctors("CA")).toBe(false);
    expect(viewerMaySeeDoctors("GB")).toBe(true);
  });
});

describe("#310 doctor sign-up fields", () => {
  it("accepts every medical system, cleans the country", () => {
    for (const sys of ["allopathic", "homeopathic", "ayurvedic", "unani", "siddha", "naturopathy", "other"]) {
      const v = validateDoctorFields({ ...good, medical_system: sys });
      expect(v.ok).toBe(true);
      if (v.ok) expect(v.fields.licence_country).toBe("IN");
    }
  });
  it("refuses missing licence details, US/Canada, and no agreement to 'guidance only'", () => {
    expect(validateDoctorFields({ ...good, medical_system: "surgery" }).ok).toBe(false);
    expect(validateDoctorFields({ ...good, qualification: "" }).ok).toBe(false);
    expect(validateDoctorFields({ ...good, licence_number: " " }).ok).toBe(false);
    expect(validateDoctorFields({ ...good, licensing_authority: "" }).ok).toBe(false);
    expect(validateDoctorFields({ ...good, licence_country: "US" }).ok).toBe(false);
    expect(validateDoctorFields({ ...good, licence_country: "India" }).ok).toBe(false);
    expect(validateDoctorFields({ ...good, doctor_terms_agreed: false }).ok).toBe(false);
  });
});

describe("#310 every user-facing companion query applies the doctor rule", () => {
  const files = [
    "src/app/api/connect/consultants/route.ts",
    "src/app/api/connect/consultants/[id]/route.ts",
    "src/app/api/connect/sessions/route.ts",
  ];
  for (const f of files) {
    it(f, () => {
      const src = readFileSync(f, "utf8");
      expect(src).toContain("applyDoctorRule(");
    });
  }
  it("the directory asks for doctor columns only through doctorColumns()", () => {
    const src = readFileSync("src/app/api/connect/consultants/route.ts", "utf8");
    // one string literal on one line (a select list), not code that reads the field
    expect(src).not.toMatch(/"[^"\n]*licence_country[^"\n]*"/);
  });
});

describe("#310 shared forms (owner 24 Dec): optional registration for counsellors/therapists", () => {
  it("empty is fine and stores nothing", () => {
    const r = validateProfessionalRegistration({});
    expect(r).toEqual({ ok: true, fields: { qualification: null, licence_number: null, licensing_authority: null, licence_country: null } });
  });
  it("qualification alone is fine", () => {
    const r = validateProfessionalRegistration({ qualification: "M.Phil Clinical Psychology" });
    expect(r.ok && r.fields.qualification).toBe("M.Phil Clinical Psychology");
  });
  it("a registration needs number + body + country together (US allowed for companions)", () => {
    expect(validateProfessionalRegistration({ licence_number: "A123" }).ok).toBe(false);
    expect(validateProfessionalRegistration({ licence_number: "A123", licensing_authority: "RCI" }).ok).toBe(false);
    const r = validateProfessionalRegistration({ licence_number: "A123", licensing_authority: "RCI", licence_country: "us" });
    expect(r.ok && r.fields.licence_country).toBe("US");
  });
  it("doctors get health topics, not the companions' emotional topics", () => {
    expect(DOCTOR_EXPERTISE).toContain("General Health");
    expect(DOCTOR_EXPERTISE).not.toContain("Loneliness");
  });
});
