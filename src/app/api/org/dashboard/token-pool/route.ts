// GET /api/org/dashboard/token-pool — #361 step 24 (mock-up screen 15): the organisation's team pool.
//   { enabled, balance, perSeat, seats, usedThisMonth, membersWhoUsed, members }
// COUNTS ONLY — never who used what, never what anyone said. Admins / owners only. Switch off ⇒ enabled:false.
import { NextRequest, NextResponse } from "next/server";
import { requireOrgAdmin } from "@/app/api/org/_auth";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import { orgPoolBalance } from "@/lib/imotara/orgTokens";
import { readTokenPrices, DEFAULT_TOKEN_PRICES } from "@/lib/imotara/tokenPrices";
import { istMonthStart } from "@/lib/imotara/tokenClock";

export async function GET(req: NextRequest) {
  const auth = await requireOrgAdmin(req);
  if (!auth.ok) return auth.response;
  const noStore = (body: Record<string, unknown>, status = 200) => {
    const r = NextResponse.json(body, { status });
    r.headers.set("Cache-Control", "no-store");
    return r;
  };
  if (!tokensEnabled()) return noStore({ enabled: false });

  const db = getSupabaseAdmin();
  const [balance, prices, orgRes, membersRes] = await Promise.all([
    orgPoolBalance(db, auth.orgId),
    readTokenPrices(db),
    db.from("organizations").select("seats_purchased").eq("id", auth.orgId).maybeSingle(),
    db.from("org_members").select("user_id", { count: "exact", head: true }).eq("org_id", auth.orgId).eq("status", "active"),
  ]);
  if (balance === null) return noStore({ enabled: true, error: "read_failed" }, 503);

  // This month's member replies paid from the pool — paged (a select stops at 1,000 rows silently).
  let used = 0;
  const who = new Set<string>();
  const since = istMonthStart().toISOString();
  for (let from = 0; from < 200_000; from += 1000) {
    const { data, error } = await db
      .from("org_token_ledger")
      .select("user_id, delta")
      .eq("org_id", auth.orgId)
      .eq("reason", "chat_reply")
      .gte("created_at", since)
      .order("id", { ascending: true })
      .range(from, from + 999);
    if (error || !Array.isArray(data)) return noStore({ enabled: true, error: "read_failed" }, 503);
    for (const r of data) {
      used += Math.max(0, -Number(r.delta) || 0);
      if (r.user_id) who.add(String(r.user_id));
    }
    if (data.length < 1000) break;
  }

  return noStore({
    enabled: true,
    balance,
    perSeat: prices.orgTokensPerSeatMonth ?? DEFAULT_TOKEN_PRICES.orgTokensPerSeatMonth,
    seats: Number(orgRes.data?.seats_purchased ?? 0),
    usedThisMonth: used,
    membersWhoUsed: who.size,
    members: membersRes.count ?? null,
    memberFreeReplies: prices.paidFreeRepliesPerDay ?? DEFAULT_TOKEN_PRICES.paidFreeRepliesPerDay,
  });
}
