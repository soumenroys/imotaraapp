// POST /api/connect/family/topup/create — { linkId, rupees }  or (#361 step 24, tokens on) { linkId, productId }
// A productId is a token pack bought INTO the shared family balance (tokens_v2_*); the price comes from
// the catalogue, never from the browser.
// #309: either person on a LIVE family link adds any amount (min ₹50) to the shared balance.
// The order notes (set here, by the server) say what the payment is for; verify and the
// webhook read them back from the payment provider, never from the browser.

export const maxDuration = 30;

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { currentConsultant } from "@/lib/connect/currentConsultant";
import { linkState, topUpPaise, FAMILY_TOPUP_PURPOSE } from "@/lib/connect/family";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import { FAMILY_TOKENS_PURPOSE } from "@/lib/connect/familyTokens";
import { PRODUCT_CATALOG } from "@/lib/imotara/pricing";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Authentication required" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const linkId = String(body?.linkId ?? "");
  const packId = typeof body?.productId === "string" ? body.productId : null;
  const pack = packId && tokensEnabled() && /^tokens_v2_\d+$/.test(packId)
    ? (PRODUCT_CATALOG as Record<string, { type: string; paise: number; tokens?: number }>)[packId]
    : undefined;
  if (packId && (!pack || pack.type !== "token_pack")) return NextResponse.json({ ok: false, error: "This pack is not on sale." }, { status: 400 });
  const paise = pack ? pack.paise : topUpPaise(body?.rupees);
  if (!UUID_RE.test(linkId)) return NextResponse.json({ ok: false, error: "Family member not found." }, { status: 400 });
  if (paise === null) {
    return NextResponse.json({ ok: false, error: "Please enter a whole amount from ₹50 to ₹1,00,000." }, { status: 400 });
  }

  const keyId = process.env.RAZORPAY_KEY_ID ?? "";
  const secret = process.env.RAZORPAY_KEY_SECRET ?? "";
  if (!keyId || !secret) return NextResponse.json({ ok: false, error: "Payments are not available right now." }, { status: 503 });

  const db = getSupabaseAdmin();
  const { data: link } = await db.from("connect_family_links")
    .select("id, elder_id, relative_id, status").eq("id", linkId).maybeSingle();
  if (!link || (link.elder_id !== user.id && link.relative_id !== user.id)) {
    return NextResponse.json({ ok: false, error: "Family member not found." }, { status: 404 });
  }
  // Money only into a link that works now — never into one still waiting or ended.
  const [{ data: rel }, { data: elder }] = await Promise.all([
    currentConsultant<{ status: string }>(db, link.relative_id as string, "status"),
    db.from("connect_family_elders").select("status").eq("user_id", link.elder_id).maybeSingle(),
  ]);
  if (linkState({ status: link.status as "accepted" }, rel?.status ?? null, (elder?.status as string) ?? null) !== "live") {
    return NextResponse.json({ ok: false, error: "You can add money once you are both connected." }, { status: 409 });
  }

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${secret}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: paise,
      currency: "INR",
      receipt: `family_${user.id.slice(0, 8)}_${Date.now()}`,
      notes: pack
        ? { purpose: FAMILY_TOKENS_PURPOSE, link_id: linkId, userId: user.id, productId: packId }
        : { purpose: FAMILY_TOPUP_PURPOSE, link_id: linkId, userId: user.id },
    }),
  });
  if (!res.ok) {
    console.error("[family/topup/create] provider error:", res.status);
    return NextResponse.json({ ok: false, error: "Payment could not start. Please try again." }, { status: 502 });
  }
  const order = (await res.json()) as { id: string };
  return NextResponse.json({ ok: true, razorpay_order_id: order.id, razorpay_key_id: keyId, amount_paise: paise });
}
