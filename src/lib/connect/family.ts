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
  family_prices?: unknown;
}

export type LinkState =
  | "waiting_for_elder"        // elder has not accepted yet
  | "waiting_for_approval"     // accepted, but the relative's profile or the elder is not admin-approved yet
  | "not_approved"             // #309: Imotara did not approve one side (rejected / deleted) — was shown as "being checked" for ever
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
  const NOT_APPROVED = ["rejected", "deleted", "removed"]; // suspended can be lifted ⇒ stays "being checked"
  if (NOT_APPROVED.includes(relativeProfileStatus ?? "") || NOT_APPROVED.includes(elderStatus ?? "")) return "not_approved";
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

// ── Per-link prices (owner 24 Dec: admin default for all + a rate PER LINK) ────
export type FamilyMode = "chat" | "audio" | "video";
export const FAMILY_MODES: readonly FamilyMode[] = ["chat", "audio", "video"];
export function isFamilyMode(x: unknown): x is FamilyMode {
  return x === "chat" || x === "audio" || x === "video";
}

/** A link's own rate, field by field; a missing or bad field falls back to the default. */
export function effectiveFamilyPrices(defaults: FamilyPrices, linkPrices: unknown): FamilyPrices & { custom: boolean } {
  if (!linkPrices || typeof linkPrices !== "object") return { ...defaults, custom: false };
  const own = parseFamilyPrices({ ...pricesToSetting(defaults), ...(linkPrices as Record<string, unknown>) });
  const custom = own.chat !== defaults.chat || own.audio !== defaults.audio || own.video !== defaults.video;
  return { ...own, custom };
}

export function pricesToSetting(p: FamilyPrices): Record<string, number> {
  return { chat_paise_min: p.chat, audio_paise_min: p.audio, video_paise_min: p.video };
}

/**
 * Admin input in RUPEES per minute (e.g. "0.50") ⇒ paise. Every mode required,
 * ₹0.01 … ₹1,000 per minute. null + message when something is wrong.
 */
export function pricesFromRupees(v: unknown): { prices: FamilyPrices | null; error: string | null } {
  const o = (v ?? {}) as Record<string, unknown>;
  const out: Partial<FamilyPrices> = {};
  for (const m of FAMILY_MODES) {
    const raw = o[m];
    const n = typeof raw === "string" ? Number(raw.trim()) : Number(raw);
    if (raw === "" || raw === null || raw === undefined || !Number.isFinite(n)) return { prices: null, error: `Please enter the ${m} price.` };
    const paise = Math.round(n * 100);
    if (Math.abs(n * 100 - paise) > 1e-6) return { prices: null, error: `The ${m} price can have at most 2 decimals.` };
    if (paise < 1 || paise > 100_000) return { prices: null, error: `The ${m} price must be from ₹0.01 to ₹1,000 per minute.` };
    out[m] = paise;
  }
  return { prices: out as FamilyPrices, error: null };
}

// ── Billing clock (server time only; the browser just says "still here") ─────
/** A tick never bills more than this — a longer silence means someone left. */
export const FAMILY_MAX_TICK_SECONDS = 120;
/** Ticks closer together than this are ignored (two tabs / both people ticking). */
export const FAMILY_MIN_TICK_SECONDS = 20;
/** Unanswered after this ⇒ missed. */
export const FAMILY_RING_SECONDS = 60;

/**
 * Seconds to bill now. `stale` = nobody ticked for longer than FAMILY_MAX_TICK_SECONDS:
 * bill only up to that cap and end the call (never charge for a gap nobody used).
 */
export function familyBillableSeconds(
  lastBilledAt: string | null, startedAt: string | null, nowMs: number,
): { seconds: number; stale: boolean; tooSoon: boolean } {
  const from = Date.parse(lastBilledAt ?? startedAt ?? "");
  if (!Number.isFinite(from)) return { seconds: 0, stale: false, tooSoon: true };
  const gap = Math.floor((nowMs - from) / 1000);
  if (gap < FAMILY_MIN_TICK_SECONDS) return { seconds: 0, stale: false, tooSoon: true };
  if (gap > FAMILY_MAX_TICK_SECONDS) return { seconds: FAMILY_MAX_TICK_SECONDS, stale: true, tooSoon: false };
  return { seconds: gap, stale: false, tooSoon: false };
}

/** Same rounding as connect_family_charge (SQL): ceil(rate × seconds ÷ 60). */
export function familyCost(ratePaiseMin: number, seconds: number): number {
  return Math.ceil((ratePaiseMin * seconds) / 60);
}

/**
 * How many of `wanted` seconds a balance still pays for at this rate (cost never
 * above the balance, same rounding as the SQL). Used when the balance runs out
 * mid-stretch, so the last part-minute is charged instead of free (review 24 Dec).
 */
export function familySecondsCovered(balancePaise: number, ratePaiseMin: number, wanted: number): number {
  if (!(balancePaise > 0) || !(ratePaiseMin > 0) || !(wanted > 0)) return 0;
  let s = Math.min(wanted, Math.floor((balancePaise * 60) / ratePaiseMin));
  while (s > 0 && familyCost(ratePaiseMin, s) > balancePaise) s--;
  return s;
}
