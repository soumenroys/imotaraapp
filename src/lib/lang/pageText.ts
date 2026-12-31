// src/lib/lang/pageText.ts
//
// #362 (owner 31 Dec 2026): Settings, How I feel, Daily reflection and History follow the ONE Imotara
// language too. Each page's words live in src/lib/lang/pageText/<page>/<lang>.json; en.json is bundled with
// the page, every other language is a small chunk loaded only when that language is chosen (so 22 languages
// don't make the page heavier). Until a chunk arrives the page shows English for a moment, never blank.
//
// Placeholders are written {name}; fmt() fills them with text, fmtNodes() with links or other elements.
import { useEffect, useState, type ReactNode } from "react";
import { useImotaraLang } from "./imotaraLang";
import { PAGE_TEXT_LOADERS, type PageTextId } from "./pageText/loaders";

export type { PageTextId };
type Dict = Record<string, string>;

const cache = new Map<string, Dict>();

/** The page's words in the one Imotara language (English keys fill any gap). */
export function usePageText<T extends Dict>(page: PageTextId, en: T): { t: T; lang: string } {
  const lang = useImotaraLang();
  const key = `${page}:${lang}`;
  // The loaded words live in state (not read from the module cache during render): the React Compiler
  // memoises render-time reads of module values, so a cache read there would never see the arrived chunk.
  const [loaded, setLoaded] = useState<{ key: string; dict: Dict } | null>(null);

  useEffect(() => {
    if (lang === "en") return;
    const load = PAGE_TEXT_LOADERS[page]?.[lang];
    if (!load) return;
    let live = true;
    const hit = cache.get(key);
    (hit ? Promise.resolve(hit) : load().then((m) => {
      const mod = m as { default?: Dict } & Dict;
      const dict = (mod.default ?? mod) as Dict;
      cache.set(key, dict);
      return dict;
    }))
      .then((dict) => {
        if (live) setLoaded({ key, dict });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [page, lang, key]);

  const dict = lang !== "en" && loaded?.key === key ? loaded.dict : undefined;
  return { t: dict ? ({ ...en, ...dict } as T) : en, lang };
}

/** "{n} days" + { n: 3 } ⇒ "3 days". Unknown placeholders stay as written. */
export function fmt(s: string, vars: Record<string, string | number>): string {
  return s.replace(/\{(\w+)\}/g, (all, k: string) => (k in vars ? String(vars[k]) : all));
}

/** Like fmt(), but a placeholder can become a link or any element: word order stays the language's own. */
export function fmtNodes(s: string, vars: Record<string, ReactNode>): ReactNode[] {
  return s.split(/(\{\w+\})/g).map((part) => {
    const m = /^\{(\w+)\}$/.exec(part);
    return m && m[1] in vars ? vars[m[1]] : part;
  });
}

/** "3 hours ago" / "just now" in the person's language (the browser knows all 22). */
export function timeAgoIn(lang: string, ms: number): string {
  const d = Date.now() - ms;
  try {
    const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
    if (d < 60_000) return rtf.format(0, "second");
    if (d < 3_600_000) return rtf.format(-Math.floor(d / 60_000), "minute");
    if (d < 86_400_000) return rtf.format(-Math.floor(d / 3_600_000), "hour");
  } catch {
    /* very old browser: fall through to the date */
  }
  return new Date(ms).toLocaleDateString(lang, { month: "short", day: "numeric" });
}
