// src/app/api/org/dashboard/analytics/route.ts
// GET /api/org/dashboard/analytics?days=90
//
// #311 (owner 22 + 26 Dec 2026): EVERY kind of organisation (company, school, NGO, government…) sees the
// same anonymous view — the whole organisation and each team — under the same rules:
//   • 10+ people, weekly only, a week needs 5+ different people, a team member counts after 28 days
//   • never one person's mood, never words (see src/lib/org/wellbeingWeekly.ts)
// The counting happens INSIDE the database (org_wellbeing_weekly): no 1,000-row cut-off, no member list in a URL.
// Per-person trends (with consent) stay schools/NGOs only — /api/org/dashboard/member-trends.

import { NextRequest, NextResponse } from "next/server";
import { requireOrgAdmin } from "@/app/api/org/_auth";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getOrgUsageStats } from "@/lib/imotara/org";
import { buildWellbeing, usageByWeek, TEAM_MIN_TENURE_DAYS, type WeeklyRow } from "@/lib/org/wellbeingWeekly";

type Rpc = (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }>;

async function weekly(rpc: Rpc, orgId: string, since: string, cohortId: string | null, tenure: number) {
  const [rows, eligible] = await Promise.all([
    rpc("org_wellbeing_weekly", { p_org_id: orgId, p_since: since, p_cohort_id: cohortId, p_min_tenure_days: tenure }),
    rpc("org_wellbeing_eligible", { p_org_id: orgId, p_cohort_id: cohortId, p_min_tenure_days: tenure }),
  ]);
  if (rows.error || eligible.error) throw new Error((rows.error ?? eligible.error)!.message);
  return buildWellbeing(rows.data as WeeklyRow[], Number(eligible.data) || 0);
}

export async function GET(req: NextRequest) {
  const auth = await requireOrgAdmin(req);
  if (!auth.ok) return auth.response;

  const admin = getSupabaseAdmin();
  const rpc: Rpc = (fn, args) => admin.rpc(fn, args);
  const { data: org } = await admin.from("organizations").select("billing_type, name").eq("id", auth.orgId).single();

  const daysRaw = parseInt(req.nextUrl.searchParams.get("days") ?? "90", 10);
  const days = Math.max(28, Math.min(180, Number.isFinite(daysRaw) ? daysRaw : 90));
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  const usage = await getOrgUsageStats(auth.orgId, days);
  if (!usage.ok) return NextResponse.json({ error: usage.error }, { status: 500 });
  const stats = usage.data;
  const summary = {
    totalEvents: stats.reduce((s, r) => s + r.totalEvents, 0),
    activeDays: stats.filter((r) => r.activeUsers > 0).length,
  };

  try {
    const { data: cohorts } = await admin.from("cohorts").select("id, name").eq("org_id", auth.orgId).order("name");
    const [wellbeing, teams] = await Promise.all([
      weekly(rpc, auth.orgId, since, null, 0),
      Promise.all((cohorts ?? []).map(async (c) => ({ id: c.id as string, name: c.name as string, ...(await weekly(rpc, auth.orgId, since, c.id, TEAM_MIN_TENURE_DAYS)) }))),
    ]);
    return NextResponse.json({
      orgName: org?.name,
      billingType: org?.billing_type ?? null,
      days,
      summary,
      weekly: usageByWeek(stats),
      wellbeing,
      teams,
      teamTenureDays: TEAM_MIN_TENURE_DAYS,
    });
  } catch (e) {
    console.error("[org analytics] wellbeing", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "wellbeing view unavailable" }, { status: 500 });
  }
}
