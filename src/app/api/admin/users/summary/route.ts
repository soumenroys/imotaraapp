// GET /api/admin/users/summary — #352 (owner 27 Dec 2026): real people · never got a reply · our test
// accounts. ⛔ Admin only. Counts only (no names, emails or text). Pages every read: Supabase stops
// at 1,000 rows silently.
import { NextRequest, NextResponse } from "next/server";
import { adminAuthorized } from "@/app/api/admin/_auth";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { TEAM_ACCOUNTS_KEY, teamEmailsFrom } from "@/lib/admin/teamAccounts";
import { summariseUsers, type SummaryUser } from "@/lib/admin/userSummary";

export const dynamic = "force-dynamic";
const PAGE = 1000;

export async function GET(req: NextRequest) {
  if (!(await adminAuthorized(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const db = getSupabaseAdmin();
  try {
    const { data: setting } = await db.from("app_settings").select("value").eq("key", TEAM_ACCOUNTS_KEY).maybeSingle();
    const teamEmails = new Set(teamEmailsFrom(setting?.value));

    const users: SummaryUser[] = [];
    for (let page = 1; page <= 200; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: PAGE });
      if (error) throw error;
      users.push(...data.users.map((u) => ({ id: u.id, email: u.email ?? null, app_metadata: u.app_metadata ?? null })));
      if (data.users.length < PAGE) break;
    }

    const replied = new Set<string>();
    for (let off = 0; off < 2_000_000; off += PAGE) {
      const { data, error } = await db.from("usage_events").select("user_id").eq("event_type", "chat_reply")
        .order("created_at", { ascending: true }).range(off, off + PAGE - 1);
      if (error) throw error;
      for (const r of data ?? []) if (r.user_id) replied.add(r.user_id as string);
      if ((data ?? []).length < PAGE) break;
    }

    return NextResponse.json({ ok: true, ...summariseUsers(users, replied, teamEmails) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String((e as Error)?.message ?? e) }, { status: 500 });
  }
}
