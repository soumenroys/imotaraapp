// #334 birth details: read (with the calculated chart), save, delete. Private to the caller.
import { NextRequest, NextResponse } from "next/server";
import { astrologyOn, astroGate, chartPayload, type AstroProfileRow } from "@/lib/astro/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { localToUtc, isValidTimeZone } from "@/lib/astro/time";
import { isTimeWindow, windowMid } from "@/lib/astro/rectify";
import { starsQuota } from "@/lib/astro/quota";
import { isSupportedLanguage } from "@/lib/social/languages";
import { personIdOf, cleanLabel, loadSubject, listPeople, MAX_OTHER_PEOPLE } from "@/lib/astro/people";

const MODES = ["exact", "rough", "unknown", "estimated"] as const;
type Mode = (typeof MODES)[number];

const off = () => NextResponse.json({ error: "not found" }, { status: 404 });

export async function GET(req: NextRequest) {
  if (!astrologyOn()) return off();
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  const uid = g.caller?.id;
  if (!uid) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  // Saved people (owner 31 Dec 2026): ?person=<id> reads one of them; none = "Me". The list comes every time.
  const person = personIdOf(req.nextUrl.searchParams.get("person"));
  const db = getSupabaseAdmin();
  const [data, people, quota] = await Promise.all([loadSubject(db, uid, person), listPeople(db, uid), starsQuota(uid)]);
  const usage = quota.capped ? { used: quota.used, limit: quota.limit, credits: quota.credits } : null;
  // "Me" in the list: just the birth date/time line (the full chart only when "Me" is the one shown).
  const meRow = person ? (await db.from("astro_profiles").select("birth_date, birth_time, time_known").eq("user_id", uid).maybeSingle()).data : data;
  const me = meRow ? { birth_date: meRow.birth_date, birth_time: meRow.birth_time, time_known: meRow.time_known } : null;
  const base = { people, me, person: data ? person : null, maxPeople: MAX_OTHER_PEOPLE };
  if (!data) return NextResponse.json({ profile: null, chart: null, dashaNow: null, usage, ...base, ...(person ? { personMissing: true } : {}) });
  return NextResponse.json({ profile: data, ...chartPayload(data as AstroProfileRow), usage, ...base });
}

export async function PUT(req: NextRequest) {
  if (!astrologyOn()) return off();
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  const uid = g.caller?.id;
  if (!uid) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "bad request" }, { status: 400 }); }
  const birth_date = String(b.birthDate ?? "");
  // Round 3: exact · rough (a part of the day ⇒ its middle) · unknown · estimated (from life moments).
  const mode: Mode = (MODES as readonly string[]).includes(String(b.timeMode)) ? (b.timeMode as Mode) : (b.timeKnown === true ? "exact" : "unknown");
  const time_window = mode === "rough" || mode === "estimated" ? (isTimeWindow(b.timeWindow) ? b.timeWindow : null) : null;
  if (mode === "rough" && !time_window) return NextResponse.json({ error: "Please choose roughly when." }, { status: 400 });
  const time_known = mode !== "unknown";
  const birth_time = mode === "unknown" ? null : mode === "rough" ? windowMid(time_window!) : String(b.birthTime ?? "");
  const langIn = String(b.lang ?? "").trim().toLowerCase();
  const lang = langIn && isSupportedLanguage(langIn) ? langIn : null;
  const place_name = String(b.placeName ?? "").slice(0, 120).trim();
  const country = b.country ? String(b.country).slice(0, 2) : null;
  const lat = Number(b.lat), lon = Number(b.lon);
  const tz = String(b.tz ?? "");
  if (!place_name || !isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || !isValidTimeZone(tz)) {
    return NextResponse.json({ error: "Please choose your place of birth from the list." }, { status: 400 });
  }
  if (!localToUtc(birth_date, time_known ? birth_time! : "12:00", tz)) {
    return NextResponse.json({ error: "Please check the date and time of birth." }, { status: 400 });
  }
  if (Date.parse(birth_date) > Date.now()) return NextResponse.json({ error: "Please check the date of birth." }, { status: 400 });
  const db = getSupabaseAdmin();
  // Saved people: { person: id } edits one of them, { newPerson: true } adds one; neither = "Me" (as before).
  const person = personIdOf(b.person);
  if (person || b.newPerson === true) {
    const label = cleanLabel(b.label);
    const fields = { birth_date, birth_time, time_known, time_mode: mode, time_window, place_name, country, lat, lon, tz, updated_at: new Date().toISOString() };
    if (!person) {
      if (!label) return NextResponse.json({ error: "Please write a name.", kind: "needLabel" }, { status: 400 });
      const { count } = await db.from("astro_people").select("id", { count: "exact", head: true }).eq("user_id", uid);
      if ((count ?? 0) >= MAX_OTHER_PEOPLE) return NextResponse.json({ error: "full", kind: "peopleFull", max: MAX_OTHER_PEOPLE }, { status: 409 });
      const { data: made, error } = await db.from("astro_people").insert({ user_id: uid, label, ...fields }).select("*").single();
      if (error || !made) { console.error("[astro] person add failed:", error?.code); return NextResponse.json({ error: "Could not save — please try again." }, { status: 500 }); }
      return NextResponse.json({ profile: made, person: made.id, ...chartPayload(made as AstroProfileRow) });
    }
    const { data: before } = await db.from("astro_people").select("*").eq("id", person).eq("user_id", uid).maybeSingle();
    if (!before) return NextResponse.json({ error: "not found" }, { status: 404 });
    const { data: saved, error } = await db.from("astro_people").update({ ...fields, ...(label ? { label } : {}) })
      .eq("id", person).eq("user_id", uid).select("*").single();
    if (error || !saved) { console.error("[astro] person save failed:", error?.code); return NextResponse.json({ error: "Could not save — please try again." }, { status: 500 }); }
    if (!sameBirth(before, fields)) await db.from("astro_people_readings").delete().eq("person_id", person);
    return NextResponse.json({ profile: saved, person, ...chartPayload(saved as AstroProfileRow) });
  }
  const row = { user_id: uid, birth_date, birth_time, time_known, time_mode: mode, time_window, lang, place_name, country, lat, lon, tz, updated_at: new Date().toISOString() };
  const { data: before } = await db.from("astro_profiles").select("birth_date, birth_time, time_known, time_mode, time_window, lat, lon, tz").eq("user_id", uid).maybeSingle();
  const { error } = await db.from("astro_profiles").upsert(row, { onConflict: "user_id" });
  if (error) { console.error("[astro] save failed:", error.code); return NextResponse.json({ error: "Could not save — please try again." }, { status: 500 }); }
  // New birth details ⇒ old readings no longer describe this chart (a language change alone keeps them).
  if (!sameBirth(before, row)) await db.from("astro_readings").delete().eq("user_id", uid);
  return NextResponse.json({ profile: row, person: null, ...chartPayload(row as AstroProfileRow) });
}

type BirthBits = { birth_date: string; birth_time: string | null; time_known: boolean; time_mode?: string | null; time_window?: string | null; lat: number; lon: number; tz: string };
function sameBirth(before: BirthBits | null, now: BirthBits): boolean {
  return !!before && before.birth_date === now.birth_date && (before.birth_time ?? null)?.slice(0, 5) === (now.birth_time ?? null)?.slice(0, 5)
    && before.time_known === now.time_known && (before.time_mode ?? null) === (now.time_mode ?? null) && (before.time_window ?? null) === (now.time_window ?? null)
    && Number(before.lat) === Number(now.lat) && Number(before.lon) === Number(now.lon) && before.tz === now.tz;
}

export async function DELETE(req: NextRequest) {
  if (!astrologyOn()) return off();
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  const uid = g.caller?.id;
  if (!uid) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  const db = getSupabaseAdmin();
  // A saved person: their readings and questions go with them (the database cascades from astro_people).
  const person = personIdOf(req.nextUrl.searchParams.get("person"));
  if (person) {
    await db.from("astro_asks").delete().eq("user_id", uid).eq("person_id", person);
    const { error } = await db.from("astro_people").delete().eq("id", person).eq("user_id", uid);
    if (error) return NextResponse.json({ error: "Could not delete — please try again." }, { status: 500 });
    return NextResponse.json({ ok: true });
  }
  // "Me": only my own chart, readings and questions — the saved people stay.
  await db.from("astro_readings").delete().eq("user_id", uid);
  await db.from("astro_asks").delete().eq("user_id", uid).is("person_id", null); // round 3: the saved questions + answers go too
  const { error } = await db.from("astro_profiles").delete().eq("user_id", uid);
  if (error) return NextResponse.json({ error: "Could not delete — please try again." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
