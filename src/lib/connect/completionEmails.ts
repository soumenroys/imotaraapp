// The three end-of-session emails: statement to the user, earnings to the
// companion (fee never shown), revenue note to Imotara. Shared by every path
// that ends a session — the tick (balance used up), and the two cleanup jobs
// (abandoned sessions), which until 22 Dec 2026 sent no email at all.
// Never throws. Call inside after() so Vercel lets it finish.
// #282: first writes the session notes (summary) when BOTH people said yes —
// done here because every ending path already comes through this one step.
// The mails only say a summary is ready (link to the app) — never its text.
import type { getSupabaseAdmin } from "@/lib/supabaseServer";
import type { MoneySplit } from "@/lib/connect/money";
import { sendSessionSummaryEmail, sendConsultantEarningsEmail, sendPlatformRevenueEmail } from "@/lib/connect/mailer";
import { finishSessionNotes } from "@/lib/connect/sessionNotes";

export async function sendCompletionEmails(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  data: {
    sessionId:    string;
    userId:       string;
    consultantId: string;
    minutesUsed:  number;
    split:        MoneySplit;
    currency:     string;
  }
) {
  try {
    const notes          = await finishSessionNotes(supabase, data.sessionId);
    const notesCharge    = notes.charge;
    const notesReady     = notes.status === "ready";
    const totalCharged   = data.split.amountCharged;
    const earnedAmount   = data.split.consultantCredited;
    const platformFee    = data.split.platformFee;

    // Fetch user email + most recent recharge invoice for reference
    const [{ data: authUser }, { data: invoiceRow }] = await Promise.all([
      supabase.auth.admin.getUserById(data.userId),
      supabase
        .from("payment_invoices")
        .select("invoice_number")
        .eq("user_id", data.userId)
        .eq("product_id", "connect_session_minutes")
        .order("issued_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const userEmail     = authUser?.user?.email;
    const invoiceNumber = invoiceRow?.invoice_number ?? undefined;

    // Fetch consultant name and user_id
    const { data: consultant } = await supabase
      .from("connect_consultants")
      .select("display_name, user_id")
      .eq("id", data.consultantId)
      .limit(1)
      .maybeSingle();

    const consultantName = consultant?.display_name ?? "Companion";

    // 1. User: session statement
    if (userEmail) {
      await sendSessionSummaryEmail({
        userEmail,
        consultantName,
        minutesUsed:   data.minutesUsed,
        amountCharged: totalCharged,
        currency:      data.currency,
        sessionId:     data.sessionId,
        invoiceNumber,
        notesCharge,
        notesReady,
      });
    }

    // 2. Consultant: earnings credit (shows 3-way split)
    if (consultant?.user_id) {
      const { data: cAuthUser } = await supabase.auth.admin.getUserById(consultant.user_id);
      const consultantEmail = cAuthUser?.user?.email;
      if (consultantEmail) {
        await sendConsultantEarningsEmail({
          consultantEmail,
          consultantName,
          minutesUsed:   data.minutesUsed,
          earnedAmount,
          platformFee,
          totalCharged,
          currency:      data.currency,
          sessionId:     data.sessionId,
          userEmail:     userEmail ?? undefined,
          notesReady,
        });
      }
    }

    // 3. Imotara: platform revenue notification
    await sendPlatformRevenueEmail({
      sessionId:        data.sessionId,
      userEmail:        userEmail ?? data.userId,
      consultantName,
      minutesUsed:      data.minutesUsed,
      totalCharged,
      platformFee,
      consultantEarned: earnedAmount,
      currency:         data.currency,
      invoiceNumber,
      notesCharge,
    });
  } catch (err) {
    console.error("[connect/completionEmails] error:", err);
  }
}

