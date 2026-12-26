// #334 (owner 26 Dec 2026, mock-up "Birthplace map — bigger"): the map's full-screen button, 22 languages.
export interface MapStrings { full: string; exitFull: string }
const M: Record<string, MapStrings> = {
  en: { full: "Full screen", exitFull: "Smaller" },
  bn: { full: "পুরো স্ক্রিন", exitFull: "ছোট করো" },
  hi: { full: "पूरी स्क्रीन", exitFull: "छोटा करें" },
  mr: { full: "पूर्ण स्क्रीन", exitFull: "लहान करा" },
  gu: { full: "પૂર્ણ સ્ક્રીન", exitFull: "નાનું કરો" },
  pa: { full: "ਪੂਰੀ ਸਕ੍ਰੀਨ", exitFull: "ਛੋਟਾ ਕਰੋ" },
  or: { full: "ପୂର୍ଣ୍ଣ ସ୍କ୍ରିନ୍", exitFull: "ଛୋଟ କରନ୍ତୁ" },
  ta: { full: "முழுத் திரை", exitFull: "சிறிதாக்கு" },
  te: { full: "పూర్తి స్క్రీన్", exitFull: "చిన్నది చేయి" },
  kn: { full: "ಪೂರ್ಣ ಪರದೆ", exitFull: "ಚಿಕ್ಕದು ಮಾಡಿ" },
  ml: { full: "പൂർണ്ണ സ്ക്രീൻ", exitFull: "ചെറുതാക്കുക" },
  ur: { full: "پوری اسکرین", exitFull: "چھوٹا کریں" },
  ar: { full: "ملء الشاشة", exitFull: "تصغير" },
  he: { full: "מסך מלא", exitFull: "הקטנה" },
  es: { full: "Pantalla completa", exitFull: "Reducir" },
  fr: { full: "Plein écran", exitFull: "Réduire" },
  pt: { full: "Tela cheia", exitFull: "Reduzir" },
  de: { full: "Vollbild", exitFull: "Verkleinern" },
  ru: { full: "Во весь экран", exitFull: "Уменьшить" },
  id: { full: "Layar penuh", exitFull: "Perkecil" },
  zh: { full: "全屏", exitFull: "缩小" },
  ja: { full: "全画面", exitFull: "小さく" },
};
export const MAP_STRING_LANGS = Object.keys(M);
export function mapStrings(lang: string): MapStrings { return M[lang] ?? M.en; }
