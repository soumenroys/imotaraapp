// src/app/api/admin/organizations/[orgId]/route.ts
// GET    /api/admin/organizations/:orgId   — org detail + members
// PATCH  /api/admin/organizations/:orgId   — update org (tier, seats, status, etc.)
// DELETE /api/admin/organizations/:orgId   — permanently delete the org. Imotara
//         owner role only (not admin, not connect_reviewer) — a deliberately
//         narrower reversal of "superadmin never deletes orgs," reserved for
//         the top platform tier, with the same typed-name confirmation used
//         on the org's own owner-initiated delete (org/dashboard/settings).
// Protected by ADMIN_SECRET Bearer token.

import { NextRequest, NextResponse, after } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { TIER_ORDER, TIER_RANK, isLicenseTier, type LicenseTier } from "@/types/license";
import { adminAuthorized, requireSuperAdmin } from "@/app/api/admin/_auth";
import { getOrgMembers } from "@/lib/imotara/org";
import { syncOrgFamilySeats } from "@/lib/connect/familySeats";
import { removeSsoProvider, ssoProviderIdOf } from "@/lib/auth/companySso";
import { sendOrgVerificationDecisionEmail } from "@/lib/connect/mailer";
import nodemailer from "nodemailer";

// ── GET — org detail + member list ───────────────────────────────────────────
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ orgId: string }> },
) {
  if (!await adminAuthorized(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { orgId } = await params;
  const admin = getSupabaseAdmin();

  const { data: org, error: orgErr } = await admin
    .from("organizations")
    .select("*")
    .eq("id", orgId)
    .single();

  if (orgErr || !org) {
    return NextResponse.json({ error: "org not found" }, { status: 404 });
  }

  const membersResult = await getOrgMembers(orgId, 0, 100);
  const members = membersResult.ok ? membersResult.data : [];

  return NextResponse.json({ org, members }, { status: 200 });
}

// ── PATCH — update org fields ─────────────────────────────────────────────────
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ orgId: string }> },
) {
  if (!await adminAuthorized(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { orgId } = await params;

  let body: Partial<{
    name:                     string;
    billing_type:             string;
    tier:                     string;
    status:                   string;
    seats_purchased:          number;
    expires_at:               string | null;
    notes:                    string | null;
    // Verification review — the only way verification_status can ever move
    // past "pending_review" (see docs/org/dashboard/verification submit route).
    verification_decision:    "approved" | "rejected";
    verification_review_note: string | null;
    // #309 ⑦: old-age homes — a resident's linked relative takes a seat (org_settings.family_seats).
    family_seats:             "on" | "off" | boolean;
  }>;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }

  if (
    body.verification_decision !== undefined &&
    body.verification_decision !== "approved" &&
    body.verification_decision !== "rejected"
  ) {
    return NextResponse.json({ error: "verification_decision must be 'approved' or 'rejected'" }, { status: 400 });
  }

  const admin = getSupabaseAdmin();

  // Build update payload — only include fields that were sent
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.name            !== undefined) update.name            = body.name;
  if (body.billing_type    !== undefined) update.billing_type    = body.billing_type;
  if (body.tier            !== undefined) {
    // 🔴 Unvalidated before: any string went straight into organizations.tier,
    // and from there into every member's licence below. A typo ("enterprize")
    // ranks as 0 — i.e. free — and would have quietly stripped a whole org.
    if (!isLicenseTier(body.tier)) {
      return NextResponse.json(
        { error: `invalid tier "${body.tier}" — expected one of ${TIER_ORDER.join(", ")}` },
        { status: 400 },
      );
    }
    update.tier = body.tier;
  }
  if (body.status          !== undefined) update.status          = body.status;
  if (body.seats_purchased !== undefined) update.seats_purchased = body.seats_purchased;
  if (body.expires_at      !== undefined) update.expires_at      = body.expires_at;
  if (body.notes           !== undefined) update.notes           = body.notes;

  // #309 ⑦ family seats switch — validated here, merged into org_settings below.
  let familySeats: boolean | undefined;
  if (body.family_seats !== undefined && body.family_seats !== null) {
    const v = body.family_seats;
    if (v === true || v === "on") familySeats = true;
    else if (v === false || v === "off") familySeats = false;
    else return NextResponse.json({ error: "family_seats must be on or off" }, { status: 400 });
  }
  let familySeatsChanged = false;

  let orgSettingsForEmail: Record<string, unknown> | null = null;
  let ownerUserIdForEmail: string | null = null;
  let orgNameForEmail: string | null = null;

  if (body.verification_decision !== undefined) {
    const { data: existing } = await admin
      .from("organizations")
      .select("name, org_settings, owner_user_id")
      .eq("id", orgId)
      .single();

    const settings = (existing?.org_settings ?? {}) as Record<string, unknown>;
    orgSettingsForEmail = {
      ...settings,
      // "verified" (not "approved") — matches the value the org dashboard's
      // STATUS_LABELS map already expected before this fix existed.
      verification_status:      body.verification_decision === "approved" ? "verified" : "rejected",
      verification_review_note: body.verification_review_note?.trim() || null,
      verification_reviewed_at: new Date().toISOString(),
    };
    update.org_settings = orgSettingsForEmail;
    ownerUserIdForEmail  = existing?.owner_user_id ?? null;
    orgNameForEmail      = existing?.name ?? null;
  }

  if (familySeats !== undefined) {
    // ⚠️ org_settings is SHARED (branding, domain, SSO, verification) — read and MERGE.
    const base = (update.org_settings as Record<string, unknown> | undefined) ?? (
      ((await admin.from("organizations").select("org_settings").eq("id", orgId).single()).data?.org_settings ?? {}) as Record<string, unknown>
    );
    familySeatsChanged = (base.family_seats === true) !== familySeats;
    update.org_settings = { ...base, family_seats: familySeats };
  }

  // #132 (12 Nov 2026 live pilot run): the org's END DATE before this edit — see the
  // propagation below the update.
  const { data: before } = await admin
    .from("organizations")
    .select("tier, expires_at")
    .eq("id", orgId)
    .maybeSingle();

  const { data, error } = await admin
    .from("organizations")
    .update(update)
    .eq("id", orgId)
    .select("id, name, slug, tier, status, seats_purchased, seats_used, billing_type, expires_at, notes")
    .single();

  if (error) {
    console.error("[admin/organizations PATCH]", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // #309 ⑦: switch flipped (or the home's status changed) ⇒ seat / release linked relatives.
  if (familySeatsChanged || body.status !== undefined) after(() => syncOrgFamilySeats(admin, orgId));

  // Notify the org owner of the verification decision (fire-and-forget).
  if (body.verification_decision !== undefined && ownerUserIdForEmail) {
    after(async () => { try { await admin.auth.admin.getUserById(ownerUserIdForEmail).then(async ({ data: userData }) => {
      const email = userData?.user?.email;
      if (!email) return;
      await sendOrgVerificationDecisionEmail({
        ownerEmail:  email,
        ownerName:   (userData.user?.user_metadata?.full_name as string | undefined) ?? null,
        orgName:     orgNameForEmail ?? "your organization",
        approved:    body.verification_decision === "approved",
        reviewNote:  (orgSettingsForEmail?.verification_review_note as string | null) ?? null,
      }).catch((err) => console.error("[admin/organizations PATCH] verification email failed:", err));
    }).catch((err) => console.error("[admin/organizations PATCH] owner lookup failed:", err)); } catch (e) { console.error("[email after response]", e); } });
  }

  // 🔴 #132 (12 Nov 2026, found in the live pilot run): every member's licence carries a COPY of
  // the org's end date (grantOrgTierWithFloor / the sync below), and resolve_user_tier reads that
  // licence first. So changing the org's end date changed nothing for members: ending a pilot
  // early left them on the org's plan until the old date, and EXTENDING a pilot that became paid
  // would have cut them off on the old date. ⇒ move every licence the org GRANTED (same tier,
  // same old end date) to the new date. A member who bought their own plan has their own date
  // and is untouched — the floor rule below still holds. ⇒ ngoPilotPath.test.ts
  if (body.expires_at !== undefined && before && (before.expires_at ?? null) !== (data?.expires_at ?? null)) {
    let granted = admin
      .from("licenses")
      .update({ expires_at: data?.expires_at ?? null, updated_at: new Date().toISOString() })
      .eq("org_id", orgId)
      .eq("source", "org")
      .eq("tier", before.tier);
    granted = before.expires_at ? granted.eq("expires_at", before.expires_at) : granted.is("expires_at", null);
    const { error: propErr } = await granted;
    if (propErr) console.error("[admin/organizations PATCH] end-date propagation failed:", propErr.message);
  }

  // 🔴 #132 (12 Nov 2026, proven on the live DB): SUSPENDING or CANCELLING an org changed nothing
  // for its members — each keeps a licence COPY of the org's plan, and resolve_user_tier falls back
  // to that copy once the org is no longer active ⇒ members stayed on Pro after the org was
  // suspended or cancelled. ⇒ take back exactly what the org GRANTED: same org, same tier, same
  // end date as the org had. A member's own purchase has its own date and is untouched.
  // Re-activating hands it back (the sync below raises active members to the org tier again).
  const nowInactive = body.status !== undefined && body.status !== "active";
  if (nowInactive && before) {
    let granted = admin
      .from("licenses")
      .update({ tier: "free", expires_at: null, updated_at: new Date().toISOString() })
      .eq("org_id", orgId)
      .eq("source", "org")
      .eq("tier", before.tier);
    granted = before.expires_at ? granted.eq("expires_at", before.expires_at) : granted.is("expires_at", null);
    const { error: revokeErr } = await granted;
    if (revokeErr) console.error("[admin/organizations PATCH] revoke on suspend/cancel failed:", revokeErr.message);
  }

  // If tier OR status changed to active, sync all active org members' licenses
  const tierChanged   = !!body.tier;
  const justActivated = body.status === "active";

  if (tierChanged || justActivated) {
    const newTier = data?.tier ?? body.tier;
    // Get all active org members
    const { data: members } = await admin
      .from("org_members")
      .select("user_id")
      .eq("org_id", orgId)
      .eq("status", "active");

    // 🔴 A FLOOR, NEVER AN OVERWRITE — the same rule assign_org_license enforces
    // in SQL ("Only upgrade tier via org, never downgrade a personal license").
    //
    // This route used to upsert every active member's licence wholesale with the
    // org's tier, source and expiry. So an admin editing an org — or merely
    // activating one — could overwrite a member's PERSONALLY PURCHASED Plus with
    // a lower org tier, and replace their paid expiry date with the org's. The
    // member paid; the edit was about the organisation.
    //
    // Members whose own licence already ranks at or above the org's keep their
    // tier and expiry, and are only LINKED to the org. Members below it, and
    // members with no licence at all, are raised to the org tier.
    if (members && members.length > 0) {
      const memberIds = members.map((m) => m.user_id);
      const { data: existing } = await admin
        .from("licenses")
        .select("user_id, tier, expires_at")
        .in("user_id", memberIds);

      const current = new Map((existing ?? []).map((l) => [l.user_id as string, l]));
      const orgRank = TIER_RANK[newTier as LicenseTier] ?? 0;
      const now     = new Date().toISOString();

      const raise: string[] = [];
      const linkOnly: Array<{ id: string; tier: unknown; expires_at: unknown }> = [];
      for (const id of memberIds) {
        const cur = current.get(id);
        const curRank = cur ? (TIER_RANK[cur.tier as LicenseTier] ?? 0) : -1;
        if (orgRank > curRank) raise.push(id);
        else linkOnly.push({ id, tier: cur!.tier, expires_at: cur!.expires_at });
      }

      if (raise.length > 0) {
        await admin.from("licenses").upsert(
          raise.map((id) => ({
            user_id:    id,
            tier:       newTier,
            status:     "valid",
            expires_at: data?.expires_at ?? null,
            org_id:     orgId,
            source:     "org",
            updated_at: now,
          })),
          { onConflict: "user_id" }
        );
      }

      // Linked, but their own tier and expiry are left exactly as they were.
      if (linkOnly.length > 0) {
        await admin.from("licenses").upsert(
          linkOnly.map((l) => ({
            user_id:    l.id,
            tier:       l.tier,
            status:     "valid",
            expires_at: l.expires_at,
            org_id:     orgId,
            source:     "org",
            updated_at: now,
          })),
          { onConflict: "user_id" }
        );
      }
    }
  }

  return NextResponse.json({ org: data }, { status: 200 });
}

// ── DELETE — permanently delete the org (Imotara owner role only) ────────────
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ orgId: string }> },
) {
  const auth = await requireSuperAdmin(req);
  if (!auth.ok) return auth.response;
  if (auth.admin.role !== "owner") {
    return NextResponse.json({ error: "Only the Imotara owner role can delete organizations" }, { status: 403 });
  }

  const { orgId } = await params;

  let body: { confirmName?: string };
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "invalid JSON" }, { status: 400 }); }

  const admin = getSupabaseAdmin();
  const { data: org } = await admin.from("organizations").select("name, org_settings").eq("id", orgId).single();
  if (!org) return NextResponse.json({ error: "org not found" }, { status: 404 });

  /**
   * 🔴 AN ORG WHOSE NAME HAS A STRAY SPACE COULD NEVER BE DELETED.
   *
   * This compared the TRIMMED input against the UNTRIMMED stored name. One of
   * the four live organisations is called "Child Care " — with a trailing
   * space, almost certainly a slip when it was typed. Type that name exactly
   * and the trim removes the space, so it stops matching; type it without and
   * it never matched to begin with. There was no string an admin could enter.
   *
   * ⚠️ The confirmation is there to make somebody stop and read the name,
   * not to test their ability to reproduce invisible whitespace. ⇒ Both sides
   * are trimmed, so it still demands the right name and can now be satisfied.
   */
  if ((body.confirmName ?? "").trim() !== org.name.trim()) {
    return NextResponse.json({ error: "Type the organisation's exact name to confirm deletion" }, { status: 400 });
  }

  // Member licenses are released automatically by the same DB trigger used
  // by the org's own owner-initiated delete — see
  // docs/sql/org_delete_license_release_trigger.sql.
  after(async () => { try { await sendAdminDeletionAlert({
    orgName:      org.name,
    orgId,
    deletedByAdminEmail: auth.admin.email,
  }); } catch (e) { console.error("[email after response]", e); } });

  // Company SSO (12 Nov 2026): remove the org's SAML provider first. ⇒ lib/auth/companySso.ts
  await removeSsoProvider(ssoProviderIdOf(org.org_settings));
  const { error } = await admin.from("organizations").delete().eq("id", orgId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}

async function sendAdminDeletionAlert(data: { orgName: string; orgId: string; deletedByAdminEmail: string }) {
  const user = process.env.ALERT_GMAIL_USER?.trim();
  const pass = process.env.ALERT_GMAIL_APP_PASSWORD?.trim();
  if (!user || !pass) return;
  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST ?? "smtp.hostinger.com", port: 465, secure: true, auth: { user, pass },
    });
    await transporter.sendMail({
      from: `"Imotara Alerts" <${user}>`,
      to: "info@imotara.com",
      subject: `[Org Deleted by Superadmin] ${data.orgName}`,
      text: `Organisation "${data.orgName}" (${data.orgId}) was permanently deleted via the admin panel by Imotara owner ${data.deletedByAdminEmail}.\n\nAll members, licenses, pools, API keys, and audit history for this org are gone.`,
    });
  } catch (err) {
    console.error("[admin/organizations DELETE] alert email failed:", err);
  }
}
