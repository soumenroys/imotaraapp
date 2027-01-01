// #361 step 25: the ☰ menu's "Tokens" row in 22 languages. Kept inline (not the page chunk) so the
// header on every page stays as light as before. Must match pageText/tokens/<lang>.json "menuTokens"
// (checked by tokenWords361.test.ts).
export const TOKENS_MENU_LABEL: Record<string, string> = {
  ar: "الرموز",
  bn: "টোকেন",
  de: "Tokens",
  en: "Tokens",
  es: "Tokens",
  fr: "Jetons",
  gu: "ટોકન",
  he: "אסימונים",
  hi: "टोकन",
  id: "Token",
  ja: "トークン",
  kn: "ಟೋಕನ್‌ಗಳು",
  ml: "ടോക്കണുകൾ",
  mr: "टोकन",
  or: "ଟୋକେନ୍",
  pa: "ਟੋਕਨ",
  pt: "Tokens",
  ru: "Токены",
  ta: "டோக்கன்கள்",
  te: "టోకెన్లు",
  ur: "ٹوکن",
  zh: "代币",
};

export const tokensMenuLabel = (lang: string): string => TOKENS_MENU_LABEL[lang] ?? TOKENS_MENU_LABEL.en;
