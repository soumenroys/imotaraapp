// src/lib/imotara/tokenClock.ts
//
// #361 Phase 2 step 14 (31 Dec 2026): ONE clock for every period — midnight India time.
// Daily free replies, daily caps, weekly letters, monthly arcs and stars periods all turn over here.
// India has no daylight saving, so the offset is fixed. Devices show the time in the person's own
// local time (they get the instant as ISO and format it themselves).
//
// ⛔ Today's free limit still counts from UTC midnight (05:30 India). The switch to this clock
//    happens with the tokens switch, not before.

const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The instant today's India day began (00:00 IST), for the given moment. */
export function istDayStart(now: Date = new Date()): Date {
  const shifted = now.getTime() + IST_OFFSET_MS;
  return new Date(shifted - (((shifted % DAY_MS) + DAY_MS) % DAY_MS) - IST_OFFSET_MS);
}

/** The next midnight India time after the given moment. */
export function nextIstMidnight(now: Date = new Date()): Date {
  return new Date(istDayStart(now).getTime() + DAY_MS);
}

/** The India calendar date (YYYY-MM-DD) of the given moment. */
export function istDate(now: Date = new Date()): string {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** #361 step 24: 00:00 India time on the 1st of this month (the organisation pool's "this month"). */
export function istMonthStart(now: Date = new Date()): Date {
  return new Date(`${istDate(now).slice(0, 7)}-01T00:00:00+05:30`);
}
