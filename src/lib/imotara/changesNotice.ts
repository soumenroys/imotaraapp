// src/lib/imotara/changesNotice.ts
//
// #361 step 32 (owner 01 Jan 2027): the "What's changing" notice, 30 days before Day 0.
// One notice, built here, the same for every device (web chat, phone and tablet apps, TV): the
// common part for everyone, plus ONLY the lines for the groups this person is in.
//
// Dates (owner: "set it once approved"): nothing shows until BOTH are set on the server —
//   IMOTARA_NOTICE_DAY   the day the card appears (and the emails go, with the owner's OK);
//   IMOTARA_TOKENS_DAY0  Day 0 (already used by freeAllowance.ts; harmless while the switch is off).
// Day 30 = Day 0 + 30 days (oldUsersMoveAt). The card stops on Day 30.
// ⛔ Day 0 less than 30 days after the notice day ⇒ nothing shows (the promise is 30 days' notice).
// Internal accounts can preview it any time with ?preview=1 (sample dates when none are set).

import { oldUsersMoveAt, tokensDay0 } from "@/lib/imotara/freeAllowance";

export const NOTICE_DAY_ENV = "IMOTARA_NOTICE_DAY";
/** Bump when the text changes enough that people should see the card again. */
export const NOTICE_VERSION = "361-1";
const DAY_MS = 24 * 60 * 60 * 1000;

export type NoticeGroup = "A" | "B" | "C" | "D" | "E" | "F" | "G";

export function noticeDay(): Date | null {
  const raw = (process.env[NOTICE_DAY_ENV] ?? "").trim();
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

export type NoticeDates = { notice: Date; day0: Date; day30: Date };

/** The three dates, or null while any is missing or the 30 days' notice would not hold. */
export function noticeDates(): NoticeDates | null {
  const notice = noticeDay();
  const day0 = tokensDay0();
  const day30 = oldUsersMoveAt(day0);
  if (!notice || !day0 || !day30) return null;
  if (day0.getTime() - notice.getTime() < 30 * DAY_MS) return null;
  return { notice, day0, day30 };
}

/** Is the notice on for everyone right now (notice day ≤ now < Day 30)? */
export function noticeLive(now: Date = new Date()): boolean {
  const d = noticeDates();
  return !!d && now >= d.notice && now < d.day30;
}

/** Sample dates for an internal preview before the real ones are set: notice today, Day 0 the first
 *  Saturday at least 30 days later (India time noon, to stay on the right day everywhere), Day 30 after. */
export function sampleDates(now: Date = new Date()): NoticeDates {
  const day0 = new Date(now.getTime() + 30 * DAY_MS);
  while (day0.getUTCDay() !== 6) day0.setTime(day0.getTime() + DAY_MS);
  day0.setUTCHours(6, 30, 0, 0);
  return { notice: now, day0, day30: new Date(day0.getTime() + 30 * DAY_MS) };
}

export type NoticeFacts = {
  guest: boolean;
  grandfather: boolean; // old free Plus (licenses.source = 'grandfather')
  paid: boolean; // paying Plus, paid organisation seat, trial
  credits: number; // old credits still on the account
  family: boolean; // a live family link
  oldApp: boolean; // an app older than 1.8.2
};

/** The person's groups, in the order their lines are shown. Exactly one of A/B/C/D, then E/F/G. */
export function noticeGroups(f: NoticeFacts): NoticeGroup[] {
  const g: NoticeGroup[] = [f.grandfather ? "C" : f.paid ? "D" : f.guest ? "B" : "A"];
  if (f.credits > 0) g.push("E");
  if (f.family) g.push("F");
  if (f.oldApp) g.push("G");
  return g;
}

/** Is this app version older than 1.8.2 (the first with the new packs)? Unknown ⇒ false. */
export function isOldApp(version: string | null | undefined): boolean {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec((version ?? "").trim());
  if (!m) return false;
  const [a, b, c] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return a < 1 || (a === 1 && (b < 8 || (b === 8 && c < 2)));
}

/** "13 February" in the person's language (India time, so the day never shifts). */
export function noticeDate(d: Date, lang: string): string {
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", timeZone: "Asia/Kolkata" };
  // English in the Indian style ("13 February"), as the approved text.
  const loc = lang === "en" ? "en-IN" : lang;
  try {
    return new Intl.DateTimeFormat(loc, opts).format(d);
  } catch {
    return new Intl.DateTimeFormat("en", opts).format(d);
  }
}

/** Midnight India time as a local clock time for this time zone ("6:30 PM"), or null if unknown. */
export function localResetTime(tz: string | null | undefined, lang: string, now: Date = new Date()): string | null {
  const zone = (tz ?? "").trim();
  if (!zone || zone === "Asia/Kolkata" || zone === "Asia/Calcutta") return null;
  // The next India midnight = 18:30 UTC.
  const m = new Date(now);
  m.setUTCHours(18, 30, 0, 0);
  try {
    return new Intl.DateTimeFormat(lang, { hour: "numeric", minute: "2-digit", timeZone: zone }).format(m);
  } catch {
    return null;
  }
}

export function fill(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all));
}

export type NoticeText = Record<string, string>;

export type BuiltNotice = {
  version: string;
  lang: string;
  dates: { notice: string; day0: string; day30: string };
  groups: NoticeGroup[];
  card: { title: string; lead: string; free: string; mine: string; see: string; got: string };
  page: {
    title: string;
    hello: string;
    intro: string;
    sections: { head: string; lines: string[]; list?: boolean; mine?: boolean }[];
    links: { label: string; href: string }[];
    contact: string;
    thanks: string;
    sign: string;
  };
  menu: string;
};

/** The whole notice for one person: text (their language, English filling any gap) + their lines. */
export function buildNotice(a: {
  text: NoticeText;
  en: NoticeText;
  lang: string;
  dates: NoticeDates;
  facts: NoticeFacts;
  tz?: string | null;
  now?: Date;
}): BuiltNotice {
  const t = (k: string) => a.text[k] || a.en[k] || "";
  const vars = {
    day0: noticeDate(a.dates.day0, a.lang),
    day30: noticeDate(a.dates.day30, a.lang),
    n: Math.max(0, Math.floor(a.facts.credits)),
  };
  const f = (k: string, extra: Record<string, string | number> = {}) => fill(t(k), { ...vars, ...extra });
  const groups = noticeGroups(a.facts);
  const time = localResetTime(a.tz, a.lang, a.now);
  return {
    version: NOTICE_VERSION,
    lang: a.lang,
    dates: { notice: a.dates.notice.toISOString(), day0: a.dates.day0.toISOString(), day30: a.dates.day30.toISOString() },
    groups,
    card: { title: t("title"), lead: f("cardLead"), free: t("cardFree"), mine: f(`card${groups[0]}`), see: t("see"), got: t("got") },
    page: {
      title: t("title"),
      hello: t("hello"),
      intro: t("intro"),
      sections: [
        { head: t("freeHead"), lines: [time ? f("free1Local", { time }) : f("free1"), t("free2"), t("free3"), t("free4")], list: true },
        { head: t("nowFreeHead"), lines: [t("nowFree")] },
        { head: f("tokensHead"), lines: [t("tokensLead")] },
        { head: "", lines: ["t1", "t2", "t3", "t4", "t5", "t6"].map(t), list: true },
        { head: "", lines: [t("packs")] },
        { head: t("welcomeHead"), lines: [t("welcome")] },
        { head: t("yoursHead"), lines: groups.map((g) => f(`g${g}`)), mine: true },
        { head: t("detailsHead"), lines: [f("details")] },
      ],
      links: [
        { label: t("terms"), href: "https://www.imotara.com/terms" },
        { label: t("privacy"), href: "https://www.imotara.com/privacy" },
        { label: t("refunds"), href: "https://www.imotara.com/refunds" },
      ],
      contact: t("contact"),
      thanks: t("thanks"),
      sign: t("sign"),
    },
    menu: t("menu"),
  };
}
