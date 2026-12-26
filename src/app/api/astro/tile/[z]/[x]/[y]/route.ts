// #334 birthplace map pictures, fetched BY OUR SERVER (owner 26 Dec: "Through our server").
// The visitor's browser only ever talks to imotara.com — OpenStreetMap never sees a visitor's
// IP address or which area they look at. What reaches OpenStreetMap is a tile number from a
// Vercel function, nothing about a person. Map data © OpenStreetMap contributors (credit shown
// on the map itself). OSM tile policy: identify the app, keep their cache headers, cache here.
import { NextRequest, NextResponse } from "next/server";
import { astrologyMode, astroGate } from "@/lib/astro/server";

const MAX_ZOOM = 18;
const UA = "Imotara-birthplace-map/1.0 (+https://www.imotara.com)";

export async function GET(req: NextRequest, ctx: { params: Promise<{ z: string; x: string; y: string }> }) {
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  // Only our own pages may use it — not a free tile mirror for other sites.
  if (req.headers.get("sec-fetch-site") === "cross-site") return new NextResponse(null, { status: 403 });

  const { z: zs, x: xs, y: ys } = await ctx.params;
  const z = Number(zs), x = Number(xs), y = Number(ys.replace(/\.png$/, ""));
  const n = 2 ** z;
  const ok = [z, x, y].every(Number.isInteger) && z >= 0 && z <= MAX_ZOOM && x >= 0 && x < n && y >= 0 && y < n;
  if (!ok) return new NextResponse(null, { status: 400 });

  try {
    const r = await fetch(`https://tile.openstreetmap.org/${z}/${x}/${y}.png`, {
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok || !(r.headers.get("content-type") ?? "").startsWith("image/")) return new NextResponse(null, { status: 502 });
    const body = await r.arrayBuffer();
    // "on": shared cache on our CDN (tiles are public pictures, same for everyone).
    // "internal": the browser keeps them; the CDN must not answer people the switch hides it from.
    const cache = astrologyMode() === "on"
      ? "public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400"
      : "private, max-age=604800";
    return new NextResponse(body, { headers: { "Content-Type": r.headers.get("content-type") ?? "image/png", "Cache-Control": cache } });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}
