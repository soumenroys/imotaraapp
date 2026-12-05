// src/lib/checkinEmail/sweep.ts
// #184: the hourly pass that sends the next-day check-in email to whoever is due.
// The database and the mail sender come in as arguments so the whole pass is testable.
//
// 🔑 The email is marked as sent BEFORE it goes out (a conditional update that only
//    one run can win). If the send then fails, the person simply misses one email.
//    The other way round, a crash between "sent" and "marked" would mail them twice.

import { decideNextDay, type ConsentRow, type SendDecision } from "./rules";
import { buildCheckinEmail } from "./content";

export type SweepDeps = {
  now: Date;
  /** Sends one email; true when the provider accepted it. */
  send: (m: { to: string; subject: string; html: string; text: string; headers?: Record<string, string> }) => Promise<boolean>;
  openUrl: string;
  unsubscribeUrl: (email: string) => string;
  unsubscribeHeaders: (email: string) => Record<string, string> | undefined;
  /** Is this user a guest (anonymous) account? */
  isAnonymous: (userId: string) => Promise<boolean>;
  limit?: number;
};

export type SweepResult = { checked: number; sent: number; skipped: Record<string, number>; errors: string[] };

// Supabase's client type is huge; the sweep needs only from().select/eq/is/... chains.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;

export async function sweepCheckinEmails(db: Db, deps: SweepDeps): Promise<SweepResult> {
  const out: SweepResult = { checked: 0, sent: 0, skipped: {}, errors: [] };
  const skip = (reason: string) => { out.skipped[reason] = (out.skipped[reason] ?? 0) + 1; };

  const { data: rows, error } = await db
    .from("checkin_email_consents")
    .select("user_id, email, consented, consented_at, next_day_sent_at")
    .eq("consented", true)
    .is("next_day_sent_at", null)
    .limit(deps.limit ?? 200);
  if (error) {
    out.errors.push(`consents: ${error.message ?? error}`);
    return out;
  }

  for (const consent of (rows ?? []) as ConsentRow[]) {
    out.checked++;
    try {
      const decision = await check(db, consent, deps);
      if (!decision.send) { skip(decision.reason); continue; }

      // Claim it: only the run whose update still finds next_day_sent_at empty sends.
      const { data: claimed, error: claimErr } = await db
        .from("checkin_email_consents")
        .update({ next_day_sent_at: deps.now.toISOString(), updated_at: deps.now.toISOString() })
        .eq("user_id", consent.user_id)
        .eq("consented", true)
        .is("next_day_sent_at", null)
        .select("user_id");
      if (claimErr) { out.errors.push(`claim: ${claimErr.message ?? claimErr}`); continue; }
      if (!claimed?.length) { skip("claimed_elsewhere"); continue; }

      const name = await preferredName(db, consent.user_id);
      const email = buildCheckinEmail({ name, openUrl: deps.openUrl, unsubscribeUrl: deps.unsubscribeUrl(consent.email) });
      const ok = await deps.send({ to: consent.email, ...email, headers: deps.unsubscribeHeaders(consent.email) });
      if (ok) out.sent++;
      else out.errors.push("send failed (marked as sent, not retried)");
    } catch (e) {
      out.errors.push(String((e as Error)?.message ?? e));
    }
  }
  return out;
}

async function check(db: Db, consent: ConsentRow, deps: SweepDeps): Promise<SendDecision> {
  // Cheap, decisive checks first; the rule function makes the actual decision.
  const [lastReply, lastCrisis, suppressed, age, anon] = await Promise.all([
    db.from("usage_events").select("created_at").eq("user_id", consent.user_id).eq("event_type", "chat_reply")
      .order("created_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("crisis_events").select("created_at").eq("user_id", consent.user_id)
      .order("created_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("broadcast_suppressions").select("email").eq("email", consent.email.toLowerCase()).maybeSingle(),
    db.from("user_memory").select("value").eq("user_id", consent.user_id).eq("key", "user_age_tone").limit(1).maybeSingle(),
    deps.isAnonymous(consent.user_id),
  ]);
  // A failed lookup must never turn into a "yes": crisis or suppression unknown ⇒ no email this hour.
  for (const r of [lastReply, lastCrisis, suppressed, age]) {
    if (r?.error) throw new Error(`lookup: ${r.error.message ?? r.error}`);
  }
  return decideNextDay({
    consent,
    lastReplyAt: lastReply.data?.created_at ?? null,
    lastCrisisAt: lastCrisis.data?.created_at ?? null,
    suppressed: !!suppressed.data,
    ageRange: (age.data?.value as string | undefined) ?? null,
    isAnonymous: anon,
    now: deps.now,
  });
}

async function preferredName(db: Db, userId: string): Promise<string | null> {
  try {
    const { data } = await db.from("user_memory").select("value").eq("user_id", userId).eq("key", "preferred_name").limit(1).maybeSingle();
    return typeof data?.value === "string" ? data.value : null;
  } catch {
    return null;
  }
}
