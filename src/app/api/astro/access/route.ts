// #334 round 4 (owner 26 Dec 2026: "Your stars" in the menu, option A — after Grow): may THIS caller see
// Your stars? Same rule as the page and every astro route (astroGate): off ⇒ 404; "internal" ⇒ only
// flagged internal accounts; "on" ⇒ everyone. The header asks once per sign-in change. Says nothing else.
import { NextRequest, NextResponse } from "next/server";
import { astroGate } from "@/lib/astro/server";

export async function GET(req: NextRequest) {
  const g = await astroGate(req);
  if (!g.ok) return g.res;
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}
