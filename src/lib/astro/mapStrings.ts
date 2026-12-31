// #334 (owner 26 Dec 2026, mock-up "Birthplace map — bigger"): the map's full-screen button, 22 languages.
// #367 (owner 31 Dec 2026, mock-up A): + "Google map" (Google's road map) and the paste-coordinates box.
export interface MapStrings {
  full: string; exitFull: string; street: string; satellite: string;
  google: string; pastePlaceholder: string; pasteGo: string; pasteBad: string;
}
const M: Record<string, MapStrings> = {
  en: { full: "Full screen", exitFull: "Smaller", street: "Map", satellite: "Satellite",
    google: "Google map", pastePlaceholder: "Paste coordinates copied from Google Maps (e.g. 22.5726, 88.3639)", pasteGo: "Place it", pasteBad: "Couldn\u2019t read that. Paste it like 22.5726, 88.3639" },
  bn: { full: "পুরো স্ক্রিন", exitFull: "ছোট করো", street: "মানচিত্র", satellite: "স্যাটেলাইট",
    google: "Google মানচিত্র", pastePlaceholder: "Google Maps থেকে কপি করা স্থানাঙ্ক পেস্ট করো (যেমন 22.5726, 88.3639)", pasteGo: "বসাও", pasteBad: "পড়া গেল না। এভাবে পেস্ট করো: 22.5726, 88.3639" },
  hi: { full: "पूरी स्क्रीन", exitFull: "छोटा करें", street: "मानचित्र", satellite: "सैटेलाइट",
    google: "Google मानचित्र", pastePlaceholder: "Google Maps से कॉपी किए निर्देशांक पेस्ट करें (जैसे 22.5726, 88.3639)", pasteGo: "लगाएँ", pasteBad: "पढ़ा नहीं जा सका। ऐसे पेस्ट करें: 22.5726, 88.3639" },
  mr: { full: "पूर्ण स्क्रीन", exitFull: "लहान करा", street: "नकाशा", satellite: "उपग्रह",
    google: "Google नकाशा", pastePlaceholder: "Google Maps मधून कॉपी केलेले निर्देशांक पेस्ट करा (उदा. 22.5726, 88.3639)", pasteGo: "ठेवा", pasteBad: "वाचता आले नाही. असे पेस्ट करा: 22.5726, 88.3639" },
  gu: { full: "પૂર્ણ સ્ક્રીન", exitFull: "નાનું કરો", street: "નકશો", satellite: "સેટેલાઇટ",
    google: "Google નકશો", pastePlaceholder: "Google Maps માંથી કૉપિ કરેલા કોઑર્ડિનેટ્સ પેસ્ટ કરો (જેમ કે 22.5726, 88.3639)", pasteGo: "મૂકો", pasteBad: "વાંચી શકાયું નહીં. આ રીતે પેસ્ટ કરો: 22.5726, 88.3639" },
  pa: { full: "ਪੂਰੀ ਸਕ੍ਰੀਨ", exitFull: "ਛੋਟਾ ਕਰੋ", street: "ਨਕਸ਼ਾ", satellite: "ਸੈਟੇਲਾਈਟ",
    google: "Google ਨਕਸ਼ਾ", pastePlaceholder: "Google Maps ਤੋਂ ਕਾਪੀ ਕੀਤੇ ਨਿਰਦੇਸ਼ਾਂਕ ਪੇਸਟ ਕਰੋ (ਜਿਵੇਂ 22.5726, 88.3639)", pasteGo: "ਲਗਾਓ", pasteBad: "ਪੜ੍ਹਿਆ ਨਹੀਂ ਜਾ ਸਕਿਆ। ਇੰਝ ਪੇਸਟ ਕਰੋ: 22.5726, 88.3639" },
  or: { full: "ପୂର୍ଣ୍ଣ ସ୍କ୍ରିନ୍", exitFull: "ଛୋଟ କରନ୍ତୁ", street: "ମାନଚିତ୍ର", satellite: "ସାଟେଲାଇଟ୍",
    google: "Google ମାନଚିତ୍ର", pastePlaceholder: "Google Maps ରୁ କପି କରିଥିବା ସ୍ଥାନାଙ୍କ ପେଷ୍ଟ କରନ୍ତୁ (ଯେପରି 22.5726, 88.3639)", pasteGo: "ରଖନ୍ତୁ", pasteBad: "ପଢ଼ି ହେଲା ନାହିଁ। ଏପରି ପେଷ୍ଟ କରନ୍ତୁ: 22.5726, 88.3639" },
  ta: { full: "முழுத் திரை", exitFull: "சிறிதாக்கு", street: "வரைபடம்", satellite: "செயற்கைக்கோள்",
    google: "Google வரைபடம்", pastePlaceholder: "Google Maps-இல் நகலெடுத்த ஆயத்தொலைவுகளை ஒட்டவும் (எ.கா. 22.5726, 88.3639)", pasteGo: "வை", pasteBad: "படிக்க முடியவில்லை. இப்படி ஒட்டவும்: 22.5726, 88.3639" },
  te: { full: "పూర్తి స్క్రీన్", exitFull: "చిన్నది చేయి", street: "మ్యాప్", satellite: "ఉపగ్రహ",
    google: "Google మ్యాప్", pastePlaceholder: "Google Maps నుండి కాపీ చేసిన నిర్దేశాంకాలను అతికించండి (ఉదా. 22.5726, 88.3639)", pasteGo: "ఉంచు", pasteBad: "చదవలేకపోయాం. ఇలా అతికించండి: 22.5726, 88.3639" },
  kn: { full: "ಪೂರ್ಣ ಪರದೆ", exitFull: "ಚಿಕ್ಕದು ಮಾಡಿ", street: "ನಕ್ಷೆ", satellite: "ಉಪಗ್ರಹ",
    google: "Google ನಕ್ಷೆ", pastePlaceholder: "Google Maps ನಿಂದ ನಕಲಿಸಿದ ನಿರ್ದೇಶಾಂಕಗಳನ್ನು ಅಂಟಿಸಿ (ಉದಾ. 22.5726, 88.3639)", pasteGo: "ಇರಿಸಿ", pasteBad: "ಓದಲಾಗಲಿಲ್ಲ. ಹೀಗೆ ಅಂಟಿಸಿ: 22.5726, 88.3639" },
  ml: { full: "പൂർണ്ണ സ്ക്രീൻ", exitFull: "ചെറുതാക്കുക", street: "മാപ്പ്", satellite: "ഉപഗ്രഹം",
    google: "Google മാപ്പ്", pastePlaceholder: "Google Maps-ൽ നിന്ന് പകർത്തിയ കോർഡിനേറ്റുകൾ ഒട്ടിക്കുക (ഉദാ. 22.5726, 88.3639)", pasteGo: "വെക്കുക", pasteBad: "വായിക്കാനായില്ല. ഇങ്ങനെ ഒട്ടിക്കുക: 22.5726, 88.3639" },
  ur: { full: "پوری اسکرین", exitFull: "چھوٹا کریں", street: "نقشہ", satellite: "سیٹلائٹ",
    google: "Google نقشہ", pastePlaceholder: "Google Maps سے کاپی کیے گئے نقاط پیسٹ کریں (مثلاً 22.5726, 88.3639)", pasteGo: "لگائیں", pasteBad: "پڑھا نہیں جا سکا۔ ایسے پیسٹ کریں: 22.5726, 88.3639" },
  ar: { full: "ملء الشاشة", exitFull: "تصغير", street: "خريطة", satellite: "قمر صناعي",
    google: "خريطة Google", pastePlaceholder: "الصق الإحداثيات المنسوخة من Google Maps (مثل 22.5726, 88.3639)", pasteGo: "ضعها", pasteBad: "تعذّرت قراءتها. الصقها هكذا: 22.5726, 88.3639" },
  he: { full: "מסך מלא", exitFull: "הקטנה", street: "מפה", satellite: "לוויין",
    google: "מפת Google", pastePlaceholder: "הדביקו קואורדינטות שהועתקו מ-Google Maps (למשל 22.5726, 88.3639)", pasteGo: "סמנו", pasteBad: "לא הצלחנו לקרוא. הדביקו כך: 22.5726, 88.3639" },
  es: { full: "Pantalla completa", exitFull: "Reducir", street: "Mapa", satellite: "Satélite",
    google: "Mapa de Google", pastePlaceholder: "Pega las coordenadas copiadas de Google Maps (p. ej. 22.5726, 88.3639)", pasteGo: "Colocar", pasteBad: "No se pudo leer. Pégalas así: 22.5726, 88.3639" },
  fr: { full: "Plein écran", exitFull: "Réduire", street: "Plan", satellite: "Satellite",
    google: "Plan Google", pastePlaceholder: "Collez les coordonnées copiées depuis Google Maps (ex. 22.5726, 88.3639)", pasteGo: "Placer", pasteBad: "Lecture impossible. Collez-les ainsi : 22.5726, 88.3639" },
  pt: { full: "Tela cheia", exitFull: "Reduzir", street: "Mapa", satellite: "Satélite",
    google: "Mapa do Google", pastePlaceholder: "Cole as coordenadas copiadas do Google Maps (ex.: 22.5726, 88.3639)", pasteGo: "Colocar", pasteBad: "Não deu para ler. Cole assim: 22.5726, 88.3639" },
  de: { full: "Vollbild", exitFull: "Verkleinern", street: "Karte", satellite: "Satellit",
    google: "Google-Karte", pastePlaceholder: "Aus Google Maps kopierte Koordinaten einfügen (z. B. 22.5726, 88.3639)", pasteGo: "Setzen", pasteBad: "Nicht lesbar. So einfügen: 22.5726, 88.3639" },
  ru: { full: "Во весь экран", exitFull: "Уменьшить", street: "Карта", satellite: "Спутник",
    google: "Карта Google", pastePlaceholder: "Вставьте координаты, скопированные из Google Maps (например, 22.5726, 88.3639)", pasteGo: "Поставить", pasteBad: "Не удалось прочитать. Вставьте так: 22.5726, 88.3639" },
  id: { full: "Layar penuh", exitFull: "Perkecil", street: "Peta", satellite: "Satelit",
    google: "Peta Google", pastePlaceholder: "Tempel koordinat yang disalin dari Google Maps (mis. 22.5726, 88.3639)", pasteGo: "Pasang", pasteBad: "Tidak terbaca. Tempel seperti ini: 22.5726, 88.3639" },
  zh: { full: "全屏", exitFull: "缩小", street: "地图", satellite: "卫星",
    google: "Google 地图", pastePlaceholder: "粘贴从 Google 地图复制的坐标（例如 22.5726, 88.3639）", pasteGo: "放置", pasteBad: "无法识别。请这样粘贴：22.5726, 88.3639" },
  ja: { full: "全画面", exitFull: "小さく", street: "地図", satellite: "航空写真",
    google: "Google マップ", pastePlaceholder: "Google マップでコピーした座標を貼り付け（例: 22.5726, 88.3639）", pasteGo: "置く", pasteBad: "読み取れませんでした。このように貼り付けてください: 22.5726, 88.3639" },
};
export const MAP_STRING_LANGS = Object.keys(M);
export function mapStrings(lang: string): MapStrings { return M[lang] ?? M.en; }
