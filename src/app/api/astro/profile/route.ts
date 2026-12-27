// #334 birth details: read (with the calculated chart), save, delete. Private to the caller.
import { NextRequest, NextResponse } from "next/server";
import { astrologyOn, astroGate, chartPayload, type AstroProfileRow } from "@/lib/astro/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { localToUtc, isValidTimeZone } from "@/lib/astro/time";
import { isTimeWindow, windowMid } from "@/lib/astro/rectify";
import { starsQuota } from "@/lib/astro/quota";
import { isSupportedLanguage } from "@/lib/social/languages";

const MODES = ["exact", "rough", "unknown", "estimated"] as const;
type Mode = (typeof MODES)[number];

const off = () => NextResponse.json({ error: "not found" }, { status: 404 });

export async function GET(req: NextRequest) {
  if (!astrologyOn()) return off();
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  const uid = g.caller?.id;
  if (!uid) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  const [{ data }, quota] = await Promise.all([
    getSupabaseAdmin().from("astro_profiles").select("*").eq("user_id", uid).maybeSingle(),
    starsQuota(uid),
  ]);
  const usage = quota.capped ? { used: quota.used, limit: quota.limit, credits: quota.credits } : null;
  if (!data) return NextResponse.json({ profile: null, chart: null, dashaNow: null, usage });
  return NextResponse.json({ profile: data, ...chartPayload(data as AstroProfileRow), usage });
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
  const row = { user_id: uid, birth_date, birth_time, time_known, time_mode: mode, time_window, lang, place_name, country, lat, lon, tz, updated_at: new Date().toISOString() };
  const db = getSupabaseAdmin();
  const { data: before } = await db.from("astro_profiles").select("birth_date, birth_time, time_known, time_mode, time_window, lat, lon, tz").eq("user_id", uid).maybeSingle();
  const { error } = await db.from("astro_profiles").upsert(row, { onConflict: "user_id" });
  if (error) { console.error("[astro] save failed:", error.code); return NextResponse.json({ error: "Could not save — please try again." }, { status: 500 }); }
  // New birth details ⇒ old readings no longer describe this chart (a language change alone keeps them).
  const same = before && before.birth_date === birth_date && (before.birth_time ?? null)?.slice(0, 5) === (birth_time ?? null)?.slice(0, 5)
    && before.time_known === time_known && (before.time_mode ?? null) === mode && (before.time_window ?? null) === time_window
    && Number(before.lat) === lat && Number(before.lon) === lon && before.tz === tz;
  if (!same) await db.from("astro_readings").delete().eq("user_id", uid);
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
  await db.from("astro_asks").delete().eq("user_id", uid); // round 3: the saved questions + answers go too
  const { error } = await db.from("astro_profiles").delete().eq("user_id", uid);
  if (error) return NextResponse.json({ error: "Could not delete — please try again." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
