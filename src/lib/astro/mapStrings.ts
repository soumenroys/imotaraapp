// #334 (owner 26 Dec 2026, mock-up "Birthplace map — bigger"): the map's full-screen button, 22 languages.
export interface MapStrings { full: string; exitFull: string; street: string; satellite: string }
const M: Record<string, MapStrings> = {
  en: { full: "Full screen", exitFull: "Smaller", street: "Map", satellite: "Satellite" },
  bn: { full: "পুরো স্ক্রিন", exitFull: "ছোট করো", street: "মানচিত্র", satellite: "স্যাটেলাইট" },
  hi: { full: "पूरी स्क्रीन", exitFull: "छोटा करें", street: "मानचित्र", satellite: "सैटेलाइट" },
  mr: { full: "पूर्ण स्क्रीन", exitFull: "लहान करा", street: "नकाशा", satellite: "उपग्रह" },
  gu: { full: "પૂર્ણ સ્ક્રીન", exitFull: "નાનું કરો", street: "નકશો", satellite: "સેટેલાઇટ" },
  pa: { full: "ਪੂਰੀ ਸਕ੍ਰੀਨ", exitFull: "ਛੋਟਾ ਕਰੋ", street: "ਨਕਸ਼ਾ", satellite: "ਸੈਟੇਲਾਈਟ" },
  or: { full: "ପୂର୍ଣ୍ଣ ସ୍କ୍ରିନ୍", exitFull: "ଛୋଟ କରନ୍ତୁ", street: "ମାନଚିତ୍ର", satellite: "ସାଟେଲାଇଟ୍" },
  ta: { full: "முழுத் திரை", exitFull: "சிறிதாக்கு", street: "வரைபடம்", satellite: "செயற்கைக்கோள்" },
  te: { full: "పూర్తి స్క్రీన్", exitFull: "చిన్నది చేయి", street: "మ్యాప్", satellite: "ఉపగ్రహ" },
  kn: { full: "ಪೂರ್ಣ ಪರದೆ", exitFull: "ಚಿಕ್ಕದು ಮಾಡಿ", street: "ನಕ್ಷೆ", satellite: "ಉಪಗ್ರಹ" },
  ml: { full: "പൂർണ്ണ സ്ക്രീൻ", exitFull: "ചെറുതാക്കുക", street: "മാപ്പ്", satellite: "ഉപഗ്രഹം" },
  ur: { full: "پوری اسکرین", exitFull: "چھوٹا کریں", street: "نقشہ", satellite: "سیٹلائٹ" },
  ar: { full: "ملء الشاشة", exitFull: "تصغير", street: "خريطة", satellite: "قمر صناعي" },
  he: { full: "מסך מלא", exitFull: "הקטנה", street: "מפה", satellite: "לוויין" },
  es: { full: "Pantalla completa", exitFull: "Reducir", street: "Mapa", satellite: "Satélite" },
  fr: { full: "Plein écran", exitFull: "Réduire", street: "Plan", satellite: "Satellite" },
  pt: { full: "Tela cheia", exitFull: "Reduzir", street: "Mapa", satellite: "Satélite" },
  de: { full: "Vollbild", exitFull: "Verkleinern", street: "Karte", satellite: "Satellit" },
  ru: { full: "Во весь экран", exitFull: "Уменьшить", street: "Карта", satellite: "Спутник" },
  id: { full: "Layar penuh", exitFull: "Perkecil", street: "Peta", satellite: "Satelit" },
  zh: { full: "全屏", exitFull: "缩小", street: "地图", satellite: "卫星" },
  ja: { full: "全画面", exitFull: "小さく", street: "地図", satellite: "航空写真" },
};
export const MAP_STRING_LANGS = Object.keys(M);
export function mapStrings(lang: string): MapStrings { return M[lang] ?? M.en; }
