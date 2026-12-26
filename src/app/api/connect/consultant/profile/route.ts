
// GET  /api/connect/consultant/profile — own profile (any status)
// PATCH /api/connect/consultant/profile — update own profile fields
// Auth required.

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { callsEnabled } from "@/lib/connect/callsEnabled";
import { parseCallRate } from "@/lib/connect/callPricing";
import { currentConsultant } from "@/lib/connect/currentConsultant";

const SUPPORTED_CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SGD", "AUD"];
// The full 22 languages Imotara advertises (see src/content/help/languages-and-voice.md) —
// "id" (Indonesian) was missing here, silently blocking it as a preferred_lang even
// though the main app fully supports it.
const SUPPORTED_LANGS      = ["en","hi","bn","mr","ta","te","gu","pa","kn","ml","or","ur","ar","he","ru","zh","ja","es","fr","de","pt","id"];

export async function GET(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  // #305: the current entry — an account may also hold old deleted ones.
  const { data, error } = await currentConsultant<Record<string, unknown>>(supabase, user.id, "*");

  if (error || !data) {
    return NextResponse.json({ ok: false, error: "Profile not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, consultant: data });
}

export async function PATCH(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });

  const allowed = [
    "bio", "expertise_tags", "languages", "rate_per_min",
    "currency_code", "availability_note", "availability_windows", "photo_url", "display_name",
    "expo_push_token", // push token registered by mobile app for session-request notifications
    "preferred_lang",  // primary language for Connect sessions
    "is_online",       // consultant online/offline toggle from the dashboard
    // #281: audio/video prices — only while calls are switched on
    ...(callsEnabled() ? ["rate_per_min_audio", "rate_per_min_video"] : []),
  ];
  const updates: Record<string, unknown> = {};
  for (const key of allowed) {
    if (key in body) updates[key] = body[key];
  }

  if ("display_name" in updates) {
    const dn = typeof updates.display_name === "string" ? (updates.display_name as string).trim() : "";
    if (!dn || dn.length > 100) {
      return NextResponse.json({ ok: false, error: "display_name must be 1–100 characters" }, { status: 400 });
    }
    updates.display_name = dn;
  }
  if ("bio" in updates) {
    const bioVal = typeof updates.bio === "string" ? (updates.bio as string).trim() : "";
    if (!bioVal || bioVal.length > 500) {
      return NextResponse.json({ ok: false, error: "bio must be 1–500 characters" }, { status: 400 });
    }
    updates.bio = bioVal;
  }
  if ("availability_note" in updates && typeof updates.availability_note === "string" && (updates.availability_note as string).length > 500) {
    return NextResponse.json({ ok: false, error: "availability_note max 500 chars" }, { status: 400 });
  }
  if ("expo_push_token" in updates && typeof updates.expo_push_token === "string" && (updates.expo_push_token as string).length > 200) {
    return NextResponse.json({ ok: false, error: "expo_push_token too long" }, { status: 400 });
  }
  if ("currency_code" in updates && !SUPPORTED_CURRENCIES.includes(updates.currency_code as string)) {
    return NextResponse.json({ ok: false, error: "Unsupported currency" }, { status: 400 });
  }
  // #261 F3: earnings are stored as a plain amount in the companion's
  // currency. Once any client has paid for minutes or anything has been
  // earned, switching currency would re-label that money (₹5,000 earned →
  // "$5,000" payable). Locked from then on; the Imotara team can change it.
  if ("currency_code" in updates) {
    const supabaseLock = getSupabaseAdmin();
    const { data: me } = await currentConsultant<{ id: string; currency_code: string }>(supabaseLock, user.id, "id, currency_code");
    if (me && updates.currency_code !== me.currency_code) {
      const [{ count: paidCount, error: paidErr }, { data: wallet, error: walletErr }] = await Promise.all([
        supabaseLock
          .from("connect_recharges")
          .select("id", { count: "exact", head: true })
          .eq("consultant_id", me.id)
          .eq("status", "completed")
          .gt("amount", 0),
        supabaseLock
          .from("connect_wallet")
          .select("earned_amount, pending_payout")
          .eq("user_id", user.id)
          .maybeSingle(),
      ]);
      if (paidErr || walletErr) {
        return NextResponse.json({ ok: false, error: "Could not check your earnings. Please try again." }, { status: 503 });
      }
      const hasMoney = (paidCount ?? 0) > 0
        || Number(wallet?.earned_amount ?? 0) > 0
        || Number(wallet?.pending_payout ?? 0) > 0;
      if (hasMoney) {
        return NextResponse.json(
          { ok: false, error: "Your currency can't be changed after clients have paid for sessions with you. Please write to social@imotara.com if you need to change it." },
          { status: 409 }
        );
      }
    }
  }
  if ("rate_per_min" in updates) {
    // Whole numbers only, or exactly 0 for a free companion — see the
    // register route for why (fractional rates can round to a per-session
    // total below Razorpay's own ₹1 minimum, making the companion silently
    // unbookable).
    const rateNum = Number(updates.rate_per_min);
    if (isNaN(rateNum) || rateNum < 0 || rateNum > 10000 || (rateNum !== 0 && !Number.isInteger(rateNum))) {
      return NextResponse.json({ ok: false, error: "rate_per_min must be 0 (free) or a whole number from 1 to 10000" }, { status: 400 });
    }
  }
  for (const k of ["rate_per_min_audio", "rate_per_min_video"]) {
    if (k in updates) {
      const r = parseCallRate(updates[k]);
      if (r === null) {
        return NextResponse.json({ ok: false, error: "Call prices must be a whole number from 1 to 10000" }, { status: 400 });
      }
      updates[k] = r;
    }
  }
  if ("preferred_lang" in updates && !SUPPORTED_LANGS.includes(updates.preferred_lang as string)) {
    return NextResponse.json({ ok: false, error: "Unsupported language code" }, { status: 400 });
  }
  if ("is_online" in updates && typeof updates.is_online !== "boolean") {
    return NextResponse.json({ ok: false, error: "is_online must be a boolean" }, { status: 400 });
  }
  if ("availability_windows" in updates) {
    const aw = updates.availability_windows;
    if (!Array.isArray(aw) || aw.length > 28 || JSON.stringify(aw).length > 8192) {
      return NextResponse.json({ ok: false, error: "Invalid availability_windows" }, { status: 400 });
    }
    // Shape matches the profile-edit UI (mobile ConnectScreen.tsx:3895):
    // { day: "Monday", start: "09:00", end: "17:00" } — singular day, plain
    // start/end. Previously required start_time/end_time, rejecting every
    // edit — see docs/connect_availability_windows_bug for detail.
    const ALLOWED_DAYS = new Set(["monday","tuesday","wednesday","thursday","friday","saturday","sunday"]);
    const TIME_RE = /^\d{2}:\d{2}$/;
    const ALLOWED_WIN_KEYS = new Set(["day","start","end"]);
    for (const w of aw) {
      if (!w || typeof w !== "object" || Array.isArray(w)) {
        return NextResponse.json({ ok: false, error: "Each availability_windows entry must be an object" }, { status: 400 });
      }
      for (const k of Object.keys(w as Record<string, unknown>)) {
        if (!ALLOWED_WIN_KEYS.has(k)) {
          return NextResponse.json({ ok: false, error: `availability_windows: unexpected key '${k}'` }, { status: 400 });
        }
      }
      const win = w as Record<string, unknown>;
      if (typeof win.day !== "string" || !ALLOWED_DAYS.has(win.day.toLowerCase())) {
        return NextResponse.json({ ok: false, error: "availability_windows: day must be a day of the week" }, { status: 400 });
      }
      if (typeof win.start !== "string" || !TIME_RE.test(win.start)) {
        return NextResponse.json({ ok: false, error: "availability_windows: start must be HH:MM" }, { status: 400 });
      }
      if (typeof win.end !== "string" || !TIME_RE.test(win.end)) {
        return NextResponse.json({ ok: false, error: "availability_windows: end must be HH:MM" }, { status: 400 });
      }
    }
  }
  if ("languages" in updates) {
    const langs = updates.languages;
    if (!Array.isArray(langs) || langs.length === 0 || langs.length > 20 || langs.some((l) => typeof l !== "string" || l.length > 20)) {
      return NextResponse.json({ ok: false, error: "languages: 1–20 items, each max 20 characters" }, { status: 400 });
    }
  }
  if ("expertise_tags" in updates) {
    const tags = updates.expertise_tags;
    if (!Array.isArray(tags) || tags.length === 0 || tags.length > 20 || tags.some((t) => typeof t !== "string" || t.length > 50)) {
      return NextResponse.json({ ok: false, error: "expertise_tags: 1–20 items, each max 50 characters" }, { status: 400 });
    }
  }
  if ("photo_url" in updates) {
    const u = updates.photo_url;
    if (u !== null && u !== undefined && u !== "") {
      const uStr = String(u).trim();
      if (!uStr.toLowerCase().startsWith("https://")) {
        return NextResponse.json({ ok: false, error: "photo_url must be a valid https:// URL or null" }, { status: 400 });
      }
      if (uStr.length > 512) {
        return NextResponse.json({ ok: false, error: "photo_url must be at most 512 characters" }, { status: 400 });
      }
    }
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ ok: false, error: "No updatable fields provided" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();

  // Verify the profile exists and fetch status — used to guard is_online below.
  const { data: existing } = await currentConsultant<{ id: string; status: string }>(supabase, user.id, "id, status");
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Consultant profile not found" }, { status: 404 });
  }

  // Only approved consultants may set themselves online. A pending/rejected/suspended
  // consultant setting is_online=true would make them appear available in online-filtered
  // queries, bypassing the approved-only guard that exists on /consultant/status.
  if ("is_online" in updates && updates.is_online === true && existing.status !== "approved") {
    return NextResponse.json({ ok: false, error: "Account must be approved to go online" }, { status: 403 });
  }

  // #305: only the current entry — never old deleted ones of the same account.
  const { error } = await supabase
    .from("connect_consultants")
    .update(updates)
    .eq("id", existing.id);

  if (error) {
    console.error("[consultant/profile PATCH] update failed:", error.message);
    return NextResponse.json({ ok: false, error: "Failed to update profile. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
