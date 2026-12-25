// POST /api/connect/wallet/recharge/create
// Auth required. Creates a Razorpay order for recharging the Connect wallet.
// Body: { consultant_id, minutes, currency_code? }
// Returns: { razorpay_order_id, amount_paise, amount, currency, minutes, breakdown }

export const maxDuration = 30;

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { getTodaysCallCharges } from "@/lib/connect/callPricingServer";
import { normalizeSessionMode, pricePerMin, parseCallRate } from "@/lib/connect/callPricing";
import { callsEnabled } from "@/lib/connect/callsEnabled";
import { applyDoctorRule, viewerCountryOf } from "@/lib/connect/doctors";
import { getConnectScope, applyConsultantVisibility } from "@/lib/connect/scope";

const RAZORPAY_KEY_ID     = process.env.RAZORPAY_KEY_ID     ?? "";
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET ?? "";

// Hardcoded fallback exchange rates to INR (updated daily via cron)
const FALLBACK_RATES: Record<string, number> = {
  INR: 1, USD: 83.5, EUR: 90.2, GBP: 105.8, AED: 22.7, SGD: 61.9, AUD: 54.3,
};

async function getExchangeRates(supabase: ReturnType<typeof getSupabaseAdmin>): Promise<Record<string, number>> {
  try {
    const { data } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "exchange_rates")
      .single();
    if (data?.value) return data.value as Record<string, number>;
  } catch {
    // fall through to defaults
  }
  return FALLBACK_RATES;
}

export async function POST(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });

  const { consultant_id, minutes } = body;
  // #281: the user may buy minutes OF A MODE (audio/video). They land in the
  // same one balance with this companion (owner 21 Dec), stored in chat-minute
  // units: minutes_credited = amount ÷ chat price.
  const buyMode = normalizeSessionMode(body.mode);
  if (buyMode !== "chat" && !callsEnabled()) {
    return NextResponse.json({ ok: false, error: "Audio and video sessions are not available yet." }, { status: 400 });
  }

  if (!consultant_id) {
    return NextResponse.json({ ok: false, error: "consultant_id required" }, { status: 400 });
  }
  const minutesNum = Number(minutes);
  if (!Number.isFinite(minutesNum) || !Number.isInteger(minutesNum) || minutesNum < 1 || minutesNum > 1000) {
    return NextResponse.json({ ok: false, error: "minutes must be a whole number between 1 and 1000" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();

  // The same visibility rules as booking (sessions POST): never sell minutes for a
  // companion this caller could not book — an org's private companion, or a doctor
  // the viewer's country may not see (#310) — or the minutes are stranded after payment.
  let consultantQuery = supabase
    .from("connect_consultants")
    .select("id, rate_per_min, rate_per_min_audio, rate_per_min_video, session_types, currency_code, display_name")
    .eq("id", consultant_id)
    .eq("status", "approved")
    .neq("visibility", "family_only"); // #309: never sell minutes for someone only their family can reach
  consultantQuery = applyConsultantVisibility(consultantQuery, await getConnectScope(req));
  consultantQuery = applyDoctorRule(consultantQuery, viewerCountryOf(req.headers));
  const { data: consultant } = await consultantQuery.maybeSingle();

  if (!consultant) {
    return NextResponse.json({ ok: false, error: "Consultant not found" }, { status: 404 });
  }

  // A consultant who has deliberately set rate_per_min to 0 is free — skip
  // Razorpay entirely rather than trying to create a ₹0 order (which
  // Razorpay itself would reject, same as any sub-₹1 order below). Insert
  // the recharge as already-completed; there is nothing to verify.
  // #281: paid audio/video needs a chat price to count the balance in — a
  // free companion cannot sell call minutes in phase 1 (design note §2).
  if (buyMode !== "chat" && !(Number(consultant.rate_per_min) > 0)) {
    return NextResponse.json({ ok: false, error: "This companion does not offer this kind of session." }, { status: 400 });
  }

  if (Number(consultant.rate_per_min) === 0) {
    const { data: freeRecharge, error: freeInsertError } = await supabase
      .from("connect_recharges")
      .insert({
        user_id:           user.id,
        consultant_id,
        amount:            0,
        currency_code:     consultant.currency_code,
        amount_inr:        0,
        minutes_credited:  minutesNum,
        platform_fee:      0,
        consultant_credit: 0,
        status:            "completed",
        completed_at:      new Date().toISOString(),
      })
      .select("id")
      .single();

    if (freeInsertError) {
      console.error("[recharge/create] free-recharge insert failed:", freeInsertError.message);
      return NextResponse.json({ ok: false, error: "Failed to add free minutes. Please try again." }, { status: 500 });
    }

    return NextResponse.json({
      ok:               true,
      free:             true,
      minutes_credited: minutesNum,
      breakdown: {
        consultant_name: consultant.display_name,
        rate_per_min:    0,
        currency:        consultant.currency_code,
        minutes:         minutesNum,
        total:           0,
      },
    });
  }

  const rates = await getExchangeRates(supabase);
  const ratePerMin   = Number(consultant.rate_per_min);
  const currency     = consultant.currency_code;

  // #281: a mode purchase needs the companion to offer that mode with a price,
  // and today's call charge (no guessed price).
  let modeMinutePrice: number | null = null;
  if (buyMode !== "chat") {
    const offers = Array.isArray(consultant.session_types) && consultant.session_types.includes(buyMode);
    // A missing price must never become ₹0 (the companion would earn nothing).
    const modeRate = parseCallRate(buyMode === "video" ? consultant.rate_per_min_video : consultant.rate_per_min_audio);
    if (!offers || modeRate === null || !(ratePerMin > 0)) {
      return NextResponse.json({ ok: false, error: "This companion does not offer this kind of session." }, { status: 400 });
    }
    const todays = await getTodaysCallCharges(supabase);
    const fx = rates[currency] ?? FALLBACK_RATES[currency];
    if (!todays || !fx || fx <= 0) {
      return NextResponse.json({ ok: false, error: "Call prices are temporarily unavailable. Please try again later." }, { status: 503 });
    }
    modeMinutePrice = pricePerMin(buyMode, modeRate, todays[buyMode] / fx);
  }

  // Total amount user pays (consultant currency)
  const totalAmount  = modeMinutePrice !== null
    ? +(modeMinutePrice * Number(minutes)).toFixed(2)
    : ratePerMin * Number(minutes);
  // Chat-minute units credited (one balance per companion).
  const creditUnits  = modeMinutePrice !== null
    ? +(totalAmount / ratePerMin).toFixed(2)
    : Number(minutes);
  // #261: the Imotara/companion split is made PER SESSION with that
  // companion's own platform fee (connect_sessions.platform_fee /
  // consultant_credited) — a purchase has no split yet. These columns are
  // kept at 0 so no fee figure sits on a row the paying user can read.
  const platformFee       = 0;
  const consultantCredit  = 0;

  // Convert to INR for Razorpay (which only accepts INR for domestic).
  // Do NOT fall back to 1 for unknown currencies — a 1:1 rate would silently undercharge
  // users for non-INR consultants (e.g. USD treated as INR = 83x undercharge).
  const rateToINR = rates[currency] ?? FALLBACK_RATES[currency];
  if (!rateToINR || rateToINR <= 0) {
    console.error("[recharge/create] no exchange rate for currency:", currency);
    return NextResponse.json({ ok: false, error: "Exchange rate temporarily unavailable. Please try again." }, { status: 503 });
  }
  const amountINR    = totalAmount * rateToINR;

  // #281 (owner 21 Dec): the audio/video call charge is fixed at PURCHASE —
  // stored on this recharge in the companion's currency. A missing dollar
  // rate never blocks a chat purchase; the columns simply stay empty and the
  // session falls back to that day's charge.
  // Only once calls are switched on (the v46 columns exist from then on).
  const todaysCalls  = callsEnabled() ? await getTodaysCallCharges(supabase) : null;
  const callAudio    = todaysCalls ? +(todaysCalls.audio / rateToINR).toFixed(4) : null;
  const callVideo    = todaysCalls ? +(todaysCalls.video / rateToINR).toFixed(4) : null;
  const amountPaise  = Math.round(amountINR * 100); // Razorpay uses paise

  if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
    return NextResponse.json({ ok: false, error: "Payment gateway not configured" }, { status: 503 });
  }

  if (amountPaise < 100) {
    return NextResponse.json({ ok: false, error: "Minimum payment amount is ₹1. Please check the consultant's rate and try again." }, { status: 400 });
  }

  // Razorpay domestic transactions are capped at ₹5,00,000 per order. Guard here to
  // return a friendly 400 instead of a cryptic Razorpay 4xx at order creation time.
  const RAZORPAY_MAX_PAISE = 50_000_000; // ₹5,00,000
  if (amountPaise > RAZORPAY_MAX_PAISE) {
    return NextResponse.json(
      { ok: false, error: "Maximum single recharge is ₹5,00,000. Please reduce the number of minutes." },
      { status: 400 }
    );
  }

  const auth = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString("base64");
  const receipt = `connect_${user.id.slice(0, 8)}_${Date.now()}`;

  const orderRes = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount:   amountPaise,
      currency: "INR",
      receipt,
      notes:    { consultant_id, user_id: user.id, minutes: String(minutes) },
    }),
  });

  if (!orderRes.ok) {
    const txt = await orderRes.text();
    console.error("[recharge/create] Razorpay error:", txt);
    return NextResponse.json({ ok: false, error: "Payment processing failed. Please try again." }, { status: 502 });
  }

  const order = await orderRes.json();

  // Persist pending recharge — must succeed before returning order to client
  const pendingRow = {
    user_id:             user.id,
    consultant_id,
    razorpay_order_id:   order.id,
    amount:              totalAmount,
    currency_code:       currency,
    amount_inr:          +amountINR.toFixed(4), // INR equivalent at order-creation time — used by verify for invoice
    minutes_credited:    creditUnits,
    platform_fee:        platformFee,
    consultant_credit:   consultantCredit,
    ...(todaysCalls ? { call_charge_audio_per_min: callAudio, call_charge_video_per_min: callVideo } : {}),
    status:              "pending",
  };
  // What the person bought, for the receipt + tax invoice (SQL v48). If those
  // columns do not exist yet, save without them — never block a purchase.
  // ⚠️ The API reports a missing column as PGRST204 ("not in the schema
  // cache"), not Postgres 42703 — checking only 42703 broke every purchase
  // in the 22 Dec local test.
  let { error: insertError } = await supabase.from("connect_recharges")
    .insert({ ...pendingRow, bought_mode: buyMode, bought_minutes: minutesNum });
  if (insertError && (insertError.code === "PGRST204" || insertError.code === "42703")) {
    ({ error: insertError } = await supabase.from("connect_recharges").insert(pendingRow));
  }
  // #332 P12a: an earlier checkout the person closed without paying held the
  // pending slot for 30–60 min ("already in progress", and no way to cancel).
  // Release it — mark it failed — and try once more. Safe: if that earlier
  // payment still completes, verify and the webhook both accept a 'failed'
  // row and credit it. Only rows older than 15 s, so a double tap still gets
  // the 409 instead of two checkouts.
  if (insertError?.code === "23505") {
    const { data: released } = await supabase.from("connect_recharges")
      .update({ status: "failed" })
      .eq("user_id", user.id)
      .eq("consultant_id", consultant_id)
      .eq("status", "pending")
      .lt("created_at", new Date(Date.now() - 15_000).toISOString())
      .select("id");
    if (released && released.length > 0) {
      ({ error: insertError } = await supabase.from("connect_recharges")
        .insert({ ...pendingRow, bought_mode: buyMode, bought_minutes: minutesNum }));
      if (insertError && (insertError.code === "PGRST204" || insertError.code === "42703")) {
        ({ error: insertError } = await supabase.from("connect_recharges").insert(pendingRow));
      }
    }
  }
  if (insertError) {
    // 23505: partial unique index uq_connect_recharges_user_consultant_pending prevented this insert.
    // Another recharge is already pending for this user+consultant pair — prevent double-payment.
    if (insertError.code === "23505") {
      return NextResponse.json(
        { ok: false, error: "A payment for this companion was started a moment ago. Please finish it, or try again in a few seconds." },
        { status: 409 }
      );
    }
    console.error("[recharge/create] insert failed:", insertError.message);
    return NextResponse.json({ ok: false, error: "Failed to create recharge record. Please try again." }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    razorpay_order_id:   order.id,
    razorpay_key_id:     RAZORPAY_KEY_ID,
    amount_paise:        amountPaise,
    amount:              totalAmount,
    currency:            currency,
    minutes:             Number(minutes),
    breakdown: {
      consultant_name:  consultant.display_name,
      rate_per_min:     modeMinutePrice ?? ratePerMin,
      mode:             buyMode,
      currency,
      minutes:          Number(minutes),
      total:            totalAmount,
    },
  });
}
