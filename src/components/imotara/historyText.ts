// src/components/imotara/historyText.ts
//
// #362: the History page and the components it shows share ONE word list,
// src/lib/lang/pageText/history/<lang>.json. Emotion ids ("joy", "sad"…) stay as
// stored; only their display name comes from the list (emo + Id, e.g. emoJoy).
import { usePageText } from "@/lib/lang/pageText";
import HISTORY_EN from "@/lib/lang/pageText/history/en.json";

export { HISTORY_EN };
export type HistoryText = typeof HISTORY_EN;

export function useHistoryText(): { t: HistoryText; lang: string } {
  return usePageText("history", HISTORY_EN);
}

/** Display name of a stored emotion id in the page language; unknown ids show as stored. */
export function emotionName(t: HistoryText, raw: string | null | undefined): string {
  const id = String(raw ?? "").trim().toLowerCase();
  if (!id) return String(raw ?? "");
  const key = `emo${id.charAt(0).toUpperCase()}${id.slice(1)}`;
  const v = (t as Record<string, string>)[key];
  return typeof v === "string" ? v : String(raw);
}

/** First letter upper-case (for labels that were Title-case in English); no-op for scripts without case. */
export function capFirst(s: string, lang: string): string {
  if (!s) return s;
  try {
    return s.charAt(0).toLocaleUpperCase(lang) + s.slice(1);
  } catch {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
}

/** Short weekday name for a JS day number (0 = Sunday) in the page language. */
export function weekdayShort(lang: string, day: number): string {
  // 4 Jan 2026 is a Sunday
  const d = new Date(2026, 0, 4 + day);
  try {
    return d.toLocaleDateString(lang, { weekday: "short" });
  } catch {
    return d.toLocaleDateString("en", { weekday: "short" });
  }
}
