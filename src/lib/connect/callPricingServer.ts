// src/lib/connect/callPricingServer.ts
// #281: today's audio/video call charges from the admin settings row
// (app_settings.connect_call_pricing) and the daily dollar rate
// (app_settings.exchange_rates, INR per 1 USD, written by /api/cron/exchange-rates).
// Server only — the service-role client never reaches a browser.

import type { getSupabaseAdmin } from "@/lib/supabaseServer";
import {
  callChargePerMin,
  normalizeCallPricing,
  type CallMode,
} from "@/lib/connect/callPricing";

type SupabaseAdmin = ReturnType<typeof getSupabaseAdmin>;

export interface TodaysCallCharges {
  audio: number;
  video: number;
  usdToInr: number;
  /** true when the dollar rate is older than 3 days (logged; still used). */
  fxStale: boolean;
}

const STALE_MS = 3 * 24 * 60 * 60 * 1000;

/** null ⇒ no usable dollar rate: callers refuse to sell or start a call. */
export async function getTodaysCallCharges(supabase: SupabaseAdmin): Promise<TodaysCallCharges | null> {
  const { data, error } = await supabase
    .from("app_settings")
    .select("key, value, updated_at")
    .in("key", ["exchange_rates", "connect_call_pricing"]);
  if (error) {
    console.error("[connect/callPricing] settings read failed:", error.message);
    return null;
  }
  const rows = Array.isArray(data) ? data : [];
  const fxRow = rows.find((r) => r.key === "exchange_rates");
  const pricing = normalizeCallPricing(rows.find((r) => r.key === "connect_call_pricing")?.value);
  const usdToInr = Number((fxRow?.value as Record<string, unknown> | undefined)?.USD);
  const audio = callChargePerMin("audio", usdToInr, pricing);
  const video = callChargePerMin("video", usdToInr, pricing);
  if (audio === null || video === null) {
    console.error("[connect/callPricing] no usable USD rate:", fxRow?.value);
    return null;
  }
  const updated = fxRow?.updated_at ? Date.parse(String(fxRow.updated_at)) : NaN;
  const fxStale = !Number.isFinite(updated) || Date.now() - updated > STALE_MS;
  if (fxStale) console.warn("[connect/callPricing] dollar rate older than 3 days — using it:", fxRow?.updated_at);
  return { audio, video, usdToInr, fxStale };
}

/**
 * The call charge the user locked by buying: the latest completed purchase
 * with this counsellor that recorded one. Falls back to today's charge.
 */
export async function lockedCallCharge(
  supabase: SupabaseAdmin,
  userId: string,
  consultantId: string,
  mode: CallMode,
  todays: TodaysCallCharges | null,
): Promise<number | null> {
  const col = mode === "video" ? "call_charge_video_per_min" : "call_charge_audio_per_min";
  const { data, error } = await supabase
    .from("connect_recharges")
    .select(`${col}, completed_at`)
    .eq("user_id", userId)
    .eq("consultant_id", consultantId)
    .eq("status", "completed")
    .not(col, "is", null)
    .order("completed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) console.error("[connect/callPricing] locked charge read failed:", error.message);
  const locked = Number((data as Record<string, unknown> | null)?.[col]);
  if (Number.isFinite(locked) && locked >= 0) return locked;
  return todays ? todays[mode] : null;
}
