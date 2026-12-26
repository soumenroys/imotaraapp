// #334 birthplace search — on our server, nothing sent to a map company.
import { NextRequest, NextResponse } from "next/server";
import { astrologyMode, astrologyOn, astroGate } from "@/lib/astro/server";
import { searchPlaces } from "@/lib/astro/places";

export async function GET(req: NextRequest) {
  if (!astrologyOn()) return NextResponse.json({ error: "not found" }, { status: 404 });
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  const q = (req.nextUrl.searchParams.get("q") ?? "").slice(0, 60);
  return NextResponse.json({ places: searchPlaces(q, 8) }, { headers: { "Cache-Control": astrologyMode() === "on" ? "public, max-age=86400" : "private, no-store" } });
}
