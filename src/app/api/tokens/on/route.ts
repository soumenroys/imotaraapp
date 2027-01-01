// #361 step 24: tells the ☰ menu (web) and later the apps whether tokens are switched on — so the menu
// can show "Tokens" without the heavier per-person /api/tokens/status. No personal data.
import { NextResponse } from "next/server";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ on: tokensEnabled() }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
}
