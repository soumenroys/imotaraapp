// src/lib/connect/family.ts
// #309 FAMILY IN CONNECT — owner model 23–24 Dec 2026 (memory:
// decision_family_calls_309_2026_12_23). Tables: docs/sql/connect_v49_family_links.sql
//
// The shape, in one place:
//   • A RELATIVE (e.g. a son) registers through the normal Connect registration
//     (full checks, admin approves). visibility 'family_only' = seen only by
//     linked family; 'public' = also listed under the public role they chose.
//   • The relative names the ELDER by the elder's connection code OR email.
//     The elder Accepts. The elder needs one admin approval (connect_family_elders).
//   • A link is LIVE only when: status 'accepted' AND the relative's Connect
//     profile is 'approved' AND the elder is 'approved'.
//   • One shared balance per link; either side tops up; Imotara family prices.
//   • 13+; a relative under 18 needs a parent's / guardian's consent.

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export { FAMILY_RELATIONS, RELATION_LABEL, isFamilyRelation, type FamilyRelation } from "./familyRelations";
import type { FamilyRelation } from "./familyRelations";

// ── Connection codes ─────────────────────────────────────────────────────────
// 8 characters, no 0/O/1/I (read aloud over the phone without confusion).
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_RE = /^[A-HJ-NP-Z2-9]{8}$/;

export function newFamilyCode(rand: (n: number) => Uint8Array = defaultRandom): string {
  const bytes = rand(8);
  let s = "";
  for (let i = 0; i < 8; i++) s += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return s;
}
function defaultRandom(n: number): Uint8Array {
  const a = new Uint8Array(n);
  globalThis.crypto.getRandomValues(a);
  return a;
}

/** Accepts "abcd-2345", "ABCD 2345" … ⇒ "ABCD2345", or null when it cannot be a code. */
export function normaliseCode(input: string): string | null {
  const c = input.toUpperCase().replace(/[\s-]/g, "");
  return CODE_RE.test(c) ? c : null;
}

export function looksLikeEmail(input: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.trim());
}

export async function getOrCreateCode(db: SupabaseClient, userId: string): Promise<string> {
  const { data } = await db.from("connect_family_codes").select("code").eq("user_id", userId).maybeSingle();
  if (data?.code) return data.code as string;
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newFamilyCode();
    const { error } = await db.from("connect_family_codes").insert({ user_id: userId, code });
    if (!error) return code;
    // unique clash on user_id (a parallel request made one) ⇒ read it back
    const again = await db.from("connect_family_codes").select("code").eq("user_id", userId).maybeSingle();
    if (again.data?.code) return again.data.code as string;
  }
  throw new Error("could not create a connection code");
}

export async function rotateCode(db: SupabaseClient, userId: string): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newFamilyCode();
    const { error } = await db
      .from("connect_family_codes")
      .upsert({ user_id: userId, code, rotated_at: new Date().toISOString() }, { onConflict: "user_id" });
    if (!error) return code;
  }
  throw new Error("could not rotate the connection code");
}

export async function userIdByCode(db: SupabaseClient, code: string): Promise<string | null> {
  const { data } = await db.from("connect_family_codes").select("user_id").eq("code", code).maybeSingle();
  return (data?.user_id as string) ?? null;
}

/**
 * Pages through auth users (the admin API has no lookup by email). Never stops
 * at the first 1,000 (trap 21 Dec: a 1,000-row read that looked complete).
 */
export async function userIdByEmail(db: SupabaseClient, email: string): Promise<string | null> {
  const want = email.trim().toLowerCase();
  for (let page = 1; page <= 100; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data) return null;
    const hit = data.users.find((u) => (u.email ?? "").toLowerCase() === want);
    if (hit) return hit.id;
    if (data.users.length < 1000) return null;
  }
  return null;
}

// ── Liveness ─────────────────────────────────────────────────────────────────

export interface LinkRow {
  id: string;
  elder_id: string;
  relative_id: string;
  relation: FamilyRelation;
  named_by: "code" | "email";
  status: "pending" | "accepted" | "declined" | "removed";
  guardian_consent: boolean;
  family_availability_windows: unknown;
  created_at: string;
  decided_at: string | null;
}

export type LinkState =
  | "waiting_for_elder"        // elder has not accepted yet
  | "waiting_for_approval"     // accepted, but the relative's profile or the elder is not admin-approved yet
  | "live"
  | "declined"
  | "removed";

/** Pure: what a link means right now. Every route and screen uses this, never its own rule. */
export function linkState(
  link: Pick<LinkRow, "status">,
  relativeProfileStatus: string | null,
  elderStatus: string | null,
): LinkState {
  if (link.status === "removed") return "removed";
  if (link.status === "declined") return "declined";
  if (link.status === "pending") return "waiting_for_elder";
  return relativeProfileStatus === "approved" && elderStatus === "approved"
    ? "live"
    : "waiting_for_approval";
}

// ── Family prices (Imotara sets them — owner Q1) ─────────────────────────────

export interface FamilyPrices { chat: number; audio: number; video: number } // paise per minute
export const DEFAULT_FAMILY_PRICES: FamilyPrices = { chat: 50, audio: 150, video: 200 };

export function parseFamilyPrices(v: unknown): FamilyPrices {
  const o = (v ?? {}) as Record<string, unknown>;
  const pick = (k: string, d: number) => {
    const n = Number(o[k]);
    return Number.isFinite(n) && n > 0 && n <= 100_000 ? Math.round(n) : d;
  };
  return {
    chat:  pick("chat_paise_min",  DEFAULT_FAMILY_PRICES.chat),
    audio: pick("audio_paise_min", DEFAULT_FAMILY_PRICES.audio),
    video: pick("video_paise_min", DEFAULT_FAMILY_PRICES.video),
  };
}

export async function getFamilyPrices(db: SupabaseClient): Promise<FamilyPrices> {
  const { data } = await db.from("app_settings").select("value").eq("key", "connect_family_prices").maybeSingle();
  return parseFamilyPrices(data?.value);
}

/** Top-up: any amount, minimum ₹50 (owner Q3). Paise. */
export const MIN_FAMILY_TOPUP_PAISE = 5000;
export const MAX_FAMILY_TOPUP_PAISE = 10_000_000; // ₹1,00,000 — a typo guard, not a policy

// ── Family schedule (owner 24 Dec: a separate schedule for family) ───────────
// Same shape as connect_consultants.availability_windows. null / [] = any time.
const WIN_DAYS = new Set(["monday","tuesday","wednesday","thursday","friday","saturday","sunday"]);
const WIN_MONTHS = new Set(["january","february","march","april","may","june","july","august","september","october","november","december"]);
const WIN_KEYS = new Set(["days","months","start","end","timezone","year"]);
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Pure: an error message, or null when the windows are fine. */
export function familyWindowsError(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (!Array.isArray(v) || v.length > 28 || JSON.stringify(v).length > 8192) return "The schedule is too large.";
  for (const w of v) {
    if (!w || typeof w !== "object" || Array.isArray(w)) return "Each time slot must be an object.";
    const o = w as Record<string, unknown>;
    if (Object.keys(o).some((k) => !WIN_KEYS.has(k))) return "A time slot has an unknown field.";
    if (!Array.isArray(o.days) || o.days.length === 0 || o.days.length > 7 ||
        !o.days.every((d) => typeof d === "string" && WIN_DAYS.has(d.toLowerCase()))) return "Pick at least one day.";
    if (o.months !== undefined && (!Array.isArray(o.months) || o.months.length > 12 ||
        !o.months.every((m) => typeof m === "string" && WIN_MONTHS.has(m.toLowerCase())))) return "Months are not valid.";
    if (typeof o.start !== "string" || !HHMM.test(o.start)) return "Start time must be HH:MM.";
    if (typeof o.end !== "string" || !HHMM.test(o.end)) return "End time must be HH:MM.";
    if (o.timezone !== undefined && (typeof o.timezone !== "string" || o.timezone.length > 64)) return "Time zone is not valid.";
    if (o.year !== undefined && (typeof o.year !== "string" || o.year.length > 16)) return "Year is not valid.";
  }
  return null;
}

// ── Top-up (owner Q3: any amount, min ₹50, into the link's ONE shared balance) ──
export const FAMILY_TOPUP_PURPOSE = "connect_family_topup";

/** Whole rupees ⇒ paise, or null when outside ₹50 … ₹1,00,000. */
export function topUpPaise(rupees: unknown): number | null {
  const n = Number(rupees);
  if (!Number.isFinite(n) || !Number.isInteger(n)) return null;
  const p = n * 100;
  return p >= MIN_FAMILY_TOPUP_PAISE && p <= MAX_FAMILY_TOPUP_PAISE ? p : null;
}

/**
 * Adds a PAID amount to the link's balance — once per payment (SQL v50). Used by
 * the browser check AND the payment webhook; whichever comes second adds nothing.
 */
export async function creditFamilyTopUp(
  db: SupabaseClient,
  a: { linkId: string; userId: string; paise: number; paymentId: string },
): Promise<{ ok: boolean; credited: boolean; balancePaise: number | null }> {
  const { data, error } = await db.rpc("connect_family_credit", {
    p_link_id: a.linkId, p_user_id: a.userId, p_paise: a.paise, p_ref: a.paymentId,
  });
  if (error) {
    console.error("[family/credit]", error.message);
    return { ok: false, credited: false, balancePaise: null };
  }
  const row = (Array.isArray(data) ? data[0] : data) as { ok?: boolean; credited?: boolean; balance_paise?: number } | null;
  return { ok: row?.ok === true, credited: row?.credited === true, balancePaise: row?.balance_paise ?? null };
}
