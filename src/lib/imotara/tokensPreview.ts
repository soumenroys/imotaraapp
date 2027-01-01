// src/lib/imotara/tokensPreview.ts
//
// #361 step 30 (owner 01 Jan 2027): IMOTARA_TOKENS=internal turns the token SCREENS on early for our
// own accounts only (app_metadata.imotara_internal: the App Review demo account + our test accounts),
// so Apple's reviewer can find and buy the new tokens_v2 packs in 1.8.2 before Day 0.
// ⛔ Scope is deliberately small: the /api/tokens/on|status|history answers and the former Plus extras
// (serverGate). Every other tokensEnabled() check — chat charging, calls, family, organisations,
// legal pages — stays OFF for everyone, internal accounts included, until IMOTARA_TOKENS=on.
// A pack bought in the test store lands as old credits (testPurchase.ts: internal accounts only) and
// the status answer turns them into tokens 1 for 1 (convertOldCredits).
// ⛔ Fails CLOSED: no user, no flag or any error ⇒ not on.
import type { SupabaseClient } from "@supabase/supabase-js";
import { isInternalAccount } from "@/lib/analytics/internalVisitor";
import { tokensEnabled, tokensMode } from "@/lib/imotara/tokensSwitch";
import { isInternalUser } from "@/lib/imotara/testPurchase";

type FlaggedUser = { app_metadata?: Record<string, unknown> | null } | null | undefined;

/** May this signed-in person see the token screens right now? */
export function tokensScreensFor(user: FlaggedUser): boolean {
  if (tokensEnabled()) return true;
  return tokensMode() === "internal" && isInternalAccount(user);
}

/** The same question when only the account id is known (reads the account once; errors ⇒ false). */
export async function tokensScreensForUserId(admin: SupabaseClient, userId: string | null): Promise<boolean> {
  if (tokensEnabled()) return true;
  if (tokensMode() !== "internal" || !userId) return false;
  return isInternalUser(admin, userId);
}
