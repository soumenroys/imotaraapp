// GET /api/tokens/status
// #361 Phase 2 step 14 (31 Dec 2026): the ONE status answer every device asks (web, phone, tablet, TV):
//   { ok, enabled, prices, packs, resetsAt, signedIn, freeRepliesLeft, dailyFreeReplies, balances }
// - enabled:false (switch off, today) ⇒ prices/packs/resetsAt only; no per-person reads at all.
// - A read that fails ⇒ that field is null ("we don't know"), never a made-up 0.
// Auth: Bearer (apps) or the web session cookie, as /api/license/status.

import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { supabaseUserServer } from "@/lib/supabase/userServer";
import { readTokenPrices, TOKEN_PACKS } from "@/lib/imotara/tokenPrices";
import { istDayStart, nextIstMidnight } from "@/lib/imotara/tokenClock";
import { convertOldCredits, tokenBalances } from "@/lib/imotara/tokenLedger";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import { freeLimitFor, tokensDay0 } from "@/lib/imotara/freeAllowance";
import { giveWelcomeIfDue } from "@/lib/imotara/welcomeTokens";
import type { User } from "@supabase/supabase-js";

async function resolveUser(req: Request): Promise<User | null> {
  try {
    const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
    if (bearer) {
      const { data } = await getSupabaseAdmin().auth.getUser(bearer);
      if (data?.user?.id) return data.user;
    }
    const supabase = await supabaseUserServer();
    const { data } = await supabase.auth.getUser();
    return data?.user?.id ? data.user : null;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const admin = getSupabaseAdmin();
  const now = new Date();
  const enabled = tokensEnabled();
  const prices = await readTokenPrices(admin);
  const base = { ok: true, enabled, prices, packs: TOKEN_PACKS, resetsAt: nextIstMidnight(now).toISOString() };

  const send = (body: Record<string, unknown>) => {
    const res = NextResponse.json(body);
    res.headers.set("Cache-Control", "no-store");
    return res;
  };
  if (!enabled) return send(base);

  const user = await resolveUser(req);
  const userId = user?.id ?? null;
  if (!user || !userId) return send({ ...base, signedIn: false, freeRepliesLeft: null, balances: null });

  // #361 step 15: a real account's welcome tokens, once per person (guests never) — BEFORE the balance
  // read, so the answer already shows them. A failure only means "next time".
  await giveWelcomeIfDue(admin, userId, user, now);
  // #361 step 17: any old credits still on the account become tokens, 1 for 1 (the Day 0 bulk run does
  // everyone; this catches credits bought later on an old app). A failure only means "next time".
  await convertOldCredits(admin, userId);
  // The person's own daily number: 6 from Day 0, 20 for older accounts until Day 30.
  const dailyLimit = freeLimitFor({
    createdAt: user.created_at ? new Date(user.created_at) : null,
    now,
    newLimit: prices.freeRepliesPerDay,
    day0: tokensDay0(),
  });

  let freeRepliesLeft: number | null = null;
  try {
    const { count, error } = await admin
      .from("usage_events")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("event_type", "chat_reply")
      .gte("created_at", istDayStart(now).toISOString());
    if (!error && typeof count === "number") freeRepliesLeft = Math.max(0, dailyLimit - count);
  } catch {
    freeRepliesLeft = null;
  }
  const balances = await tokenBalances(admin, userId);
  return send({ ...base, signedIn: true, freeRepliesLeft, dailyFreeReplies: dailyLimit, balances });
}
