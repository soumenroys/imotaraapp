// #361 step 32: the notice text, server side (22 languages; English fills any gap). Loaded on demand.
import EN from "@/lib/lang/pageText/notice/en.json";
import type { NoticeText } from "@/lib/imotara/changesNotice";

export const NOTICE_EN: NoticeText = EN;

export const NOTICE_LOADERS: Record<string, () => Promise<{ default: NoticeText }>> = {
  ar: () => import("@/lib/lang/pageText/notice/ar.json"),
  bn: () => import("@/lib/lang/pageText/notice/bn.json"),
  de: () => import("@/lib/lang/pageText/notice/de.json"),
  es: () => import("@/lib/lang/pageText/notice/es.json"),
  fr: () => import("@/lib/lang/pageText/notice/fr.json"),
  gu: () => import("@/lib/lang/pageText/notice/gu.json"),
  he: () => import("@/lib/lang/pageText/notice/he.json"),
  hi: () => import("@/lib/lang/pageText/notice/hi.json"),
  id: () => import("@/lib/lang/pageText/notice/id.json"),
  ja: () => import("@/lib/lang/pageText/notice/ja.json"),
  kn: () => import("@/lib/lang/pageText/notice/kn.json"),
  ml: () => import("@/lib/lang/pageText/notice/ml.json"),
  mr: () => import("@/lib/lang/pageText/notice/mr.json"),
  or: () => import("@/lib/lang/pageText/notice/or.json"),
  pa: () => import("@/lib/lang/pageText/notice/pa.json"),
  pt: () => import("@/lib/lang/pageText/notice/pt.json"),
  ru: () => import("@/lib/lang/pageText/notice/ru.json"),
  ta: () => import("@/lib/lang/pageText/notice/ta.json"),
  te: () => import("@/lib/lang/pageText/notice/te.json"),
  ur: () => import("@/lib/lang/pageText/notice/ur.json"),
  zh: () => import("@/lib/lang/pageText/notice/zh.json"),
};

export const NOTICE_LANGS = ["en", ...Object.keys(NOTICE_LOADERS)];

/** The text for a language code ("bn", "pt-BR" ⇒ "pt"); unknown ⇒ English. Never throws. */
export async function noticeText(lang: string | null | undefined): Promise<{ lang: string; text: NoticeText }> {
  const code = (lang ?? "").trim().toLowerCase().split(/[-_]/)[0];
  const load = NOTICE_LOADERS[code];
  if (!load) return { lang: "en", text: EN };
  try {
    return { lang: code, text: (await load()).default };
  } catch {
    return { lang: "en", text: EN };
  }
}
