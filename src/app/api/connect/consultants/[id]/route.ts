
// GET /api/connect/consultants/[id]
// An approved consultant's full profile, subject to org visibility.
//
// 🔴 This route used to apply no visibility rule at all. Once org-private
// companions exist, hiding one from the LIST is not enough — ids are guessable
// and enumerable, so a direct fetch would hand an outsider the profile the list
// had just withheld. The visibility predicate therefore belongs here too, and
// it is the same one the list uses (src/lib/connect/scope.ts), not a second
// copy that could drift from it.

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectScope, applyConsultantVisibility } from "@/lib/connect/scope";
import { callsEnabled } from "@/lib/connect/callsEnabled";
import { getTodaysCallCharges } from "@/lib/connect/callPricingServer";
import { pricePerMin } from "@/lib/connect/callPricing";
import { applyDoctorRule, doctorColumns, viewerCountryOf, isCrossBorder, DOCTOR_ROLE } from "@/lib/connect/doctors";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = getSupabaseAdmin();
  const scope = await getConnectScope(req);

  let query = supabase
    .from("connect_consultants")
    .select(
      "id, display_name, gender, photo_url, bio, expertise_tags, languages, session_types, " +
      "rate_per_min, currency_code, availability_note, availability_windows, " +
      "is_online, is_busy, rating_avg, rating_count, sessions_completed, role_category" +
      doctorColumns()
    )
    .eq("id", id)
    .eq("status", "approved");

  query = applyConsultantVisibility(query, scope);

  // #310: the same doctor rule as the list — a direct link must not show a
  // doctor to a viewer the list would hide them from (same 404).
  query = applyDoctorRule(query, viewerCountryOf(req.headers));

  // maybeSingle(), not single(): a consultant the caller may not see is simply
  // absent, which is the answer we want anyway — and single() would turn that
  // into a PostgREST error rather than a clean 404.
  const { data, error } = await query.maybeSingle();

  // ⚠️ Same 404 for "no such consultant" and "not visible to you". A distinct
  // error for the second would confirm that an org's private companion exists.
  if (error || !data) {
    return NextResponse.json({ ok: false, error: "Consultant not found" }, { status: 404 });
  }

  // #281: audio/video prices, only while calls are switched on. Read
  // separately (never breaks the profile if the v46 SQL has not run). Each
  // price is ONE combined figure (owner 19 Dec Q1) with its breakdown.
  let call_prices: Record<string, { rate: number; call_charge: number; per_min: number }> | undefined;
  if (callsEnabled()) {
    const offered = (data as { session_types?: unknown }).session_types;
    const currency = String((data as { currency_code?: unknown }).currency_code ?? "INR");
    const [{ data: rates }, todays, { data: fxRow }] = await Promise.all([
      supabase.from("connect_consultants").select("rate_per_min_audio, rate_per_min_video").eq("id", id).maybeSingle(),
      getTodaysCallCharges(supabase),
      supabase.from("app_settings").select("value").eq("key", "exchange_rates").maybeSingle(),
    ]);
    const fx = currency === "INR" ? 1 : Number((fxRow?.value as Record<string, unknown> | undefined)?.[currency]);
    if (rates && todays && fx > 0 && Array.isArray(offered)) {
      call_prices = {};
      for (const m of ["audio", "video"] as const) {
        const rate = Number(m === "audio" ? rates.rate_per_min_audio : rates.rate_per_min_video);
        if (!offered.includes(m) || !(rate > 0)) continue;
        const call_charge = +(todays[m] / fx).toFixed(4);
        call_prices[m] = { rate, call_charge, per_min: pricePerMin(m, rate, call_charge) };
      }
    }
  }

  // #310: tell the user when a doctor is licensed in another country.
  const row = data as unknown as Record<string, unknown>;
  const extra: Record<string, unknown> = {};
  if (call_prices) extra.call_prices = call_prices;
  if (row.role_category === DOCTOR_ROLE) extra.cross_border = isCrossBorder(row.licence_country, viewerCountryOf(req.headers));
  return NextResponse.json({ ok: true, consultant: Object.keys(extra).length ? { ...row, ...extra } : data });
}
