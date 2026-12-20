// POST /api/tv/token — #290: the TV polls (every 3 s) with its secret device code. ⇒ lib/auth/tvSignIn.ts
// pending → keep waiting · approved → one-time token (single use) · expired → ask for a new code.
// Per connection: 1500 polls / hour (≈ 4 TVs polling non-stop).
import { NextRequest, NextResponse } from "next/server";
import { checkPersistentIpRateLimit, getClientIp } from "@/lib/imotara/ipRateLimit";
import { pollTvCode } from "@/lib/auth/tvSignIn";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  let body: { deviceCode?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid_body" }, { status: 400 }); }
  const deviceCode = typeof body.deviceCode === "string" ? body.deviceCode : "";
  if (deviceCode.length < 32 || deviceCode.length > 100) return NextResponse.json({ status: "expired" });

  if (!(await checkPersistentIpRateLimit("tv-token-ip", getClientIp(req), 1500, 3600))) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const r = await pollTvCode(deviceCode);
  return NextResponse.json(r, { status: r.status === "failed" ? 502 : 200, headers: { "Cache-Control": "no-store" } });
}
