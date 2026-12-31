// src/lib/imotara/testPurchase.ts
//
// #361 Phase 1 step 9 (31 Dec 2026). Two leaks in the store routes:
//
//  1. A TEST-STORE purchase (Apple sandbox / TestFlight, Google Play licence tester) is free, yet a
//     credit pack bought there added REAL credits to whatever account sent it (Apple: one a day;
//     Play: no limit). ⇒ test credit packs add credits ONLY on our own internal accounts
//     (app_metadata.imotara_internal). Subscriptions in the test store are unchanged (Apple's own
//     minutes-long expiry is used).
//  2. An Apple purchase carried no link to the account that bought it. ⇒ the app now sends the
//     account id as Apple's appAccountToken; the signed transaction carries it back, and a
//     transaction made for another account is refused. Old apps (1.7.9 / 1.8.0) send none ⇒
//     unchanged for them.
//
// ⛔ Fails CLOSED for test packs: any error reading the account ⇒ not internal ⇒ no free credits.

import type { SupabaseClient } from "@supabase/supabase-js";
import { isInternalAccount } from "@/lib/analytics/internalVisitor";

/** Shown in the app when a non-internal account buys a credit pack in the test store. */
export const TEST_PACK_REFUSED =
    "Test purchases add credits only on Imotara test accounts. No money was taken.";

/** True only when the account is flagged as one of our internal accounts. Errors ⇒ false. */
export async function isInternalUser(admin: SupabaseClient, userId: string): Promise<boolean> {
    try {
        const { data, error } = await admin.auth.admin.getUserById(userId);
        if (error || !data?.user) return false;
        return isInternalAccount(data.user);
    } catch {
        return false;
    }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Does Apple's signed appAccountToken allow this account to redeem the transaction?
 * No token (old apps, purchases made before this) ⇒ allowed, as before.
 */
export function appleAccountMatches(appAccountToken: unknown, userId: string): boolean {
    if (appAccountToken == null || appAccountToken === "") return true;
    const t = String(appAccountToken);
    if (!UUID.test(t)) return true; // not one we set ⇒ say nothing about it
    return t.toLowerCase() === userId.toLowerCase();
}
