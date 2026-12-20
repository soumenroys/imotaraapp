// POST /api/tv/approve — #290: on the phone (imotara.com/tv), the signed-in person approves the code
// their TV shows. ⇒ lib/auth/tvSignIn.ts
// ⛔ Real accounts only: a guest has no email to sign the TV in with (and nothing worth carrying over).
// ⛔ Who is asking is checked with Supabase itself (getUser over the network), not just read from the
//    token — this hands an account to a TV.
// Wrong / old codes: 20 tries per connection per hour, so codes cannot be guessed.
import { NextRequest, NextResponse } from "next/server";
import { checkPersistentIpRateLimit, getClientIp } from "@/lib/imotara/ipRateLimit";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { approveTvCode, normalizeUserCode } from "@/lib/auth/tvSignIn";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return NextResponse.json({ error: "not_signed_in" }, { status: 401 });

  let body: { code?: unknown };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "invalid_body" }, { status: 400 }); }
  const userCode = normalizeUserCode(body.code);
  if (!userCode) return NextResponse.json({ error: "invalid_or_expired" }, { status: 400 });

  if (!(await checkPersistentIpRateLimit("tv-approve-ip", getClientIp(req), 20, 3600))) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  const { data, error } = await getSupabaseAdmin().auth.getUser(token);
  const user = data?.user;
  if (error || !user) return NextResponse.json({ error: "not_signed_in" }, { status: 401 });
  if (user.is_anonymous || !user.email) return NextResponse.json({ error: "needs_account" }, { status: 403 });

  const r = await approveTvCode(userCode, user.id);
  if (r === "ok") return NextResponse.json({ ok: true });
  if (r === "invalid_or_expired") return NextResponse.json({ error: "invalid_or_expired" }, { status: 404 });
  return NextResponse.json({ error: "failed" }, { status: 502 });
}
