// #310 doctors — what a USER agrees to before talking to a doctor on Connect.
// Owner 24 Dec 2026 (23:08): cross-border talk allowed with limits — general
// health discussion only, no diagnosis, no prescription, follow your local
// doctor; the user agrees ONCE; a short note before EVERY doctor session.
//
// The agreement is stored on the account (auth app_metadata.connect_doctor_ack
// = { v, at }) by /api/connect/doctor-ack, and the booking route refuses a
// doctor session without the current version — the screen alone is not enough.
// Bump DOCTOR_USER_ACK_VERSION when the agreement text changes: everyone agrees again.

export const DOCTOR_USER_ACK_VERSION = "2026-12-24";

/** Shown before EVERY doctor session (short). */
export const DOCTOR_USER_NOTE =
  "This is a general health discussion by chat, audio or video. The doctor will not diagnose you, prescribe medicine or write reports. Follow your own doctor for treatment. In an emergency, call your local emergency number.";

/** Shown once (and again after a version bump), each with the checkbox. */
export const DOCTOR_USER_AGREEMENT: readonly string[] = [
  "I understand this is general health guidance only — no diagnosis, no prescription, no medical reports.",
  "The doctor may be licensed in another country. I will follow my own local doctor for any treatment or medicine.",
  "This is not for emergencies. In an emergency I will call my local emergency number or go to the nearest hospital.",
  "Imotara is not a healthcare provider. The doctor is responsible for what they say in the session.",
];

export type DoctorAck = { v: string; at: string };

export function hasCurrentDoctorAck(appMetadata: unknown): boolean {
  if (!appMetadata || typeof appMetadata !== "object") return false;
  const ack = (appMetadata as Record<string, unknown>).connect_doctor_ack as Partial<DoctorAck> | undefined;
  return !!ack && ack.v === DOCTOR_USER_ACK_VERSION;
}

/** "Licensed in India" etc. (server and browser). */
export function countryLabel(code: unknown): string {
  const c = typeof code === "string" ? code.toUpperCase() : "";
  if (!/^[A-Z]{2}$/.test(c)) return "";
  try { return new Intl.DisplayNames(["en"], { type: "region" }).of(c) ?? c; } catch { return c; }
}
