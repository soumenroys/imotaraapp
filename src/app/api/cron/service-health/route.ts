// GET /api/cron/service-health — #359, every 5 minutes.
//
// Asks every outside service Imotara depends on (voice, replies, calls, mail,
// payments, database, website, domain) one free question, records the answer,
// and mails info@ + SERVICE_ALERT_TO when one goes down and when it comes back
// ⇒ lib/serviceHealth/run.ts.
//
// 🔴 Exists because on 28–29 Dec 2026 Azure disabled the voice subscription
// after a declined card and nothing noticed: the apps fell back to the robotic
// device voice for hours until the owner heard it.

import { NextRequest, NextResponse } from "next/server";
import { cronAuthorised } from "@/app/api/admin/social/_guard";
import { markCronFired } from "@/lib/cron/heartbeat";
import { runServiceHealth } from "@/lib/serviceHealth/run";

export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const auth = cronAuthorised(req);
  if (!auth.ok) return NextResponse.json({ error: auth.reason }, { status: 401 });
  void markCronFired("/api/cron/service-health");
  try {
    const summary = await runServiceHealth();
    return NextResponse.json({ ok: true, summary });
  } catch (err) {
    console.error("[service-health]", err);
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
