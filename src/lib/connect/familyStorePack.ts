// src/lib/connect/familyStorePack.ts
//
// #361 step 28 (01 Jan 2027): a token pack bought in the APP (Google Play / App Store) for a family
// balance. The app sends { familyLinkId } with the store purchase; the store verify routes call
// familyStoreTarget() and, when it says yes, put the pack into that link's balance with
// settleFamilyPack (source "google_play" / "apple") instead of the buyer's own balance.
//
// ⛔ Only while the tokens switch is on, only for a Day-0 pack (tokens_v2_*), only for one of the
//    link's two people, only while the link works now (same rule as the website's topup/create).
// ⛔ Anything else ⇒ null ⇒ the route grants the pack to the buyer's OWN balance, exactly as before.
//    The store has already taken the money, so a purchase is never refused here — it lands personal
//    and the answer says so (personal: true).

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";
import { PRODUCT_CATALOG } from "@/lib/imotara/pricing";
import { currentConsultant } from "@/lib/connect/currentConsultant";
import { linkState } from "@/lib/connect/family";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for a Day-0 token pack id in the catalogue. */
export function isFamilyStorePack(productId: string): boolean {
  if (!/^tokens_v2_\d+$/.test(productId)) return false;
  const p = (PRODUCT_CATALOG as Record<string, { type: string; tokens?: number }>)[productId];
  return !!p && p.type === "token_pack" && !!p.tokens;
}

/** The catalogue price of a pack (what settleFamilyPack checks against — a store price is in the buyer's own currency). */
export function familyStorePackPaise(productId: string): number {
  return (PRODUCT_CATALOG as Record<string, { paise: number }>)[productId]?.paise ?? 0;
}

/** The link id to grant into, or null ⇒ the buyer's own balance. Never throws. */
export async function familyStoreTarget(
  db: SupabaseClient,
  userId: string,
  familyLinkId: unknown,
  productId: string,
): Promise<string | null> {
  if (familyLinkId == null || familyLinkId === "") return null;
  if (!tokensEnabled() || !isFamilyStorePack(productId)) return null;
  const linkId = String(familyLinkId);
  if (!UUID_RE.test(linkId)) return null;
  try {
    const { data: link } = await db.from("connect_family_links")
      .select("id, elder_id, relative_id, status").eq("id", linkId).maybeSingle();
    if (!link || (link.elder_id !== userId && link.relative_id !== userId)) return null;
    const [{ data: rel }, { data: elder }] = await Promise.all([
      currentConsultant<{ status: string }>(db, link.relative_id as string, "status"),
      db.from("connect_family_elders").select("status").eq("user_id", link.elder_id).maybeSingle(),
    ]);
    if (linkState({ status: link.status as "accepted" }, rel?.status ?? null, (elder?.status as string) ?? null) !== "live") return null;
    return linkId;
  } catch {
    return null;
  }
}
