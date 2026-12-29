// src/lib/serviceHealth/reminders.ts
// #359 part 2 — which payment reminders are due today? Pure, so it is tested.
//
// 🔑 Owner, 29 Dec 2026: show what we pay and when, and warn before a payment
// gets stuck. ⇒ One mail 7 days before and one 1 day before each due date.

export type DueRow = { id: number; name: string; next_due_on: string | null; amount: string | null; how_paid: string | null; status: string; status_note: string | null };
export type ReminderKind = "7d" | "1d";

/** Whole days from today (IST) to a yyyy-mm-dd date. */
export function daysUntil(dueOn: string, todayIst: string): number {
  return Math.round((Date.parse(`${dueOn}T00:00:00Z`) - Date.parse(`${todayIst}T00:00:00Z`)) / 86400000);
}

export function todayInIst(now = new Date()): string {
  return new Date(now.getTime() + 330 * 60000).toISOString().slice(0, 10);
}

/**
 * ⚠️ "Within" rather than "exactly": a day the cron did not run must not lose
 * the reminder. The sent-table makes each (row, due date, kind) mail once.
 */
export function remindersDue(rows: DueRow[], todayIst: string, alreadySent: Set<string>): { row: DueRow; kind: ReminderKind; days: number }[] {
  const out: { row: DueRow; kind: ReminderKind; days: number }[] = [];
  for (const row of rows) {
    if (!row.next_due_on) continue;
    const days = daysUntil(row.next_due_on, todayIst);
    if (days < 0) continue;
    const kind: ReminderKind | null = days <= 1 ? "1d" : days <= 7 ? "7d" : null;
    if (!kind) continue;
    if (alreadySent.has(`${row.id}|${row.next_due_on}|${kind}`)) continue;
    out.push({ row, kind, days });
  }
  return out;
}

export function reminderMail(items: { row: DueRow; days: number }[]): { subject: string; text: string } {
  const lines = items
    .sort((a, b) => a.days - b.days)
    .map(({ row, days }) =>
      `• ${row.name} — ${row.amount ?? "amount not set"} — due ${row.next_due_on} (${days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`}) — ${row.how_paid ?? ""}` +
      (row.status !== "ok" && row.status_note ? `\n    ⚠️ ${row.status_note}` : ""));
  return {
    subject: `💳 Imotara: ${items.length} payment${items.length === 1 ? "" : "s"} due soon`,
    text: [
      "These payments are due soon. Make sure the card on each account still works (or the prepaid balance is enough), so no service gets switched off:",
      "",
      ...lines,
      "",
      "Full list: https://www.imotara.com/admin?section=services",
    ].join("\n"),
  };
}
