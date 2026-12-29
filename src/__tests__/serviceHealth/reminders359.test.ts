import { describe, it, expect } from "vitest";
import { remindersDue, daysUntil, todayInIst, reminderMail, type DueRow } from "@/lib/serviceHealth/reminders";

const row = (id: number, due: string | null, extra: Partial<DueRow> = {}): DueRow =>
  ({ id, name: `S${id}`, next_due_on: due, amount: "$10", how_paid: "card", status: "ok", status_note: null, ...extra });

describe("#359 payment reminders", () => {
  it("counts whole days in IST", () => {
    expect(daysUntil("2027-01-05", "2026-12-29")).toBe(7);
    expect(todayInIst(new Date("2026-12-28T19:00:00Z"))).toBe("2026-12-29");
  });

  it("7-day and 1-day reminders, nothing further out or past", () => {
    const due = remindersDue([row(1, "2027-01-05"), row(2, "2026-12-30"), row(3, "2027-01-21"), row(4, "2026-12-20"), row(5, null)], "2026-12-29", new Set());
    expect(due.map((d) => `${d.row.id}:${d.kind}`)).toEqual(["1:7d", "2:1d"]);
  });

  it("never mails the same reminder twice, and catches up a missed day", () => {
    const sent = new Set(["1|2027-01-05|7d"]);
    expect(remindersDue([row(1, "2027-01-05")], "2026-12-30", sent)).toEqual([]);
    expect(remindersDue([row(1, "2027-01-05")], "2027-01-04", sent).map((d) => d.kind)).toEqual(["1d"]);
  });

  it("the mail names each payment, its date and any warning", () => {
    const m = reminderMail([{ row: row(1, "2027-01-05", { name: "Supabase Pro", status: "watch", status_note: "card declined last time" }), days: 7 }]);
    expect(m.subject).toBe("💳 Imotara: 1 payment due soon");
    expect(m.text).toContain("Supabase Pro — $10 — due 2027-01-05 (in 7 days)");
    expect(m.text).toContain("⚠️ card declined last time");
  });
});
