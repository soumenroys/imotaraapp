// GET  /api/connect/doctor-ack — { ok, agreed } has this account agreed to the current doctor terms?
// POST /api/connect/doctor-ack — { version } record the agreement on the account.
// #310: the booking route refuses a doctor session without it (see doctorUserTerms.ts).

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { getConnectUser } from "@/lib/connect/auth";
import { doctorsEnabled } from "@/lib/connect/doctors";
import { DOCTOR_USER_ACK_VERSION, hasCurrentDoctorAck } from "@/lib/connect/doctorUserTerms";

export async function GET(req: NextRequest) {
  const user = await getConnectUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first" }, { status: 401 });
  const { data } = await getSupabaseAdmin().auth.admin.getUserById(user.id);
  return NextResponse.json({ ok: true, agreed: hasCurrentDoctorAck(data?.user?.app_metadata) });
}

export async function POST(req: NextRequest) {
  if (!doctorsEnabled()) return NextResponse.json({ ok: false, error: "Not available" }, { status: 404 });
  const user = await getConnectUser(req);
  if (!user) return NextResponse.json({ ok: false, error: "Sign in first" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (body?.version !== DOCTOR_USER_ACK_VERSION) {
    return NextResponse.json({ ok: false, error: "Please read the latest terms again." }, { status: 409 });
  }
  const admin = getSupabaseAdmin();
  const { data, error: readErr } = await admin.auth.admin.getUserById(user.id);
  if (readErr || !data?.user) return NextResponse.json({ ok: false, error: "Please try again." }, { status: 500 });
  // Merge by hand: app_metadata also carries other flags (e.g. imotara_internal) that must stay.
  const app_metadata = {
    ...(data.user.app_metadata ?? {}),
    connect_doctor_ack: { v: DOCTOR_USER_ACK_VERSION, at: new Date().toISOString() },
  };
  const { error } = await admin.auth.admin.updateUserById(user.id, { app_metadata });
  if (error) {
    console.error("[doctor-ack] update failed:", error.message);
    return NextResponse.json({ ok: false, error: "Please try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, agreed: true });
}
