// Your stars: saved people (owner 31 Dec 2026, layout B "Whose chart" list).
// "Me" stays in astro_profiles exactly as before (person = null). Up to MAX_OTHER_PEOPLE more people live in
// astro_people, each with their own readings (astro_people_readings) and questions (astro_asks.person_id).
// Every lookup is scoped to the caller: a person id from someone else's account is simply "not found".
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AstroProfileRow } from "@/lib/astro/server";

/** 10 with "Me" (owner-approved Privacy line: "up to nine" other people). */
export const MAX_OTHER_PEOPLE = 9;
export const MAX_LABEL_CHARS = 40;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A person id from the page, or null for "Me" (anything that is not a uuid counts as "Me"). */
export function personIdOf(v: unknown): string | null {
  const s = String(v ?? "").trim();
  return UUID.test(s) ? s.toLowerCase() : null;
}

/** The name as typed: one line, trimmed, at most 40 characters. Empty ⇒ null. */
export function cleanLabel(v: unknown): string | null {
  const s = String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_LABEL_CHARS).trim();
  return s ? s : null;
}

export type PersonRow = AstroProfileRow & { id: string; label: string };
export type PersonListItem = { id: string; label: string; birth_date: string; birth_time: string | null; time_known: boolean; time_mode: AstroProfileRow["time_mode"] };

/** The chart owner for this request: "Me" (person null) or one of the caller's saved people. */
export async function loadSubject(db: SupabaseClient, uid: string, person: string | null): Promise<AstroProfileRow | null> {
  if (!person) {
    const { data } = await db.from("astro_profiles").select("*").eq("user_id", uid).maybeSingle();
    return (data as AstroProfileRow | null) ?? null;
  }
  const { data } = await db.from("astro_people").select("*").eq("id", person).eq("user_id", uid).maybeSingle();
  return (data as PersonRow | null) ?? null;
}

/** The caller's saved people (not "Me"), oldest first — the order they were added. */
export async function listPeople(db: SupabaseClient, uid: string): Promise<PersonListItem[]> {
  const { data } = await db.from("astro_people")
    .select("id, label, birth_date, birth_time, time_known, time_mode")
    .eq("user_id", uid).order("created_at", { ascending: true }).limit(MAX_OTHER_PEOPLE + 1);
  return (data as PersonListItem[] | null) ?? [];
}
