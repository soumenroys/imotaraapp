// #361 step 26 (owner OK 01 Jan 2027): the /terms, /privacy and /refunds token text shows only while the
// tokens switch is on. These pages are built ahead of time, so switching tokens on (an env change that
// needs a redeploy) shows the new text with no code change. "Last updated" = IMOTARA_TOKENS_DAY0
// (set it on Day 0, e.g. "Feb 14, 2027"); if unset, the build date in India time.
import { tokensEnabled } from "@/lib/imotara/tokensSwitch";

export const tokensLegalOn = (): boolean => tokensEnabled();

export function tokensLegalDate(now: Date = new Date()): string {
  const set = (process.env.IMOTARA_TOKENS_DAY0 ?? "").trim();
  if (set) return set;
  return now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Kolkata" });
}
