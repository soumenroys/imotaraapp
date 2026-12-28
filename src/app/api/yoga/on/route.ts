// #358: tells the ☰ menu (web) and the app whether "Yoga & mudras" is switched on. No personal data.
import { NextResponse } from "next/server";
import { yogaOn } from "@/lib/yoga/switch";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ on: yogaOn() }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
}
