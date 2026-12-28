// #344 ③ (Washington ESHB 2225 §5(3), in force 1 Jan 2027): the published crisis protocol must state "the number
// of crisis referral notifications issued to users in the preceding calendar year". Ours = the crisis help card,
// recorded in crisis_events (card_shown = true; metadata only, never message text). Our own team's and test
// accounts are left out (teamUserIds, #76/#352). Read-only.
import type { SupabaseClient } from "@supabase/supabase-js";
import { teamUserIds } from "@/lib/admin/teamAccounts";

/** The calendar year before `now` (UTC). */
export function previousCalendarYear(now: Date = new Date()): number {
    return now.getUTCFullYear() - 1;
}

/** Times the crisis help card was shown in `year`, team/test accounts left out. null ⇒ could not be counted. */
export async function crisisNoticesInYear(db: SupabaseClient, year: number): Promise<number | null> {
    try {
        const rows: { user_id: string | null }[] = [];
        for (let from = 0; ; from += 1000) {
            const { data, error } = await db
                .from("crisis_events")
                .select("user_id")
                .eq("card_shown", true)
                .gte("created_at", `${year}-01-01T00:00:00Z`)
                .lt("created_at", `${year + 1}-01-01T00:00:00Z`)
                .range(from, from + 999);
            if (error || !data) return null;
            rows.push(...data);
            if (data.length < 1000) break;
        }
        const team = await teamUserIds(db);
        return rows.filter((r) => !r.user_id || !team.has(r.user_id)).length;
    } catch {
        return null;
    }
}
