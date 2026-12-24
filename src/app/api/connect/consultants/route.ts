// GET /api/connect/consultants
// Public — list approved consultants with optional filters.
// Query params: gender, tag, lang, online (true/false), category (role_category)


import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectScope, applyConsultantVisibility } from "@/lib/connect/scope";
import { callsEnabled } from "@/lib/connect/callsEnabled";
import { parseCallRate } from "@/lib/connect/callPricing";
import { applyDoctorRule, doctorColumns, viewerCountryOf, isCrossBorder, DOCTOR_ROLE, doctorsEnabled, viewerMaySeeDoctors } from "@/lib/connect/doctors";
import { legalNameEnabled } from "@/lib/connect/legalName";

// The app reads these to show the doctor sign-up option, the Doctors section and
// the real-name field (it cannot read the website's switches itself).
function appFlags(viewerCountry: string) {
  return {
    doctors_enabled: doctorsEnabled(),
    doctors_visible: doctorsEnabled() && viewerMaySeeDoctors(viewerCountry),
    real_name_enabled: legalNameEnabled(),
  };
}

const MAX_PAGE_LIMIT = 50;
const DEFAULT_LIMIT  = 20;

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const gender   = searchParams.get("gender");
  const tag      = searchParams.get("tag");
  const lang     = searchParams.get("lang");
  const online   = searchParams.get("online");
  const category = searchParams.get("category");
  const page     = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const limit    = Math.min(MAX_PAGE_LIMIT, Math.max(1, parseInt(searchParams.get("limit") ?? String(DEFAULT_LIMIT), 10) || DEFAULT_LIMIT));
  const offset   = (page - 1) * limit;

  const supabase = getSupabaseAdmin();

  // 🔴 Org scoping. Resolved BEFORE the query is built so the visibility filter
  // is part of the same query as the count — a filter applied after the count
  // would report totals for rows the caller may not see.
  const scope = await getConnectScope(req);
  const user = scope.userId ? { id: scope.userId } : null;

  let query = supabase
    .from("connect_consultants")
    .select(
      "id, display_name, gender, photo_url, bio, expertise_tags, languages, role_category, session_types, " +
      "rate_per_min, currency_code, rate_per_min_inr, availability_note, availability_windows, " +
      "is_online, is_busy, rating_avg, rating_count, sessions_completed, preferred_lang" +
      // #310: the doctor columns exist only after connect_v53 — ask for them only while
      // the doctor switch is on, so the directory never breaks before that SQL runs.
      doctorColumns(),
      { count: "exact" }
    )
    .eq("status", "approved")
    .order("is_online", { ascending: false })
    .order("rating_avg", { ascending: false })
    .range(offset, offset + limit - 1);

  if (gender)          query = query.eq("gender", gender);
  if (online === "true") query = query.eq("is_online", true);
  if (tag)             query = query.contains("expertise_tags", [tag]);
  if (lang)            query = query.contains("languages", [lang]);
  if (category)        query = query.eq("role_category", category);
  // #310: doctors have their own section — the ordinary list stays peer
  // companions only (its banner says "peer wellness support only").
  else                 query = query.neq("role_category", DOCTOR_ROLE);

  // #310 doctors: hidden unless the doctor switch is on; never shown to a viewer
  // in the US/Canada or whose country is unknown (src/lib/connect/doctors.ts).
  query = applyDoctorRule(query, viewerCountryOf(req.headers));

  // Public marketplace, plus this caller's own organisation's companions.
  // See src/lib/connect/scope.ts — the single visibility rule.
  query = applyConsultantVisibility(query, scope);

  // If the caller is authenticated, filter out consultants who have blocked them
  // (before executing the main query, so the page count is also correct).
  if (user) {
    const { data: blockedBy, error: blockErr } = await supabase
      .from("connect_blocks")
      .select("consultant_id")
      .eq("blocked_user_id", user.id);
    if (blockErr) {
      // Fail closed: if we can't verify blocks, return an error rather than silently
      // showing consultants that may have blocked this user.
      console.error("[consultants/GET] blocked-by lookup failed:", blockErr.message);
      return NextResponse.json({ ok: false, error: "Could not load companions. Please try again." }, { status: 500 });
    }
    const blockedIds = (blockedBy ?? []).map((b) => b.consultant_id).filter(Boolean);
    if (blockedIds.length > 0) {
      query = query.not("id", "in", blockedIds);
    }
  }

  const { data, error, count } = await query;
  if (error) {
    console.error("[consultants/GET] query error:", error.message);
    return NextResponse.json({ ok: false, error: "Could not load companions. Please try again." }, { status: 500 });
  }

  const total      = count ?? 0;
  const totalPages = Math.ceil(total / limit);

  type ConsultantRow = { id: string; [key: string]: unknown };
  const consultants = (data ?? []) as unknown as ConsultantRow[];

  // #281: call_modes = the audio/video the companion offers WITH a price, and
  // only while calls are switched on. The card shows call buttons from this
  // alone. Read separately so a missing price column can never break the list.
  // #310: the user sees when a doctor is licensed in another country.
  const viewerCountry = viewerCountryOf(req.headers);
  for (const c of consultants) {
    if (c.role_category === DOCTOR_ROLE) c.cross_border = isCrossBorder(c.licence_country, viewerCountry);
  }

  for (const c of consultants) c.call_modes = [];
  if (callsEnabled() && consultants.length > 0) {
    const { data: rateRows, error: rateErr } = await supabase
      .from("connect_consultants")
      .select("id, rate_per_min_audio, rate_per_min_video")
      .in("id", consultants.map((c) => c.id));
    if (!rateErr) {
      const byId = new Map((rateRows ?? []).map((r) => [r.id as string, r as Record<string, unknown>]));
      for (const c of consultants) {
        const r = byId.get(c.id);
        const offered = Array.isArray(c.session_types) ? (c.session_types as string[]) : [];
        c.call_modes = (["audio", "video"] as const).filter(
          (m) => offered.includes(m) && r && parseCallRate(m === "audio" ? r.rate_per_min_audio : r.rate_per_min_video) !== null,
        );
      }
    }
  }

  // If the caller is authenticated, attach their pre-purchased balance per consultant.
  // balance_minutes > 0 means they already have paid minutes to use with that consultant.
  if (user && consultants.length > 0) {
    const consultantIds = consultants.map((c) => c.id);

    const [{ data: recharges }, { data: usedSessions }] = await Promise.all([
      supabase
        .from("connect_recharges")
        .select("consultant_id, minutes_credited")
        .eq("user_id", user.id)
        .eq("status", "completed")
        .in("consultant_id", consultantIds),
      supabase
        .from("connect_sessions")
        .select("consultant_id, minutes_used, credit_minutes_used")
        .eq("user_id", user.id)
        .in("status", ["completed", "active"])
        .in("consultant_id", consultantIds),
    ]);

    // Aggregate credited and used minutes per consultant
    const creditedMap: Record<string, number> = {};
    for (const r of recharges ?? []) {
      creditedMap[r.consultant_id] = (creditedMap[r.consultant_id] ?? 0) + Number(r.minutes_credited);
    }
    const usedMap: Record<string, number> = {};
    for (const s of usedSessions ?? []) {
      usedMap[s.consultant_id] = (usedMap[s.consultant_id] ?? 0) + Number(s.credit_minutes_used ?? s.minutes_used); // #261
    }

    const enriched = consultants.map((c) => ({
      ...c,
      balance_minutes: Math.max(0, Math.floor((creditedMap[c.id] ?? 0) - (usedMap[c.id] ?? 0))),
    }));

    return NextResponse.json({ ok: true, consultants: enriched, page, limit, total, totalPages, calls_enabled: callsEnabled(), ...appFlags(viewerCountryOf(req.headers)) });
  }

  return NextResponse.json({ ok: true, consultants, page, limit, total, totalPages, calls_enabled: callsEnabled(), ...appFlags(viewerCountryOf(req.headers)) });
}
