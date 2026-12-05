// src/app/api/checkin-email/route.ts
// #184 next-day check-in email — the person's own yes / no.
//   GET    → { available, consented, sent, stopped }
//   POST   { source: "invite" | "settings", lang, ageRange } → records the yes
//   DELETE → withdraws it
//
// ⛔ Signed-in accounts with an email only (guests have no address).
// ⛔ Under 18 (by the age range the person picked) cannot say yes.
// The yes is stored with WHEN, WHERE and WHICH WORDING it was given (proof of consent).

import { NextResponse } from "next/server";
import { getSupabaseAdmin, getSupabaseUserServerClient } from "@/lib/supabaseServer";
import { CHECKIN_WORDING_VERSION, isConsentSource, isUnder18 } from "@/lib/checkinEmail/rules";

type Authed = { id: string; email: string | null; isAnonymous: boolean };

async function getAuthedUser(req: Request): Promise<Authed | null> {
  const admin = getSupabaseAdmin();
  const authHeader = req.headers.get("authorization") ?? "";
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  try {
    const { data } = bearer ? await admin.auth.getUser(bearer) : await (await getSupabaseUserServerClient()).auth.getUser();
    const u = data?.user;
    if (!u?.id) return null;
    return { id: u.id, email: u.email ? u.email.toLowerCase() : null, isAnonymous: !!u.is_anonymous };
  } catch {
    return null;
  }
}

const TABLE = "checkin_email_consents";

export async function GET(req: Request) {
  const user = await getAuthedUser(req);
  if (!user || user.isAnonymous || !user.email) {
    return NextResponse.json({ available: false, consented: false, sent: false, stopped: false });
  }
  const db = getSupabaseAdmin();
  const [{ data: row, error }, { data: sup }] = await Promise.all([
    db.from(TABLE).select("consented, next_day_sent_at").eq("user_id", user.id).maybeSingle(),
    db.from("broadcast_suppressions").select("email").eq("email", user.email).maybeSingle(),
  ]);
  if (error) {
    // The table is created by docs/sql/checkin_email_v1.sql; until the owner runs it, say "not available".
    console.error("[checkin-email] GET", error.message);
    return NextResponse.json({ available: false, consented: false, sent: false, stopped: false });
  }
  return NextResponse.json({
    available: true,
    consented: !!row?.consented,
    sent: !!row?.next_day_sent_at,
    stopped: !!sup,
  });
}

export async function POST(req: Request) {
  const user = await getAuthedUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.isAnonymous || !user.email) return NextResponse.json({ error: "sign_in_needed" }, { status: 403 });

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* empty body ⇒ invalid source below */ }
  if (!isConsentSource(body.source)) return NextResponse.json({ error: "Invalid source" }, { status: 400 });
  if (isUnder18(body.ageRange)) return NextResponse.json({ error: "age" }, { status: 403 });
  const lang = typeof body.lang === "string" && /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(body.lang) ? body.lang : "en";

  const now = new Date().toISOString();
  const { error } = await getSupabaseAdmin().from(TABLE).upsert(
    {
      user_id: user.id,
      email: user.email,
      consented: true,
      source: body.source,
      wording_version: CHECKIN_WORDING_VERSION,
      lang,
      consented_at: now,
      withdrawn_at: null,
      updated_at: now,
      // next_day_sent_at deliberately NOT written: saying yes again never re-arms an email already sent.
    },
    { onConflict: "user_id" },
  );
  if (error) {
    console.error("[checkin-email] POST", error.message);
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, consented: true });
}

export async function DELETE(req: Request) {
  const user = await getAuthedUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const now = new Date().toISOString();
  const { error } = await getSupabaseAdmin()
    .from(TABLE)
    .update({ consented: false, withdrawn_at: now, updated_at: now })
    .eq("user_id", user.id);
  if (error) {
    console.error("[checkin-email] DELETE", error.message);
    return NextResponse.json({ error: "save_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, consented: false });
}
