
// GET /api/connect/consultant/sessions
// Returns sessions assigned to the authenticated consultant.
// Query params: ?status=pending|active|history|all (default: pending+active)
// history → completed+declined+cancelled (last 50)
// Auto-expires pending INSTANT requests older than 5 minutes on every call;
// scheduled bookings expire by their meeting time (#331, lib/connect/scheduled.ts).

import { NextRequest, NextResponse, after } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { endCallRoomForSession } from "@/lib/connect/callRoom";
import { getConnectUser } from "@/lib/connect/auth";
import { creditConsultantDurably } from "@/lib/connect/creditConsultant";
import { splitForSession, getSessionPriceTerms } from "@/lib/connect/money";
import { sendCompletionEmails } from "@/lib/connect/completionEmails";
import { currentConsultant } from "@/lib/connect/currentConsultant";
import { expireScheduledBookings, notifyExpiredBookings, JOIN_GRACE_MIN } from "@/lib/connect/scheduled";

export async function GET(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();

  // Resolve consultant id from authenticated user
  // #305: the current entry — an account may also hold old deleted ones.
  const { data: consultant } = await currentConsultant<{ id: string; user_id: string }>(supabase, user.id, "id, user_id");

  if (!consultant) {
    return NextResponse.json({ ok: false, error: "Not a registered consultant" }, { status: 403 });
  }

  const statusParam = req.nextUrl.searchParams.get("status") ?? "incoming";

  // Cleanup stale sessions whenever the consultant fetches their session list.
  if (statusParam !== "history") {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();

    // Auto-expire pending INSTANT requests with no response for 5+ minutes.
    // 🔴 #331: this used to cancel scheduled requests too — a booking for
    // tomorrow vanished 5 minutes after it was made.
    await supabase
      .from("connect_sessions")
      .update({ status: "cancelled", ended_at: new Date().toISOString() })
      .eq("consultant_id", consultant.id)
      .eq("status", "pending")
      .eq("type", "instant")
      .lt("created_at", fiveMinutesAgo);

    // Scheduled bookings whose time has gone (unconfirmed after the time,
    // confirmed but never started after the window).
    const lapsed = await expireScheduledBookings(supabase, { consultantId: consultant.id });
    if (lapsed.length > 0) after(() => notifyExpiredBookings(supabase, lapsed));

    // Auto-complete active sessions whose client has disconnected (no billing tick for 5+ min).
    // last_tick_at is set by the tick endpoint; null means the session went active but never
    // received a tick — use started_at as the staleness reference in that case.
    // Only auto-complete sessions that have stalled after ticking, OR instant sessions that
    // never received a tick. Scheduled sessions that were just accepted (status=active, no
    // tick yet) must NOT be killed — the actual meeting may not start for hours.
    // #331 (review 25 Dec): only the USER's screen ticks, and the companion may
    // Start a booking before the user is in the app — so a started booking with
    // no tick is stale only JOIN_GRACE_MIN after BOTH Start and the booked time.
    const graceAgo = new Date(Date.now() - JOIN_GRACE_MIN * 60 * 1000).toISOString();
    const { data: staleSessions } = await supabase
      .from("connect_sessions")
      .select("id, user_id, consultant_id, minutes_used, rate_per_min, amount_charged, translation_enabled, user_lang, consultant_lang, currency_code, started_at")
      .eq("consultant_id", consultant.id)
      .eq("status", "active")
      .or(`last_tick_at.lt.${fiveMinutesAgo},and(last_tick_at.is.null,started_at.lt.${fiveMinutesAgo},type.eq.instant),` +
          `and(last_tick_at.is.null,type.eq.scheduled,started_at.lt.${graceAgo},scheduled_at.lt.${graceAgo})`);

    if (staleSessions && staleSessions.length > 0) {
      const now = new Date().toISOString();
      for (const stale of staleSessions) {
        // Atomic guard: only credit if THIS request wins the status transition.
        // If another process (tick, orphan cron) already completed it, we skip.
        // RETURNING minutes_used gives us the DB's actual value at lock time — a tick
        // may have incremented it between our SELECT (line 52) and this UPDATE.
        const { data: wonRows } = await supabase
          .from("connect_sessions")
          .update({ status: "completed", ended_at: now })
          .eq("id", stale.id)
          .eq("status", "active")
          .select("id, minutes_used, translated_minutes, credit_minutes_used");

        if (!wonRows || wonRows.length === 0) continue; // another process already handled it
        await endCallRoomForSession(supabase, stale.id, true); // #281

        // Use the locked minutes_used from RETURNING, not the pre-read stale value.
        const freshMinutes = Number(wonRows[0].minutes_used ?? stale.minutes_used);

        // Credit consultant for minutes already consumed before client disconnected.
        if (freshMinutes > 0 && Number(stale.rate_per_min) > 0) {
          const lockedRate = Number(stale.rate_per_min);

          // Wall-clock reconciliation (P1-5, same rationale as tick/route.ts
          // pathB/pathC): cap billed minutes to what could plausibly have
          // elapsed since started_at, so a client that ticked right at the
          // 55s floor before disconnecting can't leave an over-billed session.
          const wallClockMin = stale.started_at
            ? Math.ceil((Date.now() - new Date(stale.started_at as string).getTime()) / 60_000)
            : freshMinutes;
          const billableMin = Math.min(freshMinutes, Math.max(wallClockMin, 0));
          if (billableMin !== freshMinutes) {
            console.warn(
              `[stale-complete] wall-clock reconciliation: capped billed minutes ${freshMinutes} -> ${billableMin} ` +
              `(wall-clock elapsed ${wallClockMin}min) session:`, stale.id,
            );
          }

          const terms = await getSessionPriceTerms(supabase, stale.id, stale.consultant_id); // #281
          const lockedTranslated = Number(wonRows[0].translated_minutes ?? 0);
          const lockedCreditRaw  = wonRows[0].credit_minutes_used;
          const split = splitForSession(
            terms, billableMin, lockedRate,
            Math.min(lockedTranslated, billableMin),
            lockedCreditRaw != null ? Number(lockedCreditRaw) : undefined,
          );

          // The user owes this regardless of whether the consultant-credit
          // step below succeeds — write it unconditionally, first.
          await supabase.from("connect_sessions")
            .update({ amount_charged: split.amountCharged, platform_fee: split.platformFee, credit_minutes_used: split.creditMinutes })
            .eq("id", stale.id)
            .eq("status", "completed");

          // Durable credit — see [[code_review_audit_2026_08_14]]. Writes a
          // ledger row before attempting the wallet upsert + earnings RPC, so
          // a transient failure no longer silently, permanently loses the
          // consultant's earnings — the settlement cron
          // (connect-settle-earnings) retries any unsettled row indefinitely.
          // Writes consultant_credited + increments sessions_completed
          // internally on success.
          await creditConsultantDurably({
            supabase,
            sessionId: stale.id,
            consultantId: stale.consultant_id,
            consultantUserId: consultant.user_id,
            earnings: split.consultantCredited,
            logTag: "[stale-complete]",
          });
          // Same three emails as a normal end (22 Dec E2E: a stale close sent none).
          const sid = stale.id, uid = stale.user_id as string, cid = stale.consultant_id as string;
          const cur = (stale.currency_code as string | null) ?? "INR";
          after(() => sendCompletionEmails(supabase, { sessionId: sid, userId: uid, consultantId: cid, minutesUsed: billableMin, split, currency: cur }));
        }
      }
      // Only clear is_busy when no active sessions remain — guards against incorrectly
      // clearing it when another process (tick, cron) still holds a legitimately active
      // session and all our atomic wins above were already claimed by that other process.
      const { count: remainingActive } = await supabase
        .from("connect_sessions")
        .select("id", { count: "exact", head: true })
        .eq("consultant_id", consultant.id)
        .eq("status", "active");
      if ((remainingActive ?? 0) === 0) {
        await supabase.from("connect_consultants").update({ is_busy: false }).eq("id", consultant.id);
      }
    }
  }

  const statusFilter =
    statusParam === "all"
      ? ["pending", "active", "completed", "declined", "cancelled"]
      : statusParam === "history"
      ? ["completed", "declined", "cancelled"]
      : statusParam === "active"
      ? ["active"]
      : ["pending", "active"]; // default: actionable sessions

  const { data, error } = await supabase
    .from("connect_sessions")
    .select(
      "id, user_id, type, status, scheduled_note, scheduled_at, scheduled_duration_min, confirmed_at, started_at, ended_at, " +
      "minutes_used, rate_per_min, amount_charged, consultant_credited, rating, review_text, created_at, " +
      "translation_enabled, user_lang, consultant_lang, currency_code, mode"
    )
    .eq("consultant_id", consultant.id)
    .in("status", statusFilter)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    console.error("[consultant/sessions/GET] query error:", error.message);
    return NextResponse.json({ ok: false, error: "Could not load sessions. Please try again." }, { status: 500 });
  }

  type SessionRow = {
    id: string; user_id: string; type: string; status: string;
    scheduled_note: string | null; scheduled_at: string | null;
    started_at: string | null; ended_at: string | null;
    minutes_used: number; rating: number | null;
    review_text: string | null; created_at: string;
  };

  // Enrich pending/active sessions with minimal user profile for preview card
  const sessions = (data ?? []) as unknown as SessionRow[];
  const previewUserIds = sessions
    .filter((s) => s.status === "pending" || s.status === "active")
    .map((s) => s.user_id);

  // Expose only non-sensitive display fields to the consultant — email is never shared.
  const userPreviewMap: Record<string, { display_name: string | null; photo_url: string | null }> = {};
  if (previewUserIds.length > 0) {
    for (const uid of previewUserIds) {
      try {
        const { data: u } = await supabase.auth.admin.getUserById(uid);
        if (u?.user) {
          const meta = u.user.user_metadata ?? {};
          userPreviewMap[uid] = {
            display_name: meta.full_name ?? meta.display_name ?? meta.name ?? null,
            photo_url:    meta.avatar_url ?? meta.photo_url ?? null,
          };
        }
      } catch { /* non-critical */ }
    }
  }

  // Strip user_id from the response — the raw DB UUID is used only for the preview
  // lookup above and should not be sent to the consultant's client; user_preview
  // contains the only user-identifying fields the consultant needs to see.
  const enriched = sessions.map(({ user_id, ...rest }) => ({
    ...rest,
    user_preview: userPreviewMap[user_id] ?? null,
  }));

  return NextResponse.json({ ok: true, sessions: enriched, consultant_id: consultant.id });
}
