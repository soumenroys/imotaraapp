// #334 round 4 "Life trends" (owner-approved mock-up 26 Dec 2026): career · money · relationships · love (26 Dec) ·
// education · home, 12 months back and 12 ahead, for Western, Vedic or KP — all CALCULATED from the saved
// birth details (lib/astro/trends.ts), no model, no cost, nothing stored. The past months are shown so
// people can see for themselves whether it matched their life.
import { NextRequest, NextResponse } from "next/server";
import { astrologyOn, astroGate, chartFor, kpFor, type AstroProfileRow } from "@/lib/astro/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { personIdOf, loadSubject } from "@/lib/astro/people";

import { trendsFor, type TrendSystem } from "@/lib/astro/trends";

export async function GET(req: NextRequest) {
  if (!astrologyOn()) return NextResponse.json({ error: "not found" }, { status: 404 });
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  const uid = g.caller?.id;
  if (!uid) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  const system = req.nextUrl.searchParams.get("system") as TrendSystem;
  if (!["western", "vedic", "kp"].includes(system)) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const p = await loadSubject(getSupabaseAdmin(), uid, personIdOf(req.nextUrl.searchParams.get("person")));
  if (!p) return NextResponse.json({ error: "no birth details yet" }, { status: 404 });
  const profile = p as AstroProfileRow;
  const chart = chartFor(profile);
  if (!chart) return NextResponse.json({ error: "Could not make the chart." }, { status: 500 });
  const kp = system === "kp" ? kpFor(profile, chart) : null;
  const trends = trendsFor(chart, system, new Date(), kp);
  if (!trends) return NextResponse.json({ error: "kp needs time", kind: "kpNeedsTime" }, { status: 409 });
  // Built from the person's birth details ⇒ private, never shared-cached.
  return NextResponse.json({ trends, roughTime: profile.time_mode === "rough" || profile.time_mode === "estimated" }, { headers: { "Cache-Control": "private, no-store" } });
}
