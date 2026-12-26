// #334 birth details: read (with the calculated chart), save, delete. Private to the caller.
import { NextRequest, NextResponse } from "next/server";
import { astrologyOn, astroGate, chartPayload, type AstroProfileRow } from "@/lib/astro/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { localToUtc, isValidTimeZone } from "@/lib/astro/time";

const off = () => NextResponse.json({ error: "not found" }, { status: 404 });

export async function GET(req: NextRequest) {
  if (!astrologyOn()) return off();
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  const uid = g.caller?.id;
  if (!uid) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  const { data } = await getSupabaseAdmin().from("astro_profiles").select("*").eq("user_id", uid).maybeSingle();
  if (!data) return NextResponse.json({ profile: null, chart: null, dashaNow: null });
  return NextResponse.json({ profile: data, ...chartPayload(data as AstroProfileRow) });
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
  const time_known = b.timeKnown === true;
  const birth_time = time_known ? String(b.birthTime ?? "") : null;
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
  const row = { user_id: uid, birth_date, birth_time, time_known, place_name, country, lat, lon, tz, updated_at: new Date().toISOString() };
  const db = getSupabaseAdmin();
  const { error } = await db.from("astro_profiles").upsert(row, { onConflict: "user_id" });
  if (error) { console.error("[astro] save failed:", error.code); return NextResponse.json({ error: "Could not save — please try again." }, { status: 500 }); }
  // New details ⇒ old readings no longer describe this chart.
  await db.from("astro_readings").delete().eq("user_id", uid);
  return NextResponse.json({ profile: row, ...chartPayload(row as AstroProfileRow) });
}

export async function DELETE(req: NextRequest) {
  if (!astrologyOn()) return off();
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  const uid = g.caller?.id;
  if (!uid) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  const db = getSupabaseAdmin();
  await db.from("astro_readings").delete().eq("user_id", uid);
  const { error } = await db.from("astro_profiles").delete().eq("user_id", uid);
  if (error) return NextResponse.json({ error: "Could not delete — please try again." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
