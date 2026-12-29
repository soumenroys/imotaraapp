// GET /api/admin/service-health — #359: the Services page reads this.
// Current state of every outside service + the last 100 outages.

import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/app/api/admin/_auth";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { SERVICE_CHECKS } from "@/lib/serviceHealth/checks";

export async function GET(req: NextRequest) {
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return auth.response;

  const db = getSupabaseAdmin();
  const [status, incidents] = await Promise.all([
    db.from("service_status").select("service, state, since, last_checked_at, last_ok_at, detail, latency_ms"),
    db.from("service_incidents").select("id, service, kind, started_at, ended_at, last_ok_before, reason, alerted")
      .order("started_at", { ascending: false }).limit(100),
  ]);
  if (status.error || incidents.error) {
    return NextResponse.json(
      { error: `Could not read the service tables (${(status.error ?? incidents.error)?.message}). If they do not exist yet, run docs/sql/service_health.sql.` },
      { status: 500 },
    );
  }
  const byId = new Map((status.data ?? []).map((r) => [r.service, r]));
  // ⚠️ The list comes from the code, so a service that has never been checked
  // still shows (as "not checked yet") instead of quietly missing.
  const services = SERVICE_CHECKS.map((c) => ({
    id: c.id, icon: c.icon, label: c.label, what: c.what, userImpact: c.userImpact,
    status: byId.get(c.id) ?? null,
  }));
  return NextResponse.json({ services, incidents: incidents.data ?? [] });
}
