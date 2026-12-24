/**
 * #310 (owner 24 Dec 23:08): a user agrees ONCE to "general health discussion —
 * no diagnosis, no prescription, follow your local doctor", sees a short note
 * before EVERY doctor session, and the ordinary companion list never mixes
 * doctors in (its banner says "peer support only").
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import { DOCTOR_USER_ACK_VERSION, DOCTOR_USER_NOTE, DOCTOR_USER_AGREEMENT, hasCurrentDoctorAck, countryLabel } from "@/lib/connect/doctorUserTerms";

const read = (p: string) => fs.readFileSync(p, "utf8");

describe("doctor agreement for users", () => {
  it("the note says no diagnosis, no prescription, own doctor, emergency", () => {
    expect(DOCTOR_USER_NOTE).toMatch(/not diagnose/);
    expect(DOCTOR_USER_NOTE).toMatch(/prescribe/);
    expect(DOCTOR_USER_NOTE).toMatch(/own doctor/);
    expect(DOCTOR_USER_NOTE).toMatch(/emergency/i);
    expect(DOCTOR_USER_AGREEMENT.join(" ")).toMatch(/another country/);
  });

  it("only the current version counts", () => {
    expect(hasCurrentDoctorAck(null)).toBe(false);
    expect(hasCurrentDoctorAck({})).toBe(false);
    expect(hasCurrentDoctorAck({ connect_doctor_ack: { v: "old", at: "x" } })).toBe(false);
    expect(hasCurrentDoctorAck({ connect_doctor_ack: { v: DOCTOR_USER_ACK_VERSION, at: "x" } })).toBe(true);
  });

  it("the booking route refuses a doctor session without the agreement", () => {
    const src = read("src/app/api/connect/sessions/route.ts");
    expect(src).toMatch(/role_category === DOCTOR_ROLE[\s\S]{0,300}hasCurrentDoctorAck\(/);
    expect(src).toMatch(/doctor_ack_required/);
  });

  it("recording the agreement keeps the account's other flags (e.g. imotara_internal)", () => {
    const src = read("src/app/api/connect/doctor-ack/route.ts");
    expect(src).toMatch(/\.\.\.\(data\.user\.app_metadata \?\? \{\}\)/);
  });

  it("the ordinary list leaves doctors out; they have their own section", () => {
    const src = read("src/app/api/connect/consultants/route.ts");
    expect(src).toMatch(/else\s+query = query\.neq\("role_category", DOCTOR_ROLE\)/);
  });

  it("every doctor booking button on the Connect page goes through the gate", () => {
    const src = read("src/app/connect/page.tsx");
    expect(src).toMatch(/onTalkNow=\{\(id, m\) => isLoggedIn \? throughDoctorGate/);
    expect(src).toMatch(/onRequestMeeting=\{\(id\) => isLoggedIn \? throughDoctorGate/);
  });

  it("country names read naturally", () => {
    expect(countryLabel("IN")).toBe("India");
    expect(countryLabel("xx1")).toBe("");
  });
});
