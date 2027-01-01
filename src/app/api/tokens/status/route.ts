// GET /api/tokens/status
// #361 Phase 2 step 14 (31 Dec 2026): the ONE status answer every device asks (web, phone, tablet, TV):
//   { ok, enabled, prices, packs, resetsAt, signedIn, guest, welcome ("granted"|"already"|null), paid, unlimitedToday?, freeRepliesLeft, dailyFreeReplies, balances }
// - enabled:false (switch off, today) ⇒ prices/packs/resetsAt only; no per-person reads at all.
// - A read that fails ⇒ that field is null ("we don't know"), never a made-up 0.
// Auth: Bearer (apps) or the web session cookie, as /api/license/status.

import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { requestUser } from "@/lib/imotara/requestUser";
import { readTokenPrices, TOKEN_PACKS } from "@/lib/imotara/tokenPrices";
import { istDayStart, nextIstMidnight } from "@/lib/imotara/tokenClock";
import { convertOldCredits, tokenBalances } from "@/lib/imotara/tokenLedger";
import { tokensEnabled, tokensMode } from "@/lib/imotara/tokensSwitch";
import { tokensScreensFor } from "@/lib/imotara/tokensPreview";
import { freeLimitFor, paidDailyFreeLimit, tokensDay0 } from "@/lib/imotara/freeAllowance";
import { resolveUserTier } from "@/lib/imotara/org";
import { giveWelcomeIfDue } from "@/lib/imotara/welcomeTokens";

export async function GET(req: Request) {
  const admin = getSupabaseAdmin();
  const now = new Date();
  // #361 step 30: IMOTARA_TOKENS=internal ⇒ enabled only for our internal accounts (tokensPreview.ts);
  // the account is read first only in that mode. Everyone else: exactly the switch.
  const early = !tokensEnabled() && tokensMode() === "internal" ? await requestUser(req) : undefined;
  const enabled = tokensEnabled() || (early !== undefined && tokensScreensFor(early));
  const prices = await readTokenPrices(admin);
  const base = { ok: true, enabled, prices, packs: TOKEN_PACKS, resetsAt: nextIstMidnight(now).toISOString() };

  const send = (body: Record<string, unknown>) => {
    const res = NextResponse.json(body);
    res.headers.set("Cache-Control", "no-store");
    return res;
  };
  if (!enabled) return send(base);

  const user = early !== undefined ? early : await requestUser(req);
  const userId = user?.id ?? null;
  if (!user || !userId) return send({ ...base, signedIn: false, freeRepliesLeft: null, balances: null });

  // A website / app guest is an anonymous account: no welcome, and the screens offer "Sign in", not "Buy".
  const guest = !!(user as { is_anonymous?: boolean }).is_anonymous;
  // #361 step 15: a real account's welcome tokens, once per person (guests never) — BEFORE the balance
  // read, so the answer already shows them. A failure only means "next time".
  const welcome = guest ? null : await giveWelcomeIfDue(admin, userId, user, now);
  // #361 step 17: any old credits still on the account become tokens, 1 for 1 (the Day 0 bulk run does
  // everyone; this catches credits bought later on an old app). A failure only means "next time".
  await convertOldCredits(admin, userId);
  // #361 step 24: Plus, paid organisations and trials have their OWN daily number — 12 from Day 30
  // (paidDailyFreeLimit), no daily limit before that (unlimitedToday). Same test as the chat route:
  // a tier that is not "free", or a future expiry (trial). A failed tier read ⇒ treated as free (the
  // smaller number — the screen never promises more than the chat gives).
  let paid = false;
  try {
    const r = await resolveUserTier(userId);
    if (r.ok) paid = r.data.effectiveTier !== "free" || (!!r.data.expiresAt && new Date(r.data.expiresAt) > now);
  } catch { paid = false; }
  const paidLimit = paid ? await paidDailyFreeLimit(admin as never, now) : null;
  if (paid && paidLimit === null) {
    const balances = await tokenBalances(admin, userId);
    return send({ ...base, signedIn: true, guest, welcome, paid: true, unlimitedToday: true, freeRepliesLeft: null, dailyFreeReplies: null, balances });
  }
  // The person's own daily number: 6 from Day 0, 20 for older accounts until Day 30; paid ⇒ 12.
  const dailyLimit = paidLimit ?? freeLimitFor({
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
  return send({ ...base, signedIn: true, guest, welcome, paid, freeRepliesLeft, dailyFreeReplies: dailyLimit, balances });
}
