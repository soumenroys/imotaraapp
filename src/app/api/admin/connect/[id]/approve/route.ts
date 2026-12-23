// PATCH /api/admin/connect/[id]/approve
// Admin only. Approves or rejects a consultant application.
// Body: { action: "approve" | "reject", reason?: string, platform_fee_percent?: number (0–30, default 20) }

import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdmin } from "@/app/api/admin/_auth";
import { getSupabaseAdmin } from "@/lib/supabaseServer";
import { DEFAULT_PLATFORM_FEE_RATE, feePercentToRate } from "@/lib/connect/money";
import { DEFAULT_CALL_FEE_RATE, callFeePercentToRate } from "@/lib/connect/callPricing";
import { callsEnabled } from "@/lib/connect/callsEnabled";
import nodemailer from "nodemailer";
import { after } from "next/server";
import { syncFamilySeats } from "@/lib/connect/familySeats";
import { otherActiveEntry } from "@/lib/connect/currentConsultant";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Approve/reject is owner or admin only — connect_reviewer cannot approve applications.
  const authResult = await requireSuperAdmin(req);
  if (!authResult.ok) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (authResult.admin.role === "connect_reviewer") {
    return NextResponse.json({ ok: false, error: "Insufficient privileges to approve consultants" }, { status: 403 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body || !["approve", "reject"].includes(body.action)) {
    return NextResponse.json({ ok: false, error: "action must be approve or reject" }, { status: 400 });
  }

  const { action, reason, approval_note } = body;

  if (action === "reject" && !reason?.trim()) {
    return NextResponse.json({ ok: false, error: "reason required when rejecting" }, { status: 400 });
  }

  // #261: the companion's platform fee, set by the admin at approval
  // (default 20 %). ⛔ Never shown to the companion or users.
  let feeRate: number | null = null;
  if (action === "approve") {
    const raw = body.platform_fee_percent;
    feeRate = raw === undefined || raw === null || raw === "" ? DEFAULT_PLATFORM_FEE_RATE : feePercentToRate(raw);
    if (feeRate === null) {
      return NextResponse.json({ ok: false, error: "Platform fee must be a number from 0 to 30 (%)" }, { status: 400 });
    }
  }
  // #281: audio/video fee (default 25 %, 0–35 %), only while calls are on.
  let callFeeRate: number | null = null;
  if (action === "approve" && callsEnabled()) {
    const raw = body.call_fee_percent;
    callFeeRate = raw === undefined || raw === null || raw === "" ? DEFAULT_CALL_FEE_RATE : callFeePercentToRate(raw);
    if (callFeeRate === null) {
      return NextResponse.json({ ok: false, error: "Audio/video fee must be a number from 0 to 35 (%)" }, { status: 400 });
    }
  }

  const supabase = getSupabaseAdmin();

  const { data: consultant } = await supabase
    .from("connect_consultants")
    .select("id, user_id, display_name, status")
    .eq("id", id)
    .single();

  if (!consultant) {
    return NextResponse.json({ ok: false, error: "Consultant not found" }, { status: 404 });
  }

  const newStatus = action === "approve" ? "approved" : "rejected";

  // Idempotency guard: skip DB write + email if already in target status.
  if (consultant.status === newStatus) {
    return NextResponse.json({ ok: true, status: newStatus });
  }

  // #305: never two active profiles for one person (e.g. approving an old entry
  // while the same account already has a newer one).
  if (action === "approve") {
    const other = await otherActiveEntry(supabase, consultant.user_id, consultant.id);
    if (other) {
      return NextResponse.json({ ok: false, error: `This person already has another companion profile (${other}). Approve or remove that one instead.` }, { status: 409 });
    }
  }

  // Fee first: an approved companion must never be live without their terms
  // row written as the admin chose (a missing row would silently mean 20 %).
  if (action === "approve" && feeRate !== null) {
    const { error: feeErr } = await supabase
      .from("connect_consultant_terms")
      .upsert({
        consultant_id:     id,
        platform_fee_rate: feeRate,
        ...(callFeeRate !== null ? { call_fee_rate: callFeeRate } : {}),
        updated_at:        new Date().toISOString(),
        updated_by:        authResult.admin.email ?? authResult.admin.id,
      }, { onConflict: "consultant_id" });
    if (feeErr) {
      console.error("[admin/connect/approve] fee write failed:", feeErr.message, "consultant:", id);
      return NextResponse.json({ ok: false, error: "Could not save the platform fee — not approved. Please try again." }, { status: 500 });
    }
  }

  const { error } = await supabase
    .from("connect_consultants")
    .update({
      status:           newStatus,
      rejection_reason: action === "reject" ? reason.trim() : null,
      approval_note:    action === "approve" ? (approval_note?.trim() ?? null) : null,
    })
    .eq("id", id);

  if (error) {
    console.error("[admin/connect/approve] DB update failed:", error.message, "consultant:", id);
    return NextResponse.json({ ok: false, error: "Internal error" }, { status: 500 });
  }

  // Get consultant's email and send notification
  try {
    const { data: authUser } = await supabase.auth.admin.getUserById(consultant.user_id);
    const email = authUser?.user?.email;
    if (email) {
      await sendConsultantNotification({ email, name: consultant.display_name, action, reason, approval_note });
    }
  } catch {
    // email failure is non-blocking
  }

  // #309 ⑦: approving a relative's profile can make a family link live ⇒ care-home seat.
  after(() => syncFamilySeats(supabase, consultant.user_id as string));

  return NextResponse.json({ ok: true, status: newStatus });
}

async function sendConsultantNotification(data: {
  email: string; name: string; action: "approve" | "reject"; reason?: string; approval_note?: string;
}) {
  const gmailUser = process.env.ALERT_GMAIL_USER?.trim();
  const gmailPass = process.env.ALERT_GMAIL_APP_PASSWORD?.trim();
  if (!gmailUser || !gmailPass) {
    console.error("[Connect email] ALERT_GMAIL_USER or ALERT_GMAIL_APP_PASSWORD env var not set — skipping approval email");
    return;
  }

  const subject = data.action === "approve"
    ? "[Imotara Connect] Your application has been approved!"
    : "[Imotara Connect] Application update";

  const text = data.action === "approve"
    ? [
        `Hi ${data.name},`,
        ``,
        `🎉 Wonderful news — your application to become a Wellness Companion on Imotara Connect has been approved!`,
        ``,
        `We are truly grateful that you have chosen to dedicate your time, empathy, and lived experience to support others on their emotional wellness journey. In a world where so many people are silently struggling, companions like you make an extraordinary difference.`,
        ``,
        `By joining Imotara Connect, you are becoming part of a compassionate movement — one that believes real human connection can heal, comfort, and inspire. We believe deeply in your ability to be that safe, non-judgmental presence for someone who needs it most.`,
        ...(data.approval_note ? [
          ``,
          `A personal note from the Imotara team:`,
          `"${data.approval_note}"`,
        ] : []),
        ``,
        `Your next steps:`,
        `  1. Log in to Imotara Connect at https://imotara.com/connect`,
        `  2. Set your availability so users can find you when you are ready`,
        `  3. Complete your profile so users can learn more about you`,
        `  4. Begin your first session — and make someone's day a little brighter`,
        ``,
        `Thank you for being part of this generous initiative. We are honoured to have you with us.`,
        ``,
        `With warmth and gratitude,`,
        `The Imotara Team`,
      ].join("\n")
    : [
        `Hi ${data.name},`,
        ``,
        `Thank you for applying to Imotara Connect.`,
        `After review, we're unable to approve your application at this time.`,
        ``,
        data.reason ? `Reason: ${data.reason}` : null,
        ``,
        `If you believe this is a mistake, please reply to this email.`,
        ``,
        `— The Imotara Team`,
      ].filter((l) => l !== null).join("\n");

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST ?? "smtp.hostinger.com", port: 465, secure: true,
      auth: { user: gmailUser, pass: gmailPass },
    });
    await transporter.sendMail({
      from: `"Imotara Connect" <${gmailUser}>`,
      to:   data.email,
      subject,
      text,
    });
  } catch (err) {
    console.error("[Connect email] Failed to send approval/rejection notification:", err);
  }
}
