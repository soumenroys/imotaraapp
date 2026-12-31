// GET  /api/admin/token-prices — the live token price list + defaults + switch state (any admin).
// POST /api/admin/token-prices { prices } — save (OWNER ONLY). { reset: true } ⇒ back to defaults.
// #361 Phase 2 step 14 (owner picked mock-up B, 31 Dec 2026). Stored in app_settings "token_prices".
import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/app/api/admin/_auth";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { DEFAULT_TOKEN_PRICES, TOKEN_PACKS, TOKEN_PRICES_KEY, pricesFrom, type TokenPriceKey } from "@/lib/imotara/tokenPrices";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return auth.response;
  const { data } = await getSupabaseAdmin().from("app_settings").select("value, updated_at").eq("key", TOKEN_PRICES_KEY).maybeSingle();
  const res = NextResponse.json({
    prices: pricesFrom((data?.value as { prices?: unknown } | null)?.prices),
    defaults: DEFAULT_TOKEN_PRICES,
    packs: TOKEN_PACKS,
    enabled: tokensEnabled(),
    changedAt: data?.updated_at ?? null,
    changedBy: (data?.value as { by?: string } | null)?.by ?? null,
    canEdit: auth.admin.role === "owner",
  });
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export async function POST(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return auth.response;
  if (auth.admin.role !== "owner") return NextResponse.json({ error: "Owner only." }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as { prices?: Record<string, unknown>; reset?: boolean };
  const db = getSupabaseAdmin();
  const now = new Date().toISOString();
  if (body.reset) {
    const { error } = await db.from("app_settings").delete().eq("key", TOKEN_PRICES_KEY);
    return error ? NextResponse.json({ error: "Could not reset." }, { status: 500 }) : NextResponse.json({ ok: true, prices: DEFAULT_TOKEN_PRICES });
  }
  // Every key must be a whole number 0–1000 — refuse the save rather than silently drop a typo.
  const input = body.prices ?? {};
  const bad = (Object.keys(DEFAULT_TOKEN_PRICES) as TokenPriceKey[]).filter((k) => {
    const v = input[k];
    return !(typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 1000);
  });
  if (bad.length) return NextResponse.json({ error: `Not a whole number 0–1000: ${bad.join(", ")}` }, { status: 400 });
  const prices = pricesFrom(input);
  const { error } = await db.from("app_settings").upsert(
    { key: TOKEN_PRICES_KEY, value: { prices, by: auth.admin.email }, updated_at: now },
    { onConflict: "key" },
  );
  return error ? NextResponse.json({ error: "Could not save." }, { status: 500 }) : NextResponse.json({ ok: true, prices });
}
