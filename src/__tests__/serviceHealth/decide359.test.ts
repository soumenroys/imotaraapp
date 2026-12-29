import { describe, it, expect } from "vitest";
import { decide, formatDuration, istStamp, type PrevStatus } from "@/lib/serviceHealth/decide";

const T0 = "2026-12-28T17:10:00.000Z";
const plus = (min: number) => new Date(Date.parse(T0) + min * 60000).toISOString();
const down = { state: "down" as const, detail: "401" };
const ok = { state: "ok" as const, detail: "fine" };

function prev(p: Partial<NonNullable<PrevStatus>>): PrevStatus {
  return { state: "ok", since: T0, failStreak: 0, lastAlertAt: null, openIncidentId: null, ...p };
}

describe("#359 service-health decisions", () => {
  it("one failed check logs an outage but does not mail (could be a blip)", () => {
    const d = decide(prev({}), down, T0);
    expect(d).toMatchObject({ state: "down", failStreak: 1, action: "open_incident", since: T0 });
  });

  it("the second failed check in a row mails, keeping the first-seen time", () => {
    const d = decide(prev({ state: "down", failStreak: 1, since: T0 }), down, plus(5));
    expect(d).toMatchObject({ action: "alert_down", failStreak: 2, since: T0 });
  });

  it("stays quiet while down, then reminds once 6 h after the last mail", () => {
    const quiet = decide(prev({ state: "down", failStreak: 5, lastAlertAt: plus(5) }), down, plus(60));
    expect(quiet.action).toBe("none");
    const remind = decide(prev({ state: "down", failStreak: 80, lastAlertAt: plus(5) }), down, plus(5 + 360));
    expect(remind.action).toBe("remind_down");
  });

  it("coming back after a mailed outage sends RESTORED", () => {
    const d = decide(prev({ state: "down", failStreak: 3, since: T0 }), ok, plus(745));
    expect(d).toMatchObject({ state: "ok", action: "restored", failStreak: 0 });
  });

  it("a blip that cleared before any mail restores quietly", () => {
    expect(decide(prev({ state: "down", failStreak: 1 }), ok, plus(5)).action).toBe("restored_quietly");
  });

  it("a first-ever check that is down starts an outage (no previous row)", () => {
    expect(decide(null, down, T0).action).toBe("open_incident");
  });

  it("warnings mail at most once a day", () => {
    const warn = { state: "warn" as const, detail: "SSL 10 days" };
    expect(decide(prev({}), warn, T0).action).toBe("warn");
    expect(decide(prev({ state: "warn", lastAlertAt: T0 }), warn, plus(60)).action).toBe("none");
    expect(decide(prev({ state: "warn", lastAlertAt: T0 }), warn, plus(1440)).action).toBe("warn");
    expect(decide(prev({ state: "warn", lastAlertAt: T0 }), ok, plus(10)).action).toBe("warn_cleared");
  });

  it("healthy stays healthy with no mail", () => {
    expect(decide(prev({}), ok, plus(5))).toMatchObject({ state: "ok", action: "none", since: T0 });
  });

  it("says durations and times the way a person reads them", () => {
    expect(formatDuration(637 * 60000)).toBe("10 h 37 min");
    expect(formatDuration(9 * 60000)).toBe("9 min");
    expect(formatDuration((1440 + 65) * 60000)).toBe("1 d 1 h 5 min");
    expect(istStamp(T0)).toBe("28 Dec 2026, 22:40 IST");
  });
});

describe("#359 outage start is never invented (29 Dec 2026: '20 min' for a days-long outage)", () => {
  it("already down when the monitor first checked ⇒ 'more than', real start not known", async () => {
    const { describeOutage } = await import("@/lib/serviceHealth/decide");
    const o = describeOutage(null, T0, plus(20));
    expect(o.kind).toBe("before_monitoring");
    expect(o.forLine).toBe("more than 20 min (real start not known)");
    expect(o.downLine).toMatch(/^before .*real start is not known/);
  });

  it("seen working on the check just before ⇒ exact time", async () => {
    const { describeOutage } = await import("@/lib/serviceHealth/decide");
    const o = describeOutage(plus(-5), T0, plus(37));
    expect(o).toMatchObject({ kind: "exact", forLine: "37 min" });
  });

  it("checks stopped for a while before it was found down ⇒ a window, not one time", async () => {
    const { describeOutage } = await import("@/lib/serviceHealth/decide");
    const o = describeOutage(plus(-120), T0, plus(30));
    expect(o.kind).toBe("between");
    expect(o.forLine).toBe("30 min to 2 h 30 min");
    expect(o.downLine).toMatch(/^between /);
  });
});
