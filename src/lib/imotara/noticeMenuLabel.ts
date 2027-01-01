// #361 step 32: the ☰ menu's "What's new" row (owner 01 Jan: renamed from "What's changing") in 22 languages. Kept inline (not the page chunk) so the
// header on every page stays as light as before. Must match pageText/notice/<lang>.json "menu"
// (checked by changesNotice361.test.ts).
export const NOTICE_MENU_LABEL: Record<string, string> = {
  ar: "ما الجديد",
  bn: "নতুন কী",
  de: "Was ist neu",
  en: "What's new",
  es: "Novedades",
  fr: "Quoi de neuf",
  gu: "નવું શું છે",
  he: "מה חדש",
  hi: "नया क्या है",
  id: "Yang baru",
  ja: "新着情報",
  kn: "ಹೊಸದೇನು",
  ml: "പുതിയതെന്ത്",
  mr: "नवीन काय",
  or: "ନୂଆ କ'ଣ",
  pa: "ਨਵਾਂ ਕੀ ਹੈ",
  pt: "Novidades",
  ru: "Что нового",
  ta: "புதியது என்ன",
  te: "కొత్తగా ఏముంది",
  ur: "نیا کیا ہے",
  zh: "最新动态",
};

export const noticeMenuLabel = (lang: string): string => NOTICE_MENU_LABEL[lang] ?? NOTICE_MENU_LABEL.en;
