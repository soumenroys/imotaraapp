// #360: tells the ☰ menu (web) and later the app whether "Stories" is switched on. No personal data.
import { NextResponse } from "next/server";
import { storiesOn } from "@/lib/stories/switch";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ on: storiesOn() }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
}
