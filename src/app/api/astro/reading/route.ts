// #334 a reading for today / this week / this month, Western or Vedic, in the person's language.
// Cached per (person, period, period key, language, system): at most one paid write each.
import { NextRequest, NextResponse } from "next/server";
import * as A from "astronomy-engine";
import { astrologyOn, astroGate, chartFor, timeNote, type AstroProfileRow } from "@/lib/astro/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { factsFor, periodKey, writeReading, type Period, type System } from "@/lib/astro/reading";
import { lahiri } from "@/lib/astro/chart";
import { breakdownFor } from "@/lib/astro/breakdown";
import { deepFacts } from "@/lib/astro/deepFacts";
import { isSupportedLanguage } from "@/lib/social/languages";
import crypto from "crypto";

export async function GET(req: NextRequest) {
  if (!astrologyOn()) return NextResponse.json({ error: "not found" }, { status: 404 });
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  const uid = g.caller?.id;
  if (!uid) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  const sp = req.nextUrl.searchParams;
  const period = sp.get("period") as Period;
  const system = sp.get("system") as System;
  const lang = sp.get("lang") ?? "en";
  if (!["today", "week", "month"].includes(period) || !["western", "vedic"].includes(system) || !isSupportedLanguage(lang)) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  const db = getSupabaseAdmin();
  const { data: p } = await db.from("astro_profiles").select("*").eq("user_id", uid).maybeSingle();
  if (!p) return NextResponse.json({ error: "no birth details yet" }, { status: 404 });
  const profile = p as AstroProfileRow;
  const chart = chartFor(profile);
  if (!chart) return NextResponse.json({ error: "Could not make the chart." }, { status: 500 });

  const now = new Date();
  const key = periodKey(period, now, profile.tz);
  const hash = crypto.createHash("sha256")
    // "facts-v2" (26 Dec, point 4): readings written with the richer facts replace older ones once.
    .update(["facts-v2", profile.birth_date, profile.birth_time, profile.time_known, profile.lat, profile.lon, profile.tz, ...(profile.time_window ? [profile.time_mode ?? "", profile.time_window] : [])].join("|"))
    .digest("hex").slice(0, 16);
  const { data: cached } = await db.from("astro_readings").select("body, chart_hash")
    .eq("user_id", uid).eq("period", period).eq("period_key", key).eq("lang", lang).eq("system", system).maybeSingle();
  // "Show the full calculation": calculated fresh each time (no model, no cost).
  const breakdown = breakdownFor(chart, system, now);
  if (cached && cached.chart_hash === hash) return NextResponse.json({ reading: cached.body, periodKey: key, cached: true, breakdown });

  const note = timeNote(profile, system); // round 3: rough / estimated birth time ⇒ don't lean on the lagna degree
  const facts = `${factsFor(chart, system, now, lahiri(A.MakeTime(now)))}\n${deepFacts(chart, system, now, period)}${note ? `\n${note}` : ""}`;
  const r = await writeReading(facts, lang, period, system);
  if (!r) return NextResponse.json({ error: "Couldn't write a reading right now — please try again later." }, { status: 503 });
  await db.from("astro_readings").upsert(
    { user_id: uid, period, period_key: key, lang, system, chart_hash: hash, body: r.text },
    { onConflict: "user_id,period,period_key,lang,system" },
  );
  // Counts only, never the words (owner rule: no reply text in logs).
  console.log(`[astro] reading written system=${system} period=${period} lang=${lang} in=${r.inputTokens} out=${r.outputTokens} attempts=${r.attempts}`);
  return NextResponse.json({ reading: r.text, periodKey: key, cached: false, breakdown });
}
