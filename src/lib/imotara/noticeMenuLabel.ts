// #361 step 32: the ☰ menu's "What's changing" row in 22 languages. Kept inline (not the page chunk) so the
// header on every page stays as light as before. Must match pageText/notice/<lang>.json "menu"
// (checked by changesNotice361.test.ts).
export const NOTICE_MENU_LABEL: Record<string, string> = {
  ar: "ما الذي يتغيّر",
  bn: "কী বদলাচ্ছে",
  de: "Was sich ändert",
  en: "What's changing",
  es: "Qué cambia",
  fr: "Ce qui change",
  gu: "શું બદલાઈ રહ્યું છે",
  he: "מה משתנה",
  hi: "क्या बदल रहा है",
  id: "Yang berubah",
  ja: "変更点",
  kn: "ಏನು ಬದಲಾಗುತ್ತಿದೆ",
  ml: "എന്താണ് മാറുന്നത്",
  mr: "काय बदलत आहे",
  or: "କ'ଣ ବଦଳୁଛି",
  pa: "ਕੀ ਬਦਲ ਰਿਹਾ ਹੈ",
  pt: "O que está mudando",
  ru: "Что меняется",
  ta: "என்ன மாறுகிறது",
  te: "ఏమి మారుతోంది",
  ur: "کیا بدل رہا ہے",
  zh: "有哪些变化",
};

export const noticeMenuLabel = (lang: string): string => NOTICE_MENU_LABEL[lang] ?? NOTICE_MENU_LABEL.en;
