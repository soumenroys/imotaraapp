// #334 (owner 26 Dec 2026, approved mock-up "Today's sky"): where the planets are right now, sidereal
// (Lahiri), for the second chart under the birth chart. The same for everyone — nothing about the caller
// is read or stored; behind the same switch as every astro route. Calculated, no cost.
import { NextRequest, NextResponse } from "next/server";
import { astroGate } from "@/lib/astro/server";
import { skyAt } from "@/lib/astro/sky";

export async function GET(req: NextRequest) {
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  const at = new Date();
  return NextResponse.json({ at: at.toISOString(), planets: skyAt(at) }, { headers: { "Cache-Control": "private, max-age=600" } });
}
