// #334 Astrology — server helpers: the switch and the caller.
import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseAdmin, getSupabaseUserServerClient } from "@/lib/supabaseServer";
import { buildChart, dashaAt, type Chart } from "@/lib/astro/chart";
import { localToUtc } from "@/lib/astro/time";
import { isInternalAccount } from "@/lib/analytics/internalVisitor";

/**
 * IMOTARA_ASTROLOGY: "on" = everyone · "internal" = only accounts flagged
 * app_metadata.imotara_internal (owner 26 Dec: test on live before users see it) · anything else = off.
 */
export type AstroMode = "off" | "internal" | "on";
export function astrologyMode(): AstroMode {
  const v = (process.env.IMOTARA_ASTROLOGY ?? "").trim();
  return v === "on" ? "on" : v === "internal" ? "internal" : "off";
}
/** Not off (fully on, or internal accounts only). Each caller still passes astroGate / the page check. */
export function astrologyOn(): boolean {
  return astrologyMode() !== "off";
}
/** May this signed-in user (or nobody) see astrology right now? */
export function astroAllowedFor(isInternal: boolean): boolean {
  const m = astrologyMode();
  return m === "on" || (m === "internal" && isInternal);
}

/**
 * Bearer token first (app), then a website guest's token (x-imotara-guest-token, guests only —
 * same rule as /api/tts), then the cookie session (web). Guests are real (anonymous) accounts and
 * may use it; their data goes with them.
 */
export interface AstroCaller { id: string; isGuest: boolean; isInternal: boolean }
export async function astroCallerUser(req: NextRequest): Promise<AstroCaller | null> {
  const admin = getSupabaseAdmin();
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (bearer) {
    const { data } = await admin.auth.getUser(bearer);
    if (data?.user?.id) return { id: data.user.id, isGuest: Boolean(data.user.is_anonymous), isInternal: isInternalAccount(data.user) };
  }
  const supabase = await getSupabaseUserServerClient();
  const { data } = await supabase.auth.getUser();
  if (data?.user?.id) return { id: data.user.id, isGuest: Boolean(data.user.is_anonymous), isInternal: isInternalAccount(data.user) };
  const guest = (req.headers.get("x-imotara-guest-token") ?? "").trim();
  if (guest) {
    const { data: g } = await admin.auth.getUser(guest);
    if (g?.user?.id && g.user.is_anonymous) return { id: g.user.id, isGuest: true, isInternal: false };
  }
  return null;
}

/**
 * Every astro route starts here: off ⇒ 404; internal mode and not an internal account ⇒ 404
 * (looks exactly like off — the feature's existence is not revealed). Else the caller (may be null).
 */
export async function astroGate(req: NextRequest): Promise<{ ok: true; caller: AstroCaller | null } | { ok: false; res: NextResponse }> {
  const notFound = () => ({ ok: false as const, res: NextResponse.json({ error: "not found" }, { status: 404 }) });
  if (!astrologyOn()) return notFound();
  const caller = await astroCallerUser(req);
  if (!astroAllowedFor(Boolean(caller?.isInternal))) return notFound();
  return { ok: true, caller };
}

/** For the page (server component): the cookie user, then the same rule. */
export async function astroPageAllowed(): Promise<boolean> {
  const m = astrologyMode();
  if (m === "on") return true;
  if (m === "off") return false;
  const supabase = await getSupabaseUserServerClient();
  const { data } = await supabase.auth.getUser();
  return isInternalAccount(data?.user);
}


export interface AstroProfileRow {
  user_id: string; birth_date: string; birth_time: string | null; time_known: boolean;
  place_name: string; country: string | null; lat: number; lon: number; tz: string;
}

/** The chart for saved details; an unknown time is calculated at local noon with houses left out. */
export function chartFor(p: AstroProfileRow): Chart | null {
  const time = p.time_known && p.birth_time ? p.birth_time.slice(0, 5) : "12:00";
  const utc = localToUtc(p.birth_date, time, p.tz);
  return utc ? buildChart(utc, p.lat, p.lon, p.time_known) : null;
}

/** What the page shows: the chart + the dasha running now (so the browser needs no astronomy code). */
export function chartPayload(p: AstroProfileRow): { chart: Chart | null; dashaNow: { maha: string; antar: string; until: string } | null } {
  const chart = chartFor(p);
  const d = chart ? dashaAt(chart.vedic.dasha, new Date()) : null;
  return { chart, dashaNow: d ? { maha: d.maha.lord, antar: d.antar.lord, until: d.antar.end } : null };
}
