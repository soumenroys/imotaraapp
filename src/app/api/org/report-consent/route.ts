// src/app/api/org/report-consent/route.ts
// GET   — does this user have an org membership, and is individual reporting on?
// PATCH — the member turns their own consent on or off.
//
// This backs the single Settings checkbox in the owner's spec (2026-10-05):
//   "there will be one check box in the settings page and if user is using
//    organisational account then the option will be on, otherwise it will be off"
//
// 🔑 THE CHECKBOX IS THE MEMBER'S, NOT THE ADMIN'S. Only the member themselves
// may read or change it here. An org admin can see WHO consented (as a count,
// via member-trends) but cannot set it for anybody — a consent an administrator
// can switch on for you is not consent.

import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, getSupabaseUserServerClient } from "@/lib/supabaseServer";

/**
 * Resolve the caller: Bearer token first (mobile), then the cookie session
 * (web) — the same order as org/_auth.ts's resolveUserId.
 *
 * 🔴 DO NOT REDUCE THIS TO BEARER-ONLY. It was written that way first, which
 * would have made the Settings checkbox unauthenticatable on web, where the
 * Supabase session lives in a cookie and no Authorization header is sent.
 * Caught before the UI was built on top of it.
 *
 * ⛔ An anonymous identity is never a person who can give consent, on either
 * path — the app signs guests in anonymously, and a guest has no org to
 * consent to anyway.
 */
async function callerId(req: NextRequest): Promise<string | null> {
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (bearer) {
    const { data } = await getSupabaseAdmin().auth.getUser(bearer);
    if (data?.user?.is_anonymous) return null;
    if (data?.user?.id) return data.user.id;
  }

  const supabase = await getSupabaseUserServerClient();
  const { data } = await supabase.auth.getUser();
  if (data?.user?.is_anonymous) return null;
  return data?.user?.id ?? null;
}

export async function GET(req: NextRequest) {
  const userId = await callerId(req);
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data: membership } = await getSupabaseAdmin()
    .from("org_members")
    .select("org_id, report_consent, organizations(name, billing_type)")
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();

  // No active membership ⇒ the checkbox is OFF and not applicable, exactly as
  // specified. A personal user is never individually visible to anyone.
  if (!membership) {
    return NextResponse.json({
      member: false,
      applicable: false,
      consent: false,
      orgName: null,
    });
  }

  const org = membership.organizations as unknown as
    { name?: string; billing_type?: string } | null;

  return NextResponse.json({
    // #311 (26 Dec): ANY active membership — the member is told what the organisation can see (weekly team totals).
    member: true,
    // Only EDU/NGO orgs have individual reporting at all, so only they should
    // show a control that claims to govern it.
    applicable: ["edu", "ngo"].includes(org?.billing_type ?? ""),
    consent: membership.report_consent !== false,
    orgName: org?.name ?? null,
  });
}

export async function PATCH(req: NextRequest) {
  const userId = await callerId(req);
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: { consent?: unknown };
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid JSON" }, { status: 400 }); }

  if (typeof body.consent !== "boolean") {
    return NextResponse.json({ error: "consent must be true or false" }, { status: 400 });
  }

  const admin = getSupabaseAdmin();

  // Scoped to THIS user's own active membership. There is deliberately no
  // userId parameter — see the note at the top of this file.
  const { data: membership } = await admin
    .from("org_members")
    .select("id, org_id")
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();

  if (!membership) {
    return NextResponse.json(
      { error: "no active organisation membership" },
      { status: 409 },
    );
  }

  const { error } = await admin
    .from("org_members")
    .update({ report_consent: body.consent })
    .eq("id", membership.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Audited: a change to who can see someone's wellbeing data should leave a
  // trace, and the actor is the member themselves.
  await admin.from("org_audit_log").insert({
    org_id:         membership.org_id,
    actor_id:       userId,
    actor_role:     "member",
    action:         body.consent ? "report_consent_granted" : "report_consent_withdrawn",
    target_user_id: userId,
    changes:        { report_consent: body.consent },
  }).then(() => {}, () => {});   // never fail the user's own setting on an audit write

  return NextResponse.json({ ok: true, consent: body.consent });
}
