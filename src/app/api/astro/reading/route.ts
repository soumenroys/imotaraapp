// #334 a reading for today / this week / this month, Western, Vedic or KP (round 4), in the person's language.
// Cached per (person, period, period key, language, system): at most one paid write each.
import { NextRequest, NextResponse } from "next/server";
import { astrologyOn, astroGate, chartFor, kpFor, systemFacts, type AstroProfileRow } from "@/lib/astro/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { personIdOf, loadSubject } from "@/lib/astro/people";

import { periodKey, writeReading, baseSystem, type Period, type System } from "@/lib/astro/reading";
import { rulingPlanets, kpNow } from "@/lib/astro/kp";
import { breakdownFor } from "@/lib/astro/breakdown";
import { isSupportedLanguage } from "@/lib/social/languages";
import crypto from "crypto";
import { withinPersonDailyCap } from "@/lib/imotara/dailyCaps";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import { extraPrice, canPay, chargeExtra } from "@/lib/imotara/tokenCharge";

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
  if (!["today", "week", "month"].includes(period) || !["western", "vedic", "kp"].includes(system) || !isSupportedLanguage(lang)) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  const db = getSupabaseAdmin();
  const person = personIdOf(sp.get("person")); // saved people (31 Dec 2026): none = "Me"
  const p = await loadSubject(db, uid, person);
  if (!p) return NextResponse.json({ error: "no birth details yet" }, { status: 404 });
  const profile = p as AstroProfileRow;
  const chart = chartFor(profile);
  if (!chart) return NextResponse.json({ error: "Could not make the chart." }, { status: 500 });
  const kp = system === "kp" ? kpFor(profile, chart) : null;
  if (system === "kp" && !kp) return NextResponse.json({ error: "kp needs time", kind: "kpNeedsTime" }, { status: 409 });

  const now = new Date();
  const key = periodKey(period, now, profile.tz);
  const hash = crypto.createHash("sha256")
    // "facts-v2" (26 Dec, point 4): readings written with the richer facts replace older ones once.
    .update(["facts-v2", profile.birth_date, profile.birth_time, profile.time_known, profile.lat, profile.lon, profile.tz, ...(profile.time_window ? [profile.time_mode ?? "", profile.time_window] : [])].join("|"))
    .digest("hex").slice(0, 16);
  const cacheQ = person
    ? db.from("astro_people_readings").select("body, chart_hash").eq("person_id", person)
    : db.from("astro_readings").select("body, chart_hash").eq("user_id", uid);
  const { data: cached } = await cacheQ.eq("period", period).eq("period_key", key).eq("lang", lang).eq("system", system).maybeSingle();
  // "Show the full calculation": calculated fresh each time (no model, no cost).
  const breakdown = breakdownFor(chart, baseSystem(system), now);
  // KP: the cusp/planet tables, significators and the ruling planets (for now, at the birthplace) — calculated.
  const kpPanel = kp ? { cusps: kp.cusps, planets: kp.planets, significators: kp.significators, ayanamsa: kp.ayanamsa, now: kpNow(kp, now), ruling: rulingPlanets(now, profile.lat, profile.lon, profile.tz) } : null;
  if (cached && cached.chart_hash === hash) return NextResponse.json({ reading: cached.body, periodKey: key, cached: true, breakdown, kp: kpPanel });

  // Round 3: a rough / estimated birth time adds a note. Round 4: KP adds its own facts on the Vedic base.
  // #361 Phase 1 step 8: only a NEW (paid) reading is counted; cached ones above are free. The page shows
  // its normal translated "try again later" for any non-OK answer.
  // #361 step 19: tokens on ⇒ a NEW reading for ANOTHER saved person costs 6 tokens, once per reading per
  // period (language + system + chart), for everyone; your own chart stays free. Never spent without asking:
  // the page must send pay=1 (a button showing the price) — otherwise it is told the price and nothing is written.
  const price = person && tokensEnabled() ? await extraPrice(db as never, "starsOtherReading") : 0;
  if (price > 0) {
    const enough = await canPay(db as never, uid, price);
    if (sp.get("pay") !== "1" || enough === false) {
      return NextResponse.json({ error: "needs_tokens", kind: "needsTokens", need: price, enough: enough !== false, periodKey: key, breakdown, kp: kpPanel }, { status: 402 });
    }
  }
  if (!(await withinPersonDailyCap("astroReadingWrite", uid))) {
    return NextResponse.json({ error: "daily_limit", kind: "dailyLimit" }, { status: 429 });
  }
  const facts = systemFacts(profile, chart, system, now, period, false);
  const r = await writeReading(facts, lang, period, system);
  if (!r) return NextResponse.json({ error: "Couldn't write a reading right now — please try again later." }, { status: 503 });
  if (person) {
    await db.from("astro_people_readings").upsert(
      { person_id: person, period, period_key: key, lang, system, chart_hash: hash, body: r.text },
      { onConflict: "person_id,period,period_key,lang,system" },
    );
  } else {
    await db.from("astro_readings").upsert(
      { user_id: uid, period, period_key: key, lang, system, chart_hash: hash, body: r.text },
      { onConflict: "user_id,period,period_key,lang,system" },
    );
  }
  if (price > 0 && person) {
    const o = await chargeExtra(db as never, { userId: uid, extra: "starsOtherReading", ref: `reading:${person}:${period}:${key}:${lang}:${system}:${hash}`, price });
    if (o !== "spent" && o !== "already") console.warn(`[astro] reading not charged (${o ?? "ledger unavailable"}) — reading kept`);
  }
  // Counts only, never the words (owner rule: no reply text in logs).
  console.log(`[astro] reading written person=${person ? 1 : 0} system=${system} period=${period} lang=${lang} in=${r.inputTokens} out=${r.outputTokens} attempts=${r.attempts}`);
  return NextResponse.json({ reading: r.text, periodKey: key, cached: false, breakdown, kp: kpPanel });
}
