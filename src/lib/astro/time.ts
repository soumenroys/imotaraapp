// #334: a birth date + clock time at a place → the UTC moment.
// The offset is taken from the IANA time-zone database for THAT date (Intl), so historical
// changes are honoured — e.g. India before 1942 / during the war years, US daylight saving rules.

/** Offset of `tz` from UTC at the instant `utcMs`, in minutes (local = utc + offset). */
export function tzOffsetMinutes(tz: string, utcMs: number): number {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const p = Object.fromEntries(f.formatToParts(new Date(utcMs)).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return Math.round((asUtc - Math.floor(utcMs / 1000) * 1000) / 60000);
}

export function isValidTimeZone(tz: string): boolean {
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; }
}

/**
 * "YYYY-MM-DD" + "HH:MM" (local clock at `tz`) → UTC Date. Two passes settle the offset at the
 * real instant (needed around daylight-saving changes). Returns null for an impossible input.
 */
export function localToUtc(date: string, time: string, tz: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t || !isValidTimeZone(tz)) return null;
  const [y, mo, da, h, mi] = [+d[1], +d[2], +d[3], +t[1], +t[2]];
  if (mo < 1 || mo > 12 || da < 1 || da > 31 || h > 23 || mi > 59 || y < 1800 || y > 2100) return null;
  const wall = Date.UTC(y, mo - 1, da, h, mi);
  const check = new Date(wall);
  if (check.getUTCDate() !== da || check.getUTCMonth() !== mo - 1) return null; // 31 Feb etc.
  let utc = wall - tzOffsetMinutes(tz, wall) * 60000;
  utc = wall - tzOffsetMinutes(tz, utc) * 60000;
  return new Date(utc);
}
