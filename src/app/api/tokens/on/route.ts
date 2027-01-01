// #361 step 24: tells the ☰ menu (web) and later the apps whether tokens are switched on — so the menu
// can show "Tokens" without the heavier per-person /api/tokens/status. No personal data.
import { NextResponse } from "next/server";
import { tokensEnabled, tokensMode } from "@/lib/imotara/tokensSwitch";
import { requestUser } from "@/lib/imotara/requestUser";
import { tokensScreensFor } from "@/lib/imotara/tokensPreview";
import { noticeLive } from "@/lib/imotara/changesNotice";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  // #361 step 30: ?me=1 (sent by signed-in apps and the web menu) asks for THIS person. Only while
  // IMOTARA_TOKENS=internal does it read the account; the answer is personal, so never cached.
  // The plain URL stays the shared, cached answer for everyone.
  if (new URL(req.url).searchParams.get("me") === "1" && tokensMode() === "internal") {
    const user = await requestUser(req);
    return NextResponse.json({ on: tokensScreensFor(user), notice: noticeLive() }, { headers: { "Cache-Control": "private, no-store" } });
  }
  // #361 step 32: notice = the "What's changing" window is on (same for everyone ⇒ cacheable).
  return NextResponse.json({ on: tokensEnabled(), notice: noticeLive() }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
}
