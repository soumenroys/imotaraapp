/**
 * #332 P7: billing didn't check the companion was there — a companion who
 * pressed Accept / Start and walked away kept the user's meter running.
 * Now the companion's screen sends "still here"; the user's tick bills a minute
 * only while that is fresh, bills nothing while the companion is away, and
 * ends the session after 10 minutes without them.
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  companionStateAt, COMPANION_AWAY_MS, COMPANION_GONE_MS, COMPANION_PING_MS,
} from "@/lib/connect/companionPresence";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const T = Date.parse("2026-12-26T12:30:00Z");
const iso = (ms: number) => new Date(ms).toISOString();

describe("companion state rule", () => {
  it("present → away → gone by the time since last seen", () => {
    expect(companionStateAt({ nowMs: T, seenAt: iso(T - 60_000), startedAt: null })).toBe("present");
    expect(companionStateAt({ nowMs: T, seenAt: iso(T - COMPANION_AWAY_MS), startedAt: null })).toBe("present");
    expect(companionStateAt({ nowMs: T, seenAt: iso(T - COMPANION_AWAY_MS - 1), startedAt: null })).toBe("away");
    expect(companionStateAt({ nowMs: T, seenAt: iso(T - COMPANION_GONE_MS - 1), startedAt: null })).toBe("gone");
  });

  it("never pinged ⇒ unknown: an old app build with no ping is billed exactly as before", () => {
    expect(companionStateAt({ nowMs: T, seenAt: null, startedAt: iso(T - 30_000) })).toBe("unknown");
    expect(companionStateAt({ nowMs: T, seenAt: null, startedAt: iso(T - 60 * 60_000) })).toBe("unknown");
  });

  it("an old ping (a booking opened days ago) never ends a session that has just started", () => {
    expect(companionStateAt({ nowMs: T, seenAt: iso(T - 3 * 86_400_000), startedAt: iso(T - 60_000) })).toBe("present");
    expect(companionStateAt({ nowMs: T, seenAt: iso(T - 3 * 86_400_000), startedAt: iso(T - 5 * 60_000) })).toBe("away");
  });

  it("nothing to measure ⇒ unknown (billed as before — no SQL yet)", () => {
    expect(companionStateAt({ nowMs: T, seenAt: null, startedAt: null })).toBe("unknown");
  });

  it("pings are well inside the away limit (a missed ping never pauses billing)", () => {
    expect(COMPANION_PING_MS * 3).toBeLessThan(COMPANION_AWAY_MS);
  });
});

describe("wiring", () => {
  const tick = read("src/app/api/connect/sessions/[id]/tick/route.ts");

  it("the tick asks for the companion's state before billing", () => {
    const i = tick.indexOf("companionState(");
    expect(i).toBeGreaterThan(0);
    expect(i).toBeLessThan(tick.indexOf("// Deduct 1 minute"));
    expect(tick).toMatch(/presence === "away"[\s\S]{0,400}companion_away: true/);
  });

  it("an away tick writes only last_tick_at — no minutes, no money", () => {
    const away = tick.slice(tick.indexOf('presence === "away"'), tick.indexOf("const companionGone"));
    expect(away).toMatch(/update\(\{ last_tick_at: now \}\)/);
    expect(away).not.toMatch(/minutes_used:|amount_charged:|credit_minutes_used:/);
  });

  it("gone ⇒ the session ends through the same completion path", () => {
    expect(tick).toMatch(/if \(balanceBefore <= 0 \|\| companionGone\)/);
    expect(tick).toMatch(/reason: "companion_left"/);
  });

  it("only the companion can say 'still here'", () => {
    const r = read("src/app/api/connect/sessions/[id]/presence/route.ts");
    expect(r).toMatch(/c\?\.user_id !== user\.id[\s\S]{0,80}403/);
  });

  it("ONLY the presence route writes the seen time (old builds stay 'unknown')", () => {
    for (const f of ["src/app/api/connect/sessions/[id]/route.ts", "src/app/api/connect/sessions/[id]/messages/route.ts", "src/app/api/connect/sessions/[id]/call-token/route.ts"]) {
      expect(read(f)).not.toMatch(/markCompanionSeen/);
    }
  });

  it("the in-app call page (served by the website) pings for the companion — store builds too", () => {
    const e = read("src/app/embed/call/[id]/page.tsx");
    expect(e).toMatch(/if \(isUser \|\| !hasToken \|\| !id \|\| !sessionActive\) return;/);
    expect(e).toMatch(/\/presence`, \{ method: "POST" \}/);
  });

  it("a session ended because the companion left says so, and that unused minutes stay", () => {
    expect(read("src/app/connect/session/[id]/page.tsx")).toMatch(/d\.reason === "companion_left"\) setCompanionLeft\(true\)/);
  });

  it("the web companion page pings; the user page says they are not charged", () => {
    const page = read("src/app/connect/session/[id]/page.tsx");
    expect(page).toMatch(/\/presence`, \{ method: "POST"/);
    expect(page).toMatch(/setCompanionAway\(d\.companion_away === true\)/);
    expect(page).toMatch(/companionAway && isActive && isMine/);
  });

  it("v56 adds the column and locks it against direct writes", () => {
    const sql = read("docs/sql/connect_v56_payments_family_fixes.sql");
    expect(sql).toMatch(/add column if not exists companion_seen_at timestamptz/);
    expect(sql).toMatch(/new\.companion_seen_at is distinct from old\.companion_seen_at/);
  });
});
