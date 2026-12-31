// Owner 31 Dec 2026: every date in Your stars is written in full with its weekday —
// "24th December 2026 (Thursday)", "২৪ ডিসেম্বর, ২০২৬ (বৃহস্পতিবার)" — never numbers and slashes.
// Each language writes its own month and weekday names (Intl). A whole month (dasha, life trends) has no
// single day, so it is "March 2027" with the full month name and no weekday.

const base = (lang: string) => String(lang || "en").toLowerCase().split("-")[0];
/** English reads "24 December 2026" in British order; other languages use their own default order. */
const locale = (lang: string) => (base(lang) === "en" ? "en-GB" : lang || "en");

function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return `${n}${n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th"}`;
}

function brackets(lang: string, s: string): string {
  return ["ja", "zh"].includes(base(lang)) ? `（${s}）` : ` (${s})`;
}

/** "24th December 2026 (Thursday)" in the page language. `timeZone` optional (default: the viewer's). */
export function fullDate(d: Date, lang: string, timeZone?: string): string {
  if (Number.isNaN(d.getTime())) return "";
  const tz = timeZone ? { timeZone } : {};
  try {
    const wd = new Intl.DateTimeFormat(locale(lang), { weekday: "long", ...tz }).format(d);
    let day: string;
    if (base(lang) === "en") {
      const parts = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", ...tz }).formatToParts(d);
      const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
      day = `${ordinal(Number(get("day")))} ${get("month")} ${get("year")}`;
    } else {
      day = new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "long", year: "numeric", ...tz }).format(d);
    }
    return `${day}${brackets(lang, wd)}`;
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

/** A calendar date "YYYY-MM-DD" (e.g. a birth date) — no time-zone shift. */
export function fullDateYmd(ymd: string, lang: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd || "");
  if (!m) return ymd;
  return fullDate(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12)), lang, "UTC");
}

// Indian languages say the part of the day in words (সকাল ৯:০৪, शाम 6:00) instead of AM / PM.
const DAY_PERIOD = new Set(["bn", "hi", "mr", "ta", "te", "kn", "ml", "gu", "pa", "ur"]);
const ODIA_PERIOD = (h: number) => (h < 12 ? "ସକାଳ" : h < 16 ? "ଅପରାହ୍ନ" : h < 20 ? "ସନ୍ଧ୍ୟା" : "ରାତି");

/** Time of day in the page language ("18:00", "৯:০৪ সকাল", "शाम 6:00"). */
export function timeOfDay(d: Date, lang: string, timeZone?: string): string {
  const tz = timeZone ? { timeZone } : {};
  try {
    const b = base(lang);
    if (b === "or") {
      const hm = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit", hour12: false, ...tz }).formatToParts(d);
      const h = Number(hm.find((p) => p.type === "hour")?.value ?? 0);
      const m = hm.find((p) => p.type === "minute")?.value ?? "00";
      return `${ODIA_PERIOD(h)} ${((h + 11) % 12) + 1}:${m}`;
    }
    return new Intl.DateTimeFormat(locale(lang), { hour: "numeric", minute: "2-digit", ...(DAY_PERIOD.has(b) ? { dayPeriod: "short" as const } : {}), ...tz }).format(d);
  } catch { return ""; }
}

/** A clock time "HH:MM" (e.g. birth time) in the page language — no time-zone shift. */
export function clockText(hhmm: string, lang: string): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || "");
  if (!m) return hhmm;
  return timeOfDay(new Date(Date.UTC(2000, 0, 1, +m[1], +m[2])), lang, "UTC") || hhmm;
}

/** "24th December 2026 (Thursday), 9:04 am". */
export function fullDateTime(d: Date, lang: string, timeZone?: string): string {
  const day = fullDate(d, lang, timeZone);
  const t = timeOfDay(d, lang, timeZone);
  return t ? `${day}, ${t}` : day;
}

/** Short day for ‹ › buttons: "24 December (Thursday)" (no year). */
export function dayMonthWeekday(d: Date, lang: string): string {
  try {
    const wd = new Intl.DateTimeFormat(locale(lang), { weekday: "long" }).format(d);
    const dm = new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "long" }).format(d);
    return `${dm}${brackets(lang, wd)}`;
  } catch { return ""; }
}

/** A whole month: "March 2027" (full month name, no weekday). Accepts "YYYY-MM" or an ISO time. */
export function monthYear(v: string, lang: string): string {
  const ym = /^(\d{4})-(\d{2})$/.exec(v || "");
  const d = ym ? new Date(Date.UTC(+ym[1], +ym[2] - 1, 15)) : new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  try { return new Intl.DateTimeFormat(locale(lang), { month: "long", year: "numeric", ...(ym ? { timeZone: "UTC" } : {}) }).format(d); }
  catch { return v; }
}
