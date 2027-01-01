// GET   /api/connect/sessions/[id]
// PATCH /api/connect/sessions/[id]
// Auth required. Session participants read or update session status.
// PATCH body: { action: "accept" | "confirm" | "start" | "decline" | "complete" | "cancel" | "userEnd" }
// #331 scheduled bookings: "confirm" = companion says yes (nothing starts),
// "start" = companion starts it at the meeting time. An older app's "accept"
// on a booking confirms it early, or starts it inside the start window.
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
import { sendSessionConfirmedEmail } from "@/lib/connect/mailer";
import { startState, formatWhen, START_EARLY_MIN } from "@/lib/connect/scheduled";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import { extraPrice, canPay } from "@/lib/imotara/tokenCharge";

/** A safe IANA time-zone name from the request, or null. */
function cleanTz(raw: unknown): string | null {
  const v = typeof raw === "string" ? raw : "";
  return v.length > 0 && v.length <= 64 && /^[A-Za-z0-9/_+\-]{1,64}$/.test(v) ? v : null;
}

/**
 * #331: the companion says yes to a booking. Only confirmed_at (and the
 * companion's time zone) change — the session stays pending, nothing is
 * billed and the companion is not marked busy. Idempotent.
 */
async function confirmBooking(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  session: { id: string; user_id: string; scheduled_at: string | null; confirmed_at: string | null; user_timezone?: string | null },
  consultantName: string | null,
  ctz: string | null,
): Promise<{ ok: true; at: string } | { ok: false; res: NextResponse }> {
  if (session.confirmed_at) return { ok: true, at: session.confirmed_at };
  const at = new Date().toISOString();
  const { data: rows, error } = await supabase
    .from("connect_sessions")
    .update({ confirmed_at: at, consultant_timezone: ctz ?? "Asia/Kolkata" })
    .eq("id", session.id)
    .eq("status", "pending")
    .is("confirmed_at", null)
    .select("id");
  if (error) {
    console.error("[sessions/confirm] update failed:", error.message, "session:", session.id);
    return { ok: false, res: NextResponse.json({ ok: false, error: "Could not confirm the booking. Please try again." }, { status: 500 }) };
  }
  if (!rows || rows.length === 0) {
    return { ok: false, res: NextResponse.json({ ok: false, error: "Session status has changed — cannot confirm" }, { status: 409 }) };
  }
  const name = consultantName ?? "Your companion";
  const whenUser = session.scheduled_at ? formatWhen(session.scheduled_at, session.user_timezone) : "";
  after(() => supabase.auth.admin.getUserById(session.user_id).then(({ data: u }) => {
    const jobs: Promise<unknown>[] = [];
    const email = u?.user?.email;
    if (email) {
      jobs.push(sendSessionConfirmedEmail({ userEmail: email, consultantName: name, sessionId: session.id, when: whenUser })
        .catch((e) => console.error("[sessions/confirm] email error:", e)));
    }
    const token = u?.user?.user_metadata?.expo_connect_push_token as string | undefined;
    if (token) {
      jobs.push(fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          to: token, sound: "default",
          title: "Booking confirmed",
          body: `${name} confirmed your session for ${whenUser}.`,
          data: { session_id: session.id, type: "session_confirmed" },
        }),
      }).catch((e) => console.error("[sessions/confirm] push error:", e)));
    }
    return Promise.all(jobs);
  }).catch((e) => console.error("[sessions/confirm] notify error:", e)));
  return { ok: true, at };
}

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
      "id, user_id, consultant_id, type, status, scheduled_note, scheduled_at, scheduled_duration_min, confirmed_at, " +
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
  // #361 step 20: tokens on ⇒ notes for EVERY session at 25 tokens per 30 minutes (any currency, any companion).
  if (tokensEnabled()) {
    return {
      notes_available: true,
      notes_user_ok: data.notes_user_ok === true,
      notes_companion_ok: data.notes_companion_ok === true,
      notes_on: notesAgreed(data),
      notes_status: data.notes_status ?? "off",
      notes_charge: null,
      notes_estimate_30min: null,
      notes_tokens_30min: await extraPrice(supabase as never, "connectNotesPer30Min"),
    };
  }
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
  if (!tokensEnabled() && (s.currency_code ?? "INR") !== "INR") {
    return NextResponse.json({ ok: false, error: "Session notes are not available for this session yet" }, { status: 409 });
  }
  // #361 step 20: tokens on ⇒ the person turning notes on must hold at least one 30-minute block (25).
  if (tokensEnabled() && isUser && body.on === true) {
    const need = await extraPrice(supabase as never, "connectNotesPer30Min");
    if (need > 0 && (await canPay(supabase as never, userId, need)) === false) {
      return NextResponse.json({ ok: false, error: "needs_tokens", code: "needs_tokens", need }, { status: 402 });
    }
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

const VALID_ACTIONS = ["accept", "confirm", "start", "decline", "complete", "cancel", "userEnd"] as const;
type Action = typeof VALID_ACTIONS[number];

const TRANSITIONS: Record<Action, { from: string[]; to: string; consultantOnly?: boolean; userOnly?: boolean }> = {
  accept:   { from: ["pending"],  to: "active",    consultantOnly: true },
  confirm:  { from: ["pending"],  to: "pending",   consultantOnly: true }, // #331 (handled below)
  start:    { from: ["pending"],  to: "active",    consultantOnly: true }, // #331 scheduled only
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
  // #361 step 20: tokens on ⇒ translation costs 1 token a minute (tick route); turning it on needs 1 minute's worth.
  if (enabled && tokensEnabled()) {
    const need = await extraPrice(supabase as never, "translationPerMinute");
    if (need > 0 && (await canPay(supabase as never, callerId, need)) === false) {
      return NextResponse.json({ ok: false, error: "needs_tokens", code: "needs_tokens", need }, { status: 402 });
    }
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

  const requested: Action | undefined = body?.action;
  if (!requested || !VALID_ACTIONS.includes(requested)) {
    return NextResponse.json({ ok: false, error: "action must be one of: " + VALID_ACTIONS.join(", ") + ", toggle_translation" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();

  const { data: session } = await supabase
    .from("connect_sessions")
    .select("id, user_id, consultant_id, type, status, minutes_used, rate_per_min, currency_code, scheduled_at, scheduled_duration_min, confirmed_at, user_timezone")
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

  // Only the companion may accept/confirm/start — checked first so the client
  // never learns the companion's busy/suspended state (review 25 Dec).
  if (TRANSITIONS[requested].consultantOnly && !isConsultant) {
    return NextResponse.json({ ok: false, error: "Only the consultant can perform this action" }, { status: 403 });
  }

  const startsNow = requested === "accept" || requested === "start";
  if (startsNow && consultant?.is_busy && !(session.type === "scheduled" && requested === "accept" && startState(session) === "too_early")) {
    return NextResponse.json(
      { ok: false, error: "Cannot accept: already in an active session." },
      { status: 409 }
    );
  }

  // Re-check consultant status at accept time — they may have been suspended between
  // the session request being made and the moment they tap Accept.
  if ((startsNow || requested === "confirm") && consultant?.status !== "approved") {
    return NextResponse.json(
      { ok: false, error: "Account suspended — cannot accept new sessions." },
      { status: 403 }
    );
  }

  const transition0 = TRANSITIONS[requested];
  if (!transition0.from.includes(session.status)) {
    return NextResponse.json(
      { ok: false, error: `Cannot ${requested} a session in status "${session.status}"` },
      { status: 409 }
    );
  }
  if (transition0.consultantOnly && !isConsultant) {
    return NextResponse.json({ ok: false, error: "Only the consultant can perform this action" }, { status: 403 });
  }
  if (transition0.userOnly && !isUser) {
    return NextResponse.json({ ok: false, error: "Only the session requester can perform this action" }, { status: 403 });
  }

  // ── #331 scheduled bookings ────────────────────────────────────────────
  let action: Action = requested;
  if (requested === "confirm" || requested === "start") {
    if (session.type !== "scheduled") {
      return NextResponse.json({ ok: false, error: "Only a booked session can be confirmed or started." }, { status: 400 });
    }
  }
  if (session.type === "scheduled" && (requested === "accept" || requested === "confirm" || requested === "start")) {
    const ctz = cleanTz(body?.consultant_timezone);
    const when = (iso: string) => formatWhen(iso, ctz ?? undefined);
    const state = startState(session);
    if (state === "missed") {
      return NextResponse.json({ ok: false, code: "scheduled_missed", error: "This booking's time has passed." }, { status: 409 });
    }
    // Saying yes early: record it, start nothing. An older app sends "accept"
    // and treats ok:true as "session running", so it gets ok:false with a
    // message it shows as is (its list removes the card; it comes back on refresh).
    if (requested === "confirm" || (requested === "accept" && state === "too_early")) {
      const confirmed = await confirmBooking(supabase, session, consultant?.display_name ?? null, ctz);
      if (!confirmed.ok) return confirmed.res;
      const at = session.scheduled_at as string;
      const message = `Confirmed for ${when(at)}. You can start it from ${START_EARLY_MIN} minutes before.`;
      if (requested === "accept") {
        return NextResponse.json({ ok: false, code: "scheduled_confirmed", confirmed_at: confirmed.at, error: message }, { status: 409 });
      }
      return NextResponse.json({ ok: true, status: "pending", confirmed_at: confirmed.at, message });
    }
    if (requested === "start" && state === "too_early") {
      const opens = new Date(Date.parse(session.scheduled_at as string) - START_EARLY_MIN * 60_000).toISOString();
      return NextResponse.json(
        { ok: false, code: "scheduled_too_early", error: `You can start this session from ${when(opens)}.` },
        { status: 409 },
      );
    }
    // Inside the window: "accept" and "start" both start it now.
    action = "start";
  }

  const transition = TRANSITIONS[action];
  const updatePayload: Record<string, unknown> = { status: transition.to };
  if (action === "accept" || action === "start") {
    updatePayload.started_at = new Date().toISOString();
    updatePayload.consultant_timezone = cleanTz(body?.consultant_timezone) ?? "Asia/Kolkata";
    if (action === "start" && !session.confirmed_at) updatePayload.confirmed_at = updatePayload.started_at;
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
        { ok: false, error: action === "start"
            ? "Could not start: one of you is in another session right now."
            : "Companion is already in another active session." },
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
    if (action === "accept" || action === "start") {
      const startedBooking = action === "start";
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
            userEmail, consultantName, sessionId: id, started: startedBooking,
          }).catch((e) => console.error("[sessions/accept] email error:", e)));
        }

        if (userPushToken) {
          jobs.push(fetch("https://exp.host/--/api/v2/push/send", {
            method:  "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({
              to:    userPushToken,
              sound: "default",
              title: startedBooking ? "Your session is starting" : "Session Accepted!",
              body:  startedBooking
                ? `${consultantName} has started your booked session. Join now.`
                : `${consultantName} has accepted your request. Join now.`,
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
            title: session.confirmed_at ? "Booked session cancelled" : "Session Request Declined",
            body:  session.confirmed_at
              ? "Your companion had to cancel the booked session. Nothing was charged. You can book another time."
              : "The companion is unavailable right now. Try another or check back later.",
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
            title: session.confirmed_at ? "Booked session cancelled" : "Session Request Cancelled",
            body:  session.confirmed_at
              ? "The client cancelled a booked session. Nothing was charged."
              : "The user has cancelled their session request.",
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
