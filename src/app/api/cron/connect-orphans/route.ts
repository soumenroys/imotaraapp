// GET /api/cron/connect-orphans
// Called by Vercel Cron every 10 minutes. Two jobs, both about sessions that
// got stuck somewhere they cannot leave on their own:
//
//   1. ACTIVE sessions with no tick for > 15 minutes (client crashed, network
//      dropped) — auto-completed, and the consultant credited.
//   2. PENDING INSTANT requests nobody ever accepted — cancelled.
//
// \U0001f534 (2) WAS MISSING ENTIRELY AND NOTHING ELSE COVERED IT. connect-scheduled
// expires pending requests, but only where `type = "scheduled"` and
// `scheduled_at` is in the past — an instant request has a null scheduled_at
// and never matches. This cron only ever looked at `status = "active"`. So an
// instant "talk to me now" that a companion never accepted stayed pending
// FOREVER: the oldest found in production was 63 days old.
//
// \u26a0\ufe0f Three consequences, and the third is how it was found. The person who
// asked sees a request that never resolves. The companion keeps a request they
// can still accept weeks later. And a consultant with any pending session
// cannot be removed — the admin soft-delete refuses with a 409 — so four stale
// rows were blocking the removal of two obvious test accounts from the public
// marketplace.

export const maxDuration = 60;

import { NextRequest, NextResponse, after } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { endCallRoomForSession } from "@/lib/connect/callRoom";
import { BILLING_FRESH_MS } from "@/lib/connect/billingFresh";
import { creditConsultantDurably } from "@/lib/connect/creditConsultant";
import { splitForSession, getSessionPriceTerms } from "@/lib/connect/money";
import { markCronFired } from "@/lib/cron/heartbeat";
import { sendCompletionEmails } from "@/lib/connect/completionEmails";
import { expireScheduledBookings, notifyExpiredBookings, noTickDeadline } from "@/lib/connect/scheduled";
import { CALL_COLS as FAMILY_CALL_COLS, expireIfUnanswered, type FamilyCall } from "@/lib/connect/familyCalls";

const CRON_SECRET = process.env.CRON_SECRET ?? "";

export async function GET(req: NextRequest) {
  // Protect against unauthenticated calls (Vercel Cron sends this header)
  const authHeader = req.headers.get("authorization");
  if (!CRON_SECRET || authHeader !== `Bearer ${CRON_SECRET}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  // 🔵 It fired. Recorded before the work, so a job that crashes
  // half-way still proves Vercel invoked it. Never throws.
  void markCronFired("/api/cron/connect-orphans");

  const supabase = getSupabaseAdmin();

  // Find active sessions with no tick for > 15 minutes
  const cutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString();

  const { data: orphans, error } = await supabase
    .from("connect_sessions")
    .select("id, user_id, consultant_id, minutes_used, rate_per_min, started_at, last_tick_at, type, currency_code, scheduled_at")
    .eq("status", "active")
    .or(`last_tick_at.is.null,last_tick_at.lt.${cutoff}`);

  if (error) {
    console.error("[connect-orphans] query error:", error.message);
    return NextResponse.json({ ok: false, error: "Internal error" }, { status: 500 });
  }

  // For sessions that never received a tick (only the USER's screen ticks):
  // - instant: started > 15 min ago ⇒ the client crashed after start.
  // - scheduled (#331, review 25 Dec): the companion may Start before the user
  //   is in the app — abandoned only JOIN_GRACE_MIN after the later of Start
  //   and the booked time.
  const trueOrphans = (orphans ?? []).filter((s) => {
    if (s.last_tick_at) return true; // already filtered by cutoff above — had ticks but went silent
    const deadline = noTickDeadline(s, 15);
    return deadline !== null && Date.now() > deadline;
  });

  /**
   * 🔴 THERE WAS A `return` HERE WHEN trueOrphans WAS EMPTY, AND IT MADE THE
   * UNANSWERED-REQUEST SWEEP BELOW DEAD CODE.
   *
   * Active orphans are rare — usually zero — so this returned on almost every
   * run, and the sweep only ever executed when a stuck ACTIVE session happened
   * to exist at the same moment. Four stale pending requests sat there through
   * it, which is how it was noticed: the cron was provably firing and the rows
   * were provably matching its query, and nothing changed.
   *
   * ⚠️ The fix that introduced the sweep was appended after this return
   * without reading the control flow above it. Code added to the end of a
   * handler is not reachable just because the handler is.
   *
   * ⇒ No early exit. The loop below does nothing on an empty array, and the
   * single return at the end reports both counts.
   */

  const now = new Date().toISOString();
  let completed = 0;

  for (const session of trueOrphans) {
    // RETURNING minutes_used gives us the DB's actual value at lock time — a tick may have
    // incremented it between our SELECT (line 25) and this UPDATE.
    const { data: wonRows, error: updateError } = await supabase
      .from("connect_sessions")
      .update({ status: "completed", ended_at: now, last_tick_at: now })
      .eq("id", session.id)
      .eq("status", "active") // guard against concurrent completion
      .select("id, minutes_used, translated_minutes, credit_minutes_used");

    // Skip if another process (tick, consultant/sessions cleanup) already completed this session
    if (updateError || !wonRows || wonRows.length === 0) continue;
    await endCallRoomForSession(supabase, session.id, true); // #281

    // Use the locked minutes_used from RETURNING, not the pre-read stale value.
    const freshMinutes = Number(wonRows[0].minutes_used ?? session.minutes_used);

    // Credit consultant if any minutes were used
    if (freshMinutes > 0) {
      const { data: consultant } = await supabase
        .from("connect_consultants")
        .select("id, user_id, rate_per_min, sessions_completed")
        .eq("id", session.consultant_id)
        .single();

      if (!consultant) {
        // Consultant row missing or inaccessible — still clear busy flag so they
        // are not permanently locked out of accepting new sessions.
        await supabase
          .from("connect_consultants")
          .update({ is_busy: false })
          .eq("id", session.consultant_id);
      } else {
        // Use locked session rate; fall back to current consultant rate.
        // Guard against zero-rate: a rate of 0 produces amountCharged=0 which would
        // pass the amount_charged.eq.0 guard and overwrite any valid non-zero value
        // previously set by a tick. Skip credit entirely when rate is 0.
        // #261: the session's own price is what the user paid — 0 means free,
        // so only a MISSING rate falls back to the companion's current one.
        const rate = session.rate_per_min != null
          ? Number(session.rate_per_min)
          : Number(consultant.rate_per_min);

        if (rate > 0) {
          // Wall-clock reconciliation (P1-5, same rationale as tick/route.ts
          // pathB/pathC): cap billed minutes to what could plausibly have
          // elapsed since started_at, so a client that ticked right at the
          // 55s floor before crashing can't leave an over-billed orphan.
          const wallClockMin = session.started_at
            ? Math.ceil((Date.now() - new Date(session.started_at as string).getTime()) / 60_000)
            : freshMinutes;
          const billableMin = Math.min(freshMinutes, Math.max(wallClockMin, 0));
          if (billableMin !== freshMinutes) {
            console.warn(
              `[connect-orphans] wall-clock reconciliation: capped billed minutes ${freshMinutes} -> ${billableMin} ` +
              `(wall-clock elapsed ${wallClockMin}min) session:`, session.id,
            );
          }
          const terms = await getSessionPriceTerms(supabase, session.id, consultant.id); // #281
          const lockedTranslated = Number(wonRows[0].translated_minutes ?? 0);
          const lockedCreditRaw  = wonRows[0].credit_minutes_used;
          const split = splitForSession(
            terms, billableMin, rate,
            Math.min(lockedTranslated, billableMin),
            lockedCreditRaw != null ? Number(lockedCreditRaw) : undefined,
          );

          // The user owes this regardless of whether the consultant-credit
          // step below succeeds — write it unconditionally, first.
          await supabase.from("connect_sessions")
            .update({ amount_charged: split.amountCharged, platform_fee: split.platformFee, credit_minutes_used: split.creditMinutes })
            .eq("id", session.id)
            .eq("status", "completed");

          // Durable credit: writes an earnings-ledger row before attempting
          // anything, so a transient wallet-upsert or earnings-RPC failure no
          // longer silently, permanently loses the consultant's earnings —
          // the settlement cron (connect-settle-earnings) retries any
          // unsettled ledger row indefinitely until it succeeds. Writes
          // consultant_credited + increments sessions_completed internally
          // on success. Previously this branched into two separate,
          // inconsistent failure paths (wallet-upsert failure skipped the
          // force-close notification and the completed-count entirely;
          // earnings-RPC failure notified and counted) — collapsing both
          // into this one call also fixes that inconsistency: every orphan
          // session now falls through uniformly to the notification +
          // completed++ below, whether or not the credit settled.
          // See [[code_review_audit_2026_08_14]].
          await creditConsultantDurably({
            supabase,
            sessionId: session.id,
            consultantId: consultant.id,
            consultantUserId: consultant.user_id,
            earnings: split.consultantCredited,
            logTag: "[connect-orphans]",
          });
          // The same three emails a normal end sends (user statement, companion
          // earnings, Imotara revenue) — an abandoned session sent none (22 Dec E2E).
          const sid = session.id, uid = session.user_id as string, cid = consultant.id;
          after(() => sendCompletionEmails(supabase, {
            sessionId: sid, userId: uid, consultantId: cid,
            minutesUsed: billableMin, split, currency: (session.currency_code as string | null) ?? "INR",
          }));
        }

        await supabase
          .from("connect_consultants")
          .update({ is_busy: false })
          .eq("id", consultant.id);
      }
    } else {
      // No minutes used — just clear busy flag
      await supabase
        .from("connect_consultants")
        .update({ is_busy: false })
        .eq("id", session.consultant_id);
    }

    // Notify the user that the session was force-closed (best-effort push, non-blocking)
    void supabase.auth.admin.getUserById(session.user_id).then(({ data: uAuth }) => {
      const pushToken = uAuth?.user?.user_metadata?.expo_connect_push_token as string | undefined;
      if (!pushToken) return;
      return fetch("https://exp.host/--/api/v2/push/send", {
        method:  "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          to:    pushToken,
          sound: "default",
          title: "Session Ended",
          body:  "Your session was closed due to inactivity.",
          data:  { session_id: session.id, type: "session_force_closed" },
        }),
      });
    }).catch(() => {});

    completed++;
  }

  /**
   * Pending instant requests nobody answered.
   *
   * \u26a0\ufe0f THIRTY MINUTES, not the two hours a scheduled booking gets. An
   * instant request means "talk to me now" \u2014 somebody who asked half an hour
   * ago and heard nothing has gone. Accepting it at that point would ring a
   * phone for a conversation its owner no longer expects.
   *
   * \u26d4 Nothing is charged and nothing is credited: minutes_used is zero on
   * these by definition, because the session never started.
   */
  const INSTANT_PENDING_TTL_MS = 30 * 60 * 1000;
  const staleRequestCutoff = new Date(Date.now() - INSTANT_PENDING_TTL_MS).toISOString();

  const { data: staleRequests, error: staleErr } = await supabase
    .from("connect_sessions")
    .select("id, user_id, consultant_id")
    .eq("status", "pending")
    .eq("type", "instant")
    .lt("created_at", staleRequestCutoff);

  let cancelled = 0;
  if (staleErr) {
    console.error("[connect-orphans] stale pending query error:", staleErr.message);
  } else {
    for (const request of staleRequests ?? []) {
      // \u26a0\ufe0f Guarded on status, exactly like the active path above: a companion
      // may be accepting this request in the same instant.
      const { data: won } = await supabase
        .from("connect_sessions")
        .update({ status: "cancelled", ended_at: new Date().toISOString() })
        .eq("id", request.id)
        .eq("status", "pending")
        .select("id");
      if (!won || won.length === 0) continue;

      // \U0001f511 A companion left flagged busy by a request that never began would be
      // invisible in the marketplace until they noticed and fixed it themselves.
      // Only when nothing of theirs is running (review 25 Dec: a companion in a
      // started booking must not be marked free by an old instant request).
      const { count: running } = await supabase
        .from("connect_sessions").select("id", { count: "exact", head: true })
        .eq("consultant_id", request.consultant_id).eq("status", "active");
      if ((running ?? 0) === 0) {
        await supabase.from("connect_consultants").update({ is_busy: false }).eq("id", request.consultant_id);
      }
      cancelled++;
    }
  }

  console.log(
    `[connect-orphans] auto-completed ${completed} orphan session(s), ` +
      `cancelled ${cancelled} unanswered request(s)`,
  );
  // ── 3. #281: a live call whose billing stopped ───────────────────────────
  // The user's screen bills every 60 s. If it stops (closed tab, or a client
  // that never ticks) the call itself must not run on unbilled. Both people
  // are taken out of the room (it stays open); the user's screen can rejoin
  // once it ticks again — call-token refuses until then. Job 1 still completes the
  // session after 15 min. Reads degrade to nothing if v46 has not run.
  let callsEnded = 0;
  {
    const cutoff = new Date(Date.now() - BILLING_FRESH_MS).toISOString();
    const { data: calls, error: callsErr } = await supabase
      .from("connect_sessions")
      .select("id, last_tick_at, started_at")
      .eq("status", "active")
      .in("mode", ["audio", "video"])
      .not("call_room_id", "is", null)
      .limit(200);
    if (!callsErr) {
      for (const c of calls ?? []) {
        const ref = (c.last_tick_at ?? c.started_at) as string | null;
        if (ref && ref < cutoff) {
          await endCallRoomForSession(supabase, c.id, false);
          callsEnded++;
        }
      }
    }
  }

  // ── 4. #309 family calls nobody closed ──────────────────────────────────
  // Both screens gone (phones off, app killed) without End: the call stayed open
  // and its room alive until someone opened Family again (review 24 Dec). Same
  // rules as opening it: ringing past its time ⇒ missed (₹0); active with no
  // "still here" for a long while ⇒ ended, room closed, the gap never charged.
  let familyEnded = 0;
  {
    const { data: fam, error: famErr } = await supabase
      .from("connect_family_calls").select(FAMILY_CALL_COLS)
      .in("status", ["ringing", "active"]).limit(200);
    if (!famErr) {
      for (const c of (fam ?? []) as unknown as FamilyCall[]) {
        const next = await expireIfUnanswered(supabase, c);
        if (next.status !== c.status) familyEnded++;
      }
    }
  }

  // ── 5. #331 scheduled bookings whose time has gone ──────────────────────
  const scheduledExpired = await expireScheduledBookings(supabase);
  if (scheduledExpired.length > 0) after(() => notifyExpiredBookings(supabase, scheduledExpired));

  return NextResponse.json({ ok: true, completed, cancelled, callsEnded, familyEnded, scheduledExpired: scheduledExpired.length });
}
