// src/lib/imotara/seedLicense.ts
// LIC-4: Seed a free-tier license row for a user on first sign-in.
// Uses INSERT ... ON CONFLICT DO NOTHING so repeated calls are safe no-ops.
//
// 🔑 #361 tokens, Phase 1 step 7 (31 Dec 2026): GUESTS (anonymous sign-ins) never get the launch
// offer. The row it writes ("free" + an expiry 90 days ahead) makes the person UNCAPPED for 90 days,
// and both callers (/api/license/seed, /api/profile/sync) ran it for guests too — so anyone could
// get 90 unlimited days without an account, again and again. A guest gets no row (⇒ the normal free
// limit); when the same guest later signs up with email / Google / Apple (same user id), the next
// call seeds the row exactly as for any new account.

import type { SupabaseClient } from "@supabase/supabase-js";

export async function seedLicenseIfAbsent(
  userId: string,
  admin: SupabaseClient
): Promise<void> {
  // Ask the auth service who this is. If we can't tell, don't seed (the next sign-in tries again):
  // an uncapped grant must never be given on a guess.
  const { data, error } = await admin.auth.admin.getUserById(userId);
  const user = data?.user;
  if (error || !user || isGuest(user)) return;

  const graceDays =
    parseInt(process.env.NEXT_PUBLIC_IMOTARA_FREE_DAYS ?? "90", 10) || 90;
  const expires_at = new Date(
    Date.now() + graceDays * 24 * 60 * 60 * 1000
  ).toISOString();

  await admin.from("licenses").upsert(
    {
      user_id: userId,
      tier: "free",
      status: "trial",
      expires_at,
      source: "internal",
      notes: "launch-offer",
    },
    { onConflict: "user_id", ignoreDuplicates: true }
  );
}

/** An anonymous (guest) sign-in. Supabase marks it with is_anonymous. */
export function isGuest(user: { is_anonymous?: boolean | null }): boolean {
  return user.is_anonymous === true;
}
