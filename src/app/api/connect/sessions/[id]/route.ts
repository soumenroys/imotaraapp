// GET   /api/connect/sessions/[id]
// PATCH /api/connect/sessions/[id]
// Auth required. Session participants read or update session status.
// PATCH body: { action: "accept" | "decline" | "complete" | "cancel" }
// On "complete": credits the consultant their share of minutes_used (per-companion platform fee, money.ts).

export const maxDuration = 30;

import { NextRequest, NextResponse, after } from "next/server";
import { endCallRoomForSession } from "@/lib/connect/callRoom";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { splitForSession, getSessionPriceTerms } from "@/lib/connect/money";
import { creditConsultantDurably } from "@/lib/connect/creditConsultant";
import { sendSessionAcceptedEmail } from "@/lib/connect/mailer";
import { sendCompletionEmails } from "@/lib/connect/completionEmails";
import { finishSessionNotes, getNotesPricing } from "@/lib/connect/sessionNotes";
import { notesAgreed, notesEstimateInr } from "@/lib/connect/notesPricing";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getConnectUser(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();

  const { data: sessionRaw, error } = await supabase
    .from("connect_sessions")
    .select(
      "id, user_id, consultant_id, type, status, scheduled_note, scheduled_at, scheduled_duration_min, " +
      "started_at, ended_at, minutes_used, amount_charged, currency_code, rate_per_min, base_rate_per_min, " +
      "translation_enabled, user_lang, consultant_lang, " +
      "rating, review_text, review_submitted_at, created_at, last_tick_at, " +
      "user_timezone, consultant_timezone, " +
      "connect_consultants(display_name, photo_url, gender, rate_per_min, preferred_lang, role_category)"
    )
    .eq("id", id)
    .single();

  if (error || !sessionRaw) {
    return NextResponse.json({ ok: false, error: "Session not found" }, { status: 404 });
  }

  const session = sessionRaw as unknown as {
    id: string; user_id: string; consultant_id: string; [key: string]: unknown;
  };

  // Only the session user or the consultant may read the session
  const { data: consultant } = await supabase
    .from("connect_consultants")
    .select("user_id")
    .eq("id", session.consultant_id)
    .single();

  const isConsultant = consultant?.user_id === user.id;
  const isUser       = session.user_id === user.id;
  if (!isConsultant && !isUser) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  // #281: call fields read separately so this read never fails if the v46
  // SQL has not run (then every session is simply a chat session).
  const { data: callRow, error: callErr } = await supabase
    .from("connect_sessions")
    .select("mode, mode_rate_per_min, call_charge_per_min")
    .eq("id", id)
    .maybeSingle();
  const call = !callErr && callRow ? callRow : { mode: "chat", mode_rate_per_min: null, call_charge_per_min: null };

  // #282: session notes, read separately too (no v48 SQL ⇒ notes simply unavailable).
  const notes = await readNotesState(supabase, id, call.mode as string, session.currency_code as string | null);

  return NextResponse.json({ ok: true, session: { ...session, ...call, ...notes } });
}

/** Notes state for the session page. `notes_available` false ⇒ the page shows no notes option. */
async function readNotesState(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  id: string,
  mode: string,
  currency: string | null,
) {
  const off = { notes_available: false, notes_user_ok: false, notes_companion_ok: false, notes_on: false, notes_status: "off", notes_charge: null, notes_estimate_30min: null };
  const { data, error } = await supabase
    .from("connect_sessions")
    .select("notes_user_ok, notes_companion_ok, notes_status, notes_charge")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return off;
  // Charged in ₹ only (the dollar rate is kept for ₹); other currencies: not offered yet.
  if ((currency ?? "INR") !== "INR") return off;
  const { pricing, usdToInr } = await getNotesPricing(supabase);
  const m = mode === "audio" || mode === "video" ? mode : "chat";
  return {
    notes_available: true,
    notes_user_ok: data.notes_user_ok === true,
    notes_companion_ok: data.notes_companion_ok === true,
    notes_on: notesAgreed(data),
    notes_status: data.notes_status ?? "off",
    notes_charge: data.notes_charge ?? null,
    notes_estimate_30min: notesEstimateInr(pricing, m, 30, usdToInr),
  };
}

/**
 * #282: each person sets only THEIR OWN yes/no for session notes, before or
 * during the session. Notes run only while both are yes.
 */
async function handleSetNotes(userId: string, sessionId: string, body: { on?: unknown }) {
  if (typeof body?.on !== "boolean") {
    return NextResponse.json({ ok: false, error: "on (boolean) required" }, { status: 400 });
  }
  const supabase = getSupabaseAdmin();
  const { data: s } = await supabase
    .from("connect_sessions")
    .select("id, user_id, consultant_id, status, currency_code")
    .eq("id", sessionId)
    .maybeSingle();
  if (!s) return NextResponse.json({ ok: false, error: "Session not found" }, { status: 404 });
  const { data: c } = await supabase.from("connect_consultants").select("user_id").eq("id", s.consultant_id).maybeSingle();
  const isUser = s.user_id === userId;
  const isCompanion = c?.user_id === userId;
  if (!isUser && !isCompanion) return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  if (s.status !== "pending" && s.status !== "active") {
    return NextResponse.json({ ok: false, error: "Session has ended" }, { status: 409 });
  }
  if ((s.currency_code ?? "INR") !== "INR") {
    return NextResponse.json({ ok: false, error: "Session notes are not available for this session yet" }, { status: 409 });
  }
  const col = isUser ? "notes_user_ok" : "notes_companion_ok";
  const { data: rows, error } = await supabase
    .from("connect_sessions")
    .update({ [col]: body.on })
    .eq("id", sessionId)
    .in("status", ["pending", "active"])
    .select("notes_user_ok, notes_companion_ok");
  if (error) {
    console.error("[sessions/set_notes] update failed:", error.message, "session:", sessionId);
    return NextResponse.json({ ok: false, error: "Could not update session notes" }, { status: 500 });
  }
  if (!rows || rows.length === 0) return NextResponse.json({ ok: false, error: "Session has ended" }, { status: 409 });
  return NextResponse.json({ ok: true, notes_user_ok: rows[0].notes_user_ok, notes_companion_ok: rows[0].notes_companion_ok, notes_on: notesAgreed(rows[0]) });
}

const VALID_ACTIONS = ["accept", "decline", "complete", "cancel", "userEnd"] as const;
type Action = typeof VALID_ACTIONS[number];

const TRANSITIONS: Record<Action, { from: string[]; to: string; consultantOnly?: boolean; userOnly?: boolean }> = {
  accept:   { from: ["pending"],  to: "active",    consultantOnly: true },
  decline:  { from: ["pending"],  to: "declined",  consultantOnly: true },
  complete: { from: ["active"],   to: "completed", consultantOnly: true },
  cancel:   { from: ["pending"],  to: "cancelled", userOnly: true },
  userEnd:  { from: ["active"],   to: "completed", userOnly: true },
};

// Mid-session auto-translation toggle. Reversible, either participant may call it.
// Only available on sessions where translation was chosen at booking (base_rate_per_min
// is set) — a session that never opted in has no captured user_lang/consultant_lang to
// translate between, and re-deriving those live is a different, larger feature.
//
// The rate is ALWAYS recomputed from base_rate_per_min, never from the current
// rate_per_min, in both directions — this guarantees the rate can only ever land on
// exactly one of two fixed values no matter how many times it's toggled, with no
// compounding rounding drift across repeated on/off cycles.
async function handleToggleTranslation(callerId: string, sessionId: string, body: unknown) {
  const enabled = (body as { enabled?: unknown })?.enabled;
  if (typeof enabled !== "boolean") {
    return NextResponse.json({ ok: false, error: "enabled must be a boolean" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();

  const { data: session } = await supabase
    .from("connect_sessions")
    .select("id, user_id, consultant_id, status, translation_enabled, rate_per_min, base_rate_per_min")
    .eq("id", sessionId)
    .single();

  if (!session) {
    return NextResponse.json({ ok: false, error: "Session not found" }, { status: 404 });
  }

  const { data: consultant } = await supabase
    .from("connect_consultants")
    .select("user_id")
    .eq("id", session.consultant_id)
    .single();

  const isConsultant = consultant?.user_id === callerId;
  const isUser       = session.user_id === callerId;
  if (!isConsultant && !isUser) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  if (session.status !== "active") {
    return NextResponse.json(
      { ok: false, error: `Cannot change translation on a session in status "${session.status}"` },
      { status: 409 }
    );
  }

  if (session.base_rate_per_min == null) {
    return NextResponse.json(
      { ok: false, error: "Translation was not set up for this session at booking — it can't be toggled." },
      { status: 400 }
    );
  }

  // Idempotent no-op against double-taps / stale UI — not an error.
  if (enabled === session.translation_enabled) {
    return NextResponse.json({
      ok: true,
      translation_enabled: session.translation_enabled,
      rate_per_min: session.rate_per_min,
    });
  }

  // #261: translation is paid by the client — each translated minute uses 1.1
  // of their bought minutes (tick route). The price itself never changes, and
  // only the client can turn it ON (it spends their minutes); either side may
  // turn it off.
  if (enabled && !isUser) {
    return NextResponse.json(
      { ok: false, error: "Only the client can turn translation on, because it uses their minutes." },
      { status: 403 }
    );
  }

  // Atomic guard: only succeeds if translation_enabled is still what we just read — the
  // loser of a concurrent double-toggle (e.g. both parties tapping at once) gets 0 rows
  // and a clean 409, and should let the winner's Realtime update reconcile its own UI
  // rather than retry blindly. Mirrors the .eq("status", session.status) pattern used
  // by the accept/decline/complete/cancel actions above.
  const { data: updatedRows, error } = await supabase
    .from("connect_sessions")
    .update({ translation_enabled: enabled })
    .eq("id", sessionId)
    .eq("status", "active")
    .eq("translation_enabled", session.translation_enabled)
    .select("id");

  if (error) {
    console.error("[sessions/toggle_translation] update failed:", error.message, "session:", sessionId);
    return NextResponse.json({ ok: false, error: "Could not update translation setting" }, { status: 500 });
  }
  if (!updatedRows || updatedRows.length === 0) {
    return NextResponse.json(
      { ok: false, error: "Translation setting changed — please try again" },
      { status: 409 }
    );
  }

  return NextResponse.json({ ok: true, translation_enabled: enabled, rate_per_min: session.rate_per_min });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await getConnectUser(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);

  // toggle_translation is handled as its own isolated path, separate from the
  // status-transition actions below (accept/decline/complete/cancel/userEnd) —
  // it doesn't change session status, so it doesn't fit the TRANSITIONS map.
  // Either participant may call it, reversibly, any number of times while active.
  if (body?.action === "toggle_translation") {
    return handleToggleTranslation(user.id, id, body);
  }
  if (body?.action === "set_notes") {
    return handleSetNotes(user.id, id, body);
  }

  const action: Action | undefined = body?.action;
  if (!action || !VALID_ACTIONS.includes(action)) {
    return NextResponse.json({ ok: false, error: "action must be one of: " + VALID_ACTIONS.join(", ") + ", toggle_translation" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();

  const { data: session } = await supabase
    .from("connect_sessions")
    .select("id, user_id, consultant_id, status, minutes_used, rate_per_min, currency_code")
    .eq("id", id)
    .single();

  if (!session) {
    return NextResponse.json({ ok: false, error: "Session not found" }, { status: 404 });
  }

  // Determine if caller is the consultant — include status for suspension check on accept.
  const { data: consultant } = await supabase
    .from("connect_consultants")
    .select("id, user_id, display_name, rate_per_min, sessions_completed, is_busy, status")
    .eq("id", session.consultant_id)
    .single();

  const isConsultant = consultant?.user_id === user.id;
  const isUser       = session.user_id === user.id;

  if (!isConsultant && !isUser) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  if (action === "accept" && consultant?.is_busy) {
    return NextResponse.json(
      { ok: false, error: "Cannot accept: already in an active session." },
      { status: 409 }
    );
  }

  // Re-check consultant status at accept time — they may have been suspended between
  // the session request being made and the moment they tap Accept.
  if (action === "accept" && consultant?.status !== "approved") {
    return NextResponse.json(
      { ok: false, error: "Account suspended — cannot accept new sessions." },
      { status: 403 }
    );
  }

  const transition = TRANSITIONS[action];
  if (!transition.from.includes(session.status)) {
    return NextResponse.json(
      { ok: false, error: `Cannot ${action} a session in status "${session.status}"` },
      { status: 409 }
    );
  }
  if (transition.consultantOnly && !isConsultant) {
    return NextResponse.json({ ok: false, error: "Only the consultant can perform this action" }, { status: 403 });
  }
  if (transition.userOnly && !isUser) {
    return NextResponse.json({ ok: false, error: "Only the session requester can perform this action" }, { status: 403 });
  }

  const updatePayload: Record<string, unknown> = { status: transition.to };
  if (action === "accept") {
    updatePayload.started_at = new Date().toISOString();
    const rawCtz = typeof body?.consultant_timezone === "string" ? body.consultant_timezone : "";
    updatePayload.consultant_timezone = rawCtz.length > 0 && rawCtz.length <= 64
      && /^[A-Za-z0-9/_+\-]{1,64}$/.test(rawCtz) ? rawCtz : "Asia/Kolkata";
  }
  if (action === "complete" || action === "decline" || action === "cancel" || action === "userEnd") { updatePayload.ended_at = new Date().toISOString(); }

  // Atomic status predicate prevents TOCTOU: if status changed between read and write
  // (e.g. concurrent tick completed the session), the update matches 0 rows and we 409.
  // We return minutes_used so that amount_charged can be set from the DB's actual value
  // (a concurrent tick may have incremented it between our read and this write).
  const { data: updatedRows, error } = await supabase
    .from("connect_sessions")
    .update(updatePayload)
    .eq("id", id)
    .eq("status", session.status)
    .select("id, minutes_used, translated_minutes, credit_minutes_used");

  if (error) {
    // 23505 = unique_violation: the partial unique index uq_connect_sessions_consultant_active
    // (WHERE status='active') rejected this accept because another concurrent accept of a
    // different session already made this consultant active.
    if (error.code === "23505") {
      return NextResponse.json(
        { ok: false, error: "Companion is already in another active session." },
        { status: 409 }
      );
    }
    return NextResponse.json({ ok: false, error: "Could not update session" }, { status: 500 });
  }
  if (!updatedRows || updatedRows.length === 0) {
    return NextResponse.json(
      { ok: false, error: `Session status has changed — cannot ${action}` },
      { status: 409 }
    );
  }

  // #281: a finished session's call ends for both people, and nobody can rejoin.
  if (action === "complete" || action === "userEnd") {
    after(() => endCallRoomForSession(supabase, id, true));
  }

  // Set consultant is_busy=true on accept, clear on complete/decline/cancel
  if (consultant) {
    if (action === "accept") {
      const { error: busyErr } = await supabase.from("connect_consultants").update({ is_busy: true }).eq("id", consultant.id);
      if (busyErr) console.error("[sessions/accept] WARN: is_busy=true write failed — consultant may appear available to other users:", busyErr.message, "consultant:", consultant.id);

      // Notify the session user that their request was accepted (email + push).
      // after(): Vercel may stop a function once the reply is sent, so an
      // un-awaited send can be lost (found in the 22 Dec #281 review).
      after(() => supabase.auth.admin.getUserById(session.user_id).then(({ data: uAuth }) => {
        const userEmail    = uAuth?.user?.email;
        const consultantName = consultant.display_name ?? "Your companion";
        const userPushToken  = uAuth?.user?.user_metadata?.expo_connect_push_token as string | undefined;

        const jobs: Promise<unknown>[] = [];

        if (userEmail) {
          jobs.push(sendSessionAcceptedEmail({
            userEmail, consultantName, sessionId: id,
          }).catch((e) => console.error("[sessions/accept] email error:", e)));
        }

        if (userPushToken) {
          jobs.push(fetch("https://exp.host/--/api/v2/push/send", {
            method:  "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({
              to:    userPushToken,
              sound: "default",
              title: "Session Accepted!",
              body:  `${consultantName} has accepted your request. Join now.`,
              data:  { session_id: id, type: "session_accepted" },
            }),
          }).catch((e) => console.error("[sessions/accept] push error:", e)));
        }

        return Promise.all(jobs);
      }).catch((e) => console.error("[sessions/accept] notify error:", e)));

    } else if (action === "complete" || action === "userEnd") {
      // Only clear is_busy when an active session ends. "decline" and "cancel" operate on
      // pending sessions which never set is_busy=true; clearing it here would unblock a
      // consultant who is legitimately busy with a separate active session.
      await supabase.from("connect_consultants").update({ is_busy: false }).eq("id", consultant.id);

    } else if (action === "decline") {
      // Notify the session user their request was declined (best-effort push, non-blocking).
      // NOTE: decline acts on a pending session — is_busy was never set, so no clear needed.
      after(() => supabase.auth.admin.getUserById(session.user_id).then(({ data: uAuth }) => {
        const pushToken = uAuth?.user?.user_metadata?.expo_connect_push_token as string | undefined;
        if (!pushToken) return;
        return fetch("https://exp.host/--/api/v2/push/send", {
          method:  "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            to:    pushToken,
            sound: "default",
            title: "Session Request Declined",
            body:  "The companion is unavailable right now. Try another or check back later.",
            data:  { session_id: id, type: "session_declined" },
          }),
        });
      }).catch((e) => console.error("[sessions/decline] push error:", e)));

    } else if (action === "cancel") {
      // Notify the consultant that the user cancelled so they don't wait on a dead request.
      // cancel acts on a pending session — is_busy was never set, so no clear needed.
      after(() => supabase.auth.admin.getUserById(consultant.user_id).then(({ data: cAuth }) => {
        const pushToken = cAuth?.user?.user_metadata?.expo_push_token as string | undefined;
        if (!pushToken) return;
        return fetch("https://exp.host/--/api/v2/push/send", {
          method:  "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            to:    pushToken,
            sound: "default",
            title: "Session Request Cancelled",
            body:  "The user has cancelled their session request.",
            data:  { session_id: id, type: "session_cancelled" },
          }),
        });
      }).catch((e) => console.error("[sessions/cancel] push error:", e)));
    }
  }

  // Credit consultant earnings on manual completion (minutes_used > 0).
  // Use the fresh minutes_used from the RETURNING clause — the DB's actual value at the moment
  // the status was locked to "completed". This is always >= session.minutes_used read above
  // (a concurrent tick may have incremented it between our read and this write).
  const freshMinutes = Number(updatedRows?.[0]?.minutes_used ?? session.minutes_used);
  if ((action === "complete" || action === "userEnd") && consultant && freshMinutes > 0) {
    // #261: the session's own price (what the user paid) — 0 is a real "free"
    // price, so only a MISSING rate falls back to the companion's current one.
    const lockedRate = session.rate_per_min != null ? Number(session.rate_per_min) : Number(consultant.rate_per_min);
    const terms      = await getSessionPriceTerms(supabase, id, consultant.id); // #281 chat/audio/video
    const freshTranslated = Number(updatedRows?.[0]?.translated_minutes ?? 0);
    const freshCreditRaw  = updatedRows?.[0]?.credit_minutes_used;
    const freshCredit     = freshCreditRaw != null ? Number(freshCreditRaw) : undefined;
    const split = splitForSession(terms, freshMinutes, lockedRate, freshTranslated, freshCredit);

    // The user owes this regardless of whether the consultant-credit step
    // below succeeds — write it unconditionally, first. This is the manual
    // "End Session" path (the most common way a session completes) — found
    // in the 2026-08-14 pre-release review to still be using raw, unrounded
    // amount_charged/platform_fee math (the exact P1-4 float bug) instead of
    // the shared money.ts split every other completion path already uses.
    await supabase.from("connect_sessions")
      .update({ amount_charged: split.amountCharged, platform_fee: split.platformFee, credit_minutes_used: split.creditMinutes })
      .eq("id", id)
      .eq("status", "completed");

    // Durable credit — see [[code_review_audit_2026_08_14]]. Writes a ledger
    // row before attempting the wallet upsert + earnings RPC, so a transient
    // failure no longer silently, permanently loses the consultant's
    // earnings — the settlement cron (connect-settle-earnings) retries any
    // unsettled row indefinitely. Writes consultant_credited + increments
    // sessions_completed internally on success. This route was found in the
    // same review to still have its own inline log-and-give-up version of
    // this exact pattern, with no retry path — the bug the earlier
    // fb4e001 commit ("make consultant payouts durable") intended to close
    // everywhere but missed on this specific, very common route.
    await creditConsultantDurably({
      supabase,
      sessionId: id,
      consultantId: consultant.id,
      consultantUserId: consultant.user_id,
      earnings: split.consultantCredited,
      logTag: "[sessions/complete]",
    });

    // Session statement (user), earnings (companion), revenue (Imotara) — the
    // same shared step every other ending uses; it also writes the session
    // notes first when both people said yes (#282). In after() so the sends
    // finish after the reply.
    after(() => sendCompletionEmails(supabase, {
      sessionId:    id,
      userId:       session.user_id,
      consultantId: consultant.id,
      minutesUsed:  freshMinutes,
      split,
      currency:     session.currency_code ?? "INR",
    }));
  } else if (action === "complete" || action === "userEnd") {
    // Ended before the first billed minute: no statement, but a chat may still
    // have happened — notes are written (and charged) only if both said yes.
    after(() => finishSessionNotes(supabase, id).then(() => undefined));
  }

  return NextResponse.json({ ok: true, status: transition.to });
}
