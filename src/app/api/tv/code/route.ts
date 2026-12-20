// POST /api/tv/code — #290: a TV asks for a sign-in code (QR + short code). ⇒ lib/auth/tvSignIn.ts
// No sign-in needed (the TV has none yet). Per connection: 30 codes / hour — a TV makes a new one
// every 10 minutes while the screen stays open; a kiosk room of several TVs still fits.
import { NextRequest, NextResponse } from "next/server";
import { checkPersistentIpRateLimit, getClientIp } from "@/lib/imotara/ipRateLimit";
import { createTvCode } from "@/lib/auth/tvSignIn";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  if (!(await checkPersistentIpRateLimit("tv-code-ip", getClientIp(req), 30, 3600))) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const code = await createTvCode(req.nextUrl.origin);
  if (!code) return NextResponse.json({ error: "failed" }, { status: 502 });
  return NextResponse.json(code, { headers: { "Cache-Control": "no-store" } });
}
