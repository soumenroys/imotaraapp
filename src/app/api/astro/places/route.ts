// #334 birthplace search — on our server, nothing sent to a map company.
// ?q=… → matching places · ?lat=…&lon=… → the nearest town to a map pin (name + time zone).
import { NextRequest, NextResponse } from "next/server";
import { astrologyMode, astrologyOn, astroGate } from "@/lib/astro/server";
import { searchPlaces, nearestPlace } from "@/lib/astro/places";

export async function GET(req: NextRequest) {
  if (!astrologyOn()) return NextResponse.json({ error: "not found" }, { status: 404 });
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  const sp = req.nextUrl.searchParams;
  // The pin is the person's birthplace — never cached anywhere.
  if (sp.has("lat") || sp.has("lon")) {
    const place = nearestPlace(Number(sp.get("lat")), Number(sp.get("lon")));
    return NextResponse.json({ place }, { headers: { "Cache-Control": "private, no-store" } });
  }
  const q = (sp.get("q") ?? "").slice(0, 60);
  return NextResponse.json({ places: searchPlaces(q, 8) }, { headers: { "Cache-Control": astrologyMode() === "on" ? "public, max-age=86400" : "private, no-store" } });
}
