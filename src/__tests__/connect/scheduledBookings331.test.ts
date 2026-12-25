/**
 * #331 (owner OK 25 Dec 2026): scheduled meetings were broken.
 *  ① a scheduled request was cancelled 5 minutes after it was made (the
 *    companion's list cleaned up EVERY pending row older than 5 min);
 *  ② Accept started the session at once and kept the companion busy for hours;
 *  ③ a waiting booking blocked the user from any other session (unique index).
 *
 * New flow: pending → (confirm) pending + confirmed_at → (Start, from 10 min
 * before the time) active. No new status value, so store apps keep working.
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  startState, startWindow, durationMin, isConfirmedBooking, isScheduledRequest,
  expireScheduledBookings, formatWhen, START_EARLY_MIN, DEFAULT_DURATION_MIN,
  noTickDeadline, JOIN_GRACE_MIN,
} from "@/lib/connect/scheduled";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const T = Date.parse("2026-12-26T12:30:00Z"); // 18:00 IST

describe("start window", () => {
  const row = { type: "scheduled", status: "pending", scheduled_at: new Date(T).toISOString(), scheduled_duration_min: 30, confirmed_at: "x" };

  it("opens START_EARLY_MIN before the time and closes at the end of the booking", () => {
    const w = startWindow(row)!;
    expect(w.opensAt).toBe(T - START_EARLY_MIN * 60_000);
    expect(w.closesAt).toBe(T + 30 * 60_000);
  });

  it("too early → open → missed", () => {
    expect(startState(row, T - 11 * 60_000)).toBe("too_early");
    expect(startState(row, T - 10 * 60_000)).toBe("open");
    expect(startState(row, T + 29 * 60_000)).toBe("open");
    expect(startState(row, T + 31 * 60_000)).toBe("missed");
  });

  it("a booking with no length gets the default (same as the overlap check)", () => {
    expect(durationMin({ scheduled_duration_min: null })).toBe(DEFAULT_DURATION_MIN);
    expect(durationMin({ scheduled_duration_min: 3 })).toBe(DEFAULT_DURATION_MIN);
    expect(durationMin({ scheduled_duration_min: 90 })).toBe(90);
  });

  it("request vs confirmed booking", () => {
    expect(isScheduledRequest({ ...row, confirmed_at: null })).toBe(true);
    expect(isConfirmedBooking(row)).toBe(true);
    expect(isConfirmedBooking({ ...row, type: "instant" })).toBe(false);
    expect(isConfirmedBooking({ ...row, status: "active" })).toBe(false);
  });

  it("formats the time in the person's zone, India time when unknown", () => {
    expect(formatWhen(new Date(T).toISOString(), "Asia/Kolkata")).toMatch(/6:00\s*pm/i);
    expect(formatWhen(new Date(T).toISOString(), "not a zone!")).toMatch(/6:00\s*pm/i);
    expect(formatWhen(new Date(T).toISOString(), "Europe/London")).toMatch(/12:30\s*pm/i);
  });
});

describe("🔴 review 25 Dec: a started booking is not 'abandoned' before the user could join", () => {
  // Only the USER's screen ticks; the companion may Start 10 min early.
  it("scheduled: grace counts from the later of Start and the booked time", () => {
    const at = new Date(T).toISOString();
    const startedEarly = new Date(T - 10 * 60_000).toISOString();
    expect(noTickDeadline({ type: "scheduled", started_at: startedEarly, scheduled_at: at }, 15)).toBe(T + JOIN_GRACE_MIN * 60_000);
    const startedLate = new Date(T + 5 * 60_000).toISOString();
    expect(noTickDeadline({ type: "scheduled", started_at: startedLate, scheduled_at: at }, 15)).toBe(T + 5 * 60_000 + JOIN_GRACE_MIN * 60_000);
  });
  it("instant: unchanged (started + its own grace)", () => {
    expect(noTickDeadline({ type: "instant", started_at: new Date(T).toISOString() }, 15)).toBe(T + 15 * 60_000);
  });
  it("both stale paths use the grace for scheduled sessions", () => {
    const list = read("src/app/api/connect/consultant/sessions/route.ts");
    expect(list).toMatch(/and\(last_tick_at\.is\.null,started_at\.lt\.\$\{fiveMinutesAgo\},type\.eq\.instant\)/);
    expect(list).toMatch(/type\.eq\.scheduled,started_at\.lt\.\$\{graceAgo\},scheduled_at\.lt\.\$\{graceAgo\}/);
    expect(read("src/app/api/cron/connect-orphans/route.ts")).toMatch(/noTickDeadline\(s, 15\)/);
  });
  it("an unconfirmed request lapses at its booked time", () => {
    const req = { type: "scheduled", status: "pending", scheduled_at: new Date(T).toISOString(), scheduled_duration_min: 30, confirmed_at: null };
    expect(startState(req, T - 5 * 60_000)).toBe("open");
    expect(startState(req, T + 60_000)).toBe("missed");
  });
});

describe("expiry sweep", () => {
  function mock(rows: Array<Record<string, unknown>>) {
    const cancelled: string[] = [];
    let updateId: string | null = null;
    const supabase = {
      from() {
        const b: Record<string, unknown> = {};
        let isUpdate = false;
        for (const m of ["select", "eq", "lt", "limit"]) b[m] = (...args: unknown[]) => {
          if (isUpdate && m === "eq" && args[0] === "id") updateId = String(args[1]);
          if (isUpdate && m === "select") {
            cancelled.push(updateId!);
            return Promise.resolve({ data: [{ id: updateId }], error: null });
          }
          return b;
        };
        b.update = () => { isUpdate = true; return b; };
        b.then = (res: (v: unknown) => void) => res({ data: rows, error: null });
        return b;
      },
    };
    return { supabase, cancelled };
  }

  it("cancels an unconfirmed request whose time passed, and a confirmed one only after its window", async () => {
    const now = Date.now();
    const iso = (ms: number) => new Date(ms).toISOString();
    const rows = [
      { id: "req-passed", user_id: "u", consultant_id: "c", type: "scheduled", status: "pending", scheduled_at: iso(now - 60_000), confirmed_at: null },
      { id: "conf-in-window", user_id: "u", consultant_id: "c", type: "scheduled", status: "pending", scheduled_at: iso(now - 20 * 60_000), scheduled_duration_min: 60, confirmed_at: iso(now - 86_400_000) },
      { id: "conf-missed", user_id: "u", consultant_id: "c", type: "scheduled", status: "pending", scheduled_at: iso(now - 61 * 60_000), scheduled_duration_min: 60, confirmed_at: iso(now - 86_400_000) },
    ];
    const { supabase, cancelled } = mock(rows);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const out = await expireScheduledBookings(supabase as any);
    expect(cancelled.sort()).toEqual(["conf-missed", "req-passed"]);
    expect(out.find((b) => b.id === "conf-missed")?.confirmed).toBe(true);
    expect(out.find((b) => b.id === "req-passed")?.confirmed).toBe(false);
  });
});

describe("the three old bugs stay fixed", () => {
  const list = read("src/app/api/connect/consultant/sessions/route.ts");
  const post = read("src/app/api/connect/sessions/route.ts");
  const patch = read("src/app/api/connect/sessions/[id]/route.ts");
  const sql = read("docs/sql/connect_v55_scheduled_confirmed.sql");

  it("① the 5-minute clean-up only touches INSTANT requests", () => {
    const i = list.indexOf("fiveMinutesAgo);");
    const block = list.slice(list.indexOf('.update({ status: "cancelled"'), i + 20);
    expect(block).toMatch(/\.eq\("type",\s*"instant"\)/);
  });

  it("② confirming a booking starts nothing (no started_at, no is_busy)", () => {
    const fn = patch.slice(patch.indexOf("async function confirmBooking"), patch.indexOf("export async function GET"));
    expect(fn).toMatch(/confirmed_at:\s*at/);
    expect(fn).not.toMatch(/started_at/);
    expect(fn).not.toMatch(/is_busy/);
    expect(fn).not.toMatch(/status:\s*"active"/);
  });

  it("② an older app's early Accept gets ok:false with the message it will show", () => {
    expect(patch).toMatch(/code:\s*"scheduled_confirmed"[\s\S]{0,80}error:\s*message/);
  });

  it("② Start refuses before the window opens", () => {
    expect(patch).toMatch(/requested === "start" && state === "too_early"/);
    expect(patch).toMatch(/scheduled_too_early/);
  });

  it("③ only instant requests / running sessions block a new booking (code and index)", () => {
    expect(post).toMatch(/if \(type === "instant"\) \{\s*\/\/ Prevent duplicate open sessions/);
    expect(post).toMatch(/type === "instant" && consultant\.is_busy/);
    expect(sql).toMatch(/where status = 'active' or \(status = 'pending' and type = 'instant'\)/);
    // 25 Dec e2e: two more live guards blocked a 2nd open row per user+companion.
    expect(sql).toMatch(/uq_connect_sessions_user_consultant_pending[\s\S]{0,120}where status = 'pending' and type = 'instant'/);
    expect(sql).toMatch(/connect_sessions_no_duplicate_open[\s\S]{0,120}where status = 'active' or \(status = 'pending' and type = 'instant'\)/);
  });

  it("v55 locks confirmed_at and the booked time from direct participant updates", () => {
    expect(sql).toMatch(/new\.confirmed_at is distinct from old\.confirmed_at/);
    expect(sql).toMatch(/new\.scheduled_at is distinct from old\.scheduled_at/);
    // still carries every v47 lock
    expect(sql).toMatch(/call details can only be changed via the service-role API/);
    expect(sql).toMatch(/session billing details can only be changed via the service-role API/);
  });

  it("both crons run the sweep; the orphans cron no longer skips scheduled sessions", () => {
    expect(read("src/app/api/cron/connect-scheduled/route.ts")).toMatch(/expireScheduledBookings\(supabase\)/);
    const orphans = read("src/app/api/cron/connect-orphans/route.ts");
    expect(orphans).toMatch(/expireScheduledBookings\(supabase\)/);
    expect(orphans).not.toMatch(/return s\.type === "instant" && s\.started_at/);
  });
});
