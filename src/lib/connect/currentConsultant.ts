// #305 — one person can have several companion entries over time.
//
// When the admin deletes a companion, the entry is only marked status='deleted'
// (kept for accounting). The person may then sign up again, which adds a NEW
// entry for the same account. So "this account's companion entry" is never
// "the one row with this user_id" — it is the newest entry that is not deleted.
//
// Every per-account lookup must go through currentConsultantQuery(); a plain
// .eq("user_id", …).single() breaks (error / wrong row) as soon as an account
// has an old deleted entry.

import type { SupabaseClient } from "@supabase/supabase-js";

/** Statuses that still hold the account: a new sign-up is refused while one exists. */
export const ACTIVE_CONSULTANT_STATUSES = ["pending", "approved", "suspended"] as const;

export function isActiveConsultantStatus(status: string | null | undefined): boolean {
  return (ACTIVE_CONSULTANT_STATUSES as readonly string[]).includes(String(status));
}

/** The account's current companion entry (newest that is not deleted), or null. */
export async function currentConsultant<T>(
  supabase: SupabaseClient,
  userId: string,
  columns: string,
): Promise<{ data: T | null; error: { message: string } | null }> {
  const { data, error } = await supabase
    .from("connect_consultants")
    .select(columns)
    .eq("user_id", userId)
    .neq("status", "deleted")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return { data: (data as T | null) ?? null, error };
}

/**
 * #305: before the admin makes an entry active (approve / reinstate), make sure the
 * same account has no OTHER active entry — otherwise one person would hold two live
 * companion profiles. Returns the other entry's status, or null when it is safe.
 */
export async function otherActiveEntry(
  supabase: SupabaseClient,
  userId: string,
  exceptId: string,
): Promise<string | null> {
  const { data } = await supabase
    .from("connect_consultants")
    .select("id, status")
    .eq("user_id", userId)
    .neq("id", exceptId)
    .in("status", [...ACTIVE_CONSULTANT_STATUSES])
    .limit(1);
  return (data?.[0]?.status as string | undefined) ?? null;
}
