// #334 round 3 (owner 26 Dec 2026, approved mock-up): rough birth time + "Help me narrow the time".
// GET  ?date&lat&lon&tz&window → the rising signs possible in that part of the day (shown under the chips).
// POST {date, lat, lon, tz, window, moments[2–5], rising?} → the birth time in the window that fits the
//      life moments best (+ the next best with another rising sign).
// Calculated in code — no model, no cost. Nothing here is stored (the form saves the chosen time).
import { NextRequest, NextResponse } from "next/server";
import { astrologyOn, astroGate } from "@/lib/astro/server";
import { rectify, risingRanges, isLifeEvent, isTimeWindow, type Moment, type TimeWindow } from "@/lib/astro/rectify";
import { SIGNS } from "@/lib/astro/chart";
import { isValidTimeZone } from "@/lib/astro/time";

const noStore = { headers: { "Cache-Control": "private, no-store" } };

function birth(x: { date?: unknown; lat?: unknown; lon?: unknown; tz?: unknown; window?: unknown }) {
  const date = String(x.date ?? ""), lat = Number(x.lat), lon = Number(x.lon), tz = String(x.tz ?? "");
  const w: TimeWindow | "all" = isTimeWindow(x.window) ? x.window : "all";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || !isValidTimeZone(tz)) return null;
  return { date, lat, lon, tz, w };
}

export async function GET(req: NextRequest) {
  if (!astrologyOn()) return NextResponse.json({ error: "not found" }, { status: 404 });
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  const sp = req.nextUrl.searchParams;
  const b = birth({ date: sp.get("date"), lat: sp.get("lat"), lon: sp.get("lon"), tz: sp.get("tz"), window: sp.get("window") });
  if (!b || b.w === "all") return NextResponse.json({ error: "bad request" }, { status: 400 });
  return NextResponse.json({ vedic: risingRanges(b.date, b.w, b.lat, b.lon, b.tz, "vedic"), western: risingRanges(b.date, b.w, b.lat, b.lon, b.tz, "western") }, noStore);
}

export async function POST(req: NextRequest) {
  if (!astrologyOn()) return NextResponse.json({ error: "not found" }, { status: 404 });
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  if (!g.caller) return NextResponse.json({ error: "sign in first" }, { status: 401 });
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "bad request" }, { status: 400 }); }
  const b = birth(body);
  if (!b) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const born = Number(b.date.slice(0, 4)), thisYear = new Date().getUTCFullYear();
  const moments: Moment[] = (Array.isArray(body.moments) ? body.moments : []).slice(0, 5).flatMap((m) => {
    const type = (m as Moment)?.type, year = Number((m as Moment)?.year);
    const month = (m as Moment)?.month == null ? null : Number((m as Moment).month);
    if (!isLifeEvent(type) || !Number.isInteger(year) || year < born || year > thisYear) return [];
    if (month !== null && !(Number.isInteger(month) && month >= 1 && month <= 12)) return [];
    return [{ type, year, month }];
  });
  if (moments.length < 2) return NextResponse.json({ error: "pick at least 2" }, { status: 400 });
  const rising = typeof body.rising === "string" && (SIGNS as readonly string[]).includes(body.rising) ? body.rising : null;
  const r = rectify({ date: b.date, lat: b.lat, lon: b.lon, tz: b.tz }, b.w, moments, rising);
  console.log(`[astro] rectify moments=${moments.length} window=${b.w} rising=${rising ? 1 : 0} found=${r.best ? 1 : 0}`);
  return NextResponse.json(r, noStore);
}
