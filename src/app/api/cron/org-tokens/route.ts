export const maxDuration = 60;

// GET /api/cron/org-tokens — daily, just after midnight India time (18:35 UTC).
// #361 step 22: adds each active organisation's monthly pool tokens (per seat; pro-rata for seats added
// mid-month; unused tokens roll over). Each organisation gets each month's tokens ONCE however often this
// runs (docs/sql/tokens_p3_org_pool.sql). Does nothing while the tokens switch is off.

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { markCronFired } from "@/lib/cron/heartbeat";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import { readTokenPrices, DEFAULT_TOKEN_PRICES } from "@/lib/imotara/tokenPrices";
import { accrueOrgTokens } from "@/lib/imotara/orgTokens";

const CRON_SECRET = process.env.CRON_SECRET ?? "";

export async function GET(req: NextRequest) {
  // Vercel Cron sends "Authorization: Bearer <CRON_SECRET>"; x-cron-secret kept for a manual run.
  const bearer = req.headers.get("authorization") ?? "";
  const secret = (bearer.startsWith("Bearer ") ? bearer.slice(7) : "") || req.headers.get("x-cron-secret") || "";
  if (!CRON_SECRET || secret !== CRON_SECRET) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  void markCronFired("/api/cron/org-tokens");
  if (!tokensEnabled()) return NextResponse.json({ ok: true, skipped: "tokens switch off" });

  const db = getSupabaseAdmin();
  const perSeat = (await readTokenPrices(db)).orgTokensPerSeatMonth ?? DEFAULT_TOKEN_PRICES.orgTokensPerSeatMonth;
  if (!perSeat) return NextResponse.json({ ok: true, skipped: "per-seat tokens set to 0" });
  const rows = await accrueOrgTokens(db, perSeat);
  if (!rows) {
    console.error("[cron/org-tokens] accrue failed");
    return NextResponse.json({ ok: false, error: "accrue failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, perSeat, organisations: rows.length, tokens: rows.reduce((n, r) => n + r.granted, 0) });
}
