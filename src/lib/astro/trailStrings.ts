// Owner 31 Dec 2026 (mock-up A "chat trail"): Your stars → 🗂️ earlier conversations shown as one chat,
// grouped by day, with search. Same words on the website, the phone apps and the TV (all show this page).
// Each language keeps the same polite / familiar form the rest of its Stars page already uses.

export interface TrailStrings {
  btn: string;       // the big button + the view's title
  search: string;    // search box placeholder
  noMatch: string;   // search found nothing
  today: string;
  yesterday: string;
  close: string;
}

const T: Record<string, TrailStrings> = {
  en: { btn: "Earlier conversations", search: "Search your questions and answers…", noMatch: "Nothing found.", today: "Today", yesterday: "Yesterday", close: "Close" },
  bn: { btn: "পুরনো আলোচনা", search: "তোমার প্রশ্ন আর উত্তরে খোঁজো…", noMatch: "কিছু পাওয়া গেল না।", today: "আজ", yesterday: "গতকাল", close: "বন্ধ করো" },
  hi: { btn: "पुरानी बातचीत", search: "अपने सवाल और जवाब में खोजें…", noMatch: "कुछ नहीं मिला।", today: "आज", yesterday: "कल", close: "बंद करें" },
  mr: { btn: "जुनी संभाषणे", search: "तुमचे प्रश्न आणि उत्तरे शोधा…", noMatch: "काहीही सापडले नाही.", today: "आज", yesterday: "काल", close: "बंद करा" },
  ta: { btn: "முந்தைய உரையாடல்கள்", search: "உங்கள் கேள்விகளிலும் பதில்களிலும் தேடுங்கள்…", noMatch: "எதுவும் கிடைக்கவில்லை.", today: "இன்று", yesterday: "நேற்று", close: "மூடு" },
  te: { btn: "పాత సంభాషణలు", search: "మీ ప్రశ్నలు, సమాధానాల్లో వెతకండి…", noMatch: "ఏమీ దొరకలేదు.", today: "ఈరోజు", yesterday: "నిన్న", close: "మూసివేయండి" },
  kn: { btn: "ಹಿಂದಿನ ಸಂಭಾಷಣೆಗಳು", search: "ನಿಮ್ಮ ಪ್ರಶ್ನೆ ಮತ್ತು ಉತ್ತರಗಳಲ್ಲಿ ಹುಡುಕಿ…", noMatch: "ಏನೂ ಸಿಗಲಿಲ್ಲ.", today: "ಇಂದು", yesterday: "ನಿನ್ನೆ", close: "ಮುಚ್ಚಿ" },
  ml: { btn: "പഴയ സംഭാഷണങ്ങൾ", search: "നിങ്ങളുടെ ചോദ്യങ്ങളിലും ഉത്തരങ്ങളിലും തിരയൂ…", noMatch: "ഒന്നും കണ്ടെത്തിയില്ല.", today: "ഇന്ന്", yesterday: "ഇന്നലെ", close: "അടയ്ക്കൂ" },
  gu: { btn: "જૂની વાતચીત", search: "તમારા પ્રશ્નો અને જવાબોમાં શોધો…", noMatch: "કંઈ મળ્યું નહીં.", today: "આજે", yesterday: "ગઈકાલે", close: "બંધ કરો" },
  pa: { btn: "ਪੁਰਾਣੀਆਂ ਗੱਲਾਂ", search: "ਆਪਣੇ ਸਵਾਲਾਂ ਤੇ ਜਵਾਬਾਂ ਵਿੱਚ ਲੱਭੋ…", noMatch: "ਕੁਝ ਨਹੀਂ ਮਿਲਿਆ।", today: "ਅੱਜ", yesterday: "ਕੱਲ੍ਹ", close: "ਬੰਦ ਕਰੋ" },
  or: { btn: "ପୁରୁଣା କଥାବାର୍ତ୍ତା", search: "ତୁମ ପ୍ରଶ୍ନ ଓ ଉତ୍ତରରେ ଖୋଜ…", noMatch: "କିଛି ମିଳିଲା ନାହିଁ।", today: "ଆଜି", yesterday: "ଗତକାଲି", close: "ବନ୍ଦ କର" },
  ur: { btn: "پرانی گفتگو", search: "اپنے سوالوں اور جوابوں میں تلاش کرو…", noMatch: "کچھ نہیں ملا۔", today: "آج", yesterday: "کل", close: "بند کرو" },
  ar: { btn: "المحادثات السابقة", search: "ابحث في أسئلتك وإجاباتك…", noMatch: "لم يُعثر على شيء.", today: "اليوم", yesterday: "أمس", close: "إغلاق" },
  he: { btn: "שיחות קודמות", search: "חיפוש בשאלות ובתשובות שלכם…", noMatch: "לא נמצא דבר.", today: "היום", yesterday: "אתמול", close: "סגירה" },
  zh: { btn: "以前的对话", search: "搜索你的问题和回答…", noMatch: "没有找到。", today: "今天", yesterday: "昨天", close: "关闭" },
  ja: { btn: "これまでの会話", search: "質問と答えを検索…", noMatch: "見つかりませんでした。", today: "今日", yesterday: "昨日", close: "閉じる" },
  id: { btn: "Percakapan sebelumnya", search: "Cari di pertanyaan dan jawabanmu…", noMatch: "Tidak ada yang ditemukan.", today: "Hari ini", yesterday: "Kemarin", close: "Tutup" },
  es: { btn: "Conversaciones anteriores", search: "Busca en tus preguntas y respuestas…", noMatch: "No se encontró nada.", today: "Hoy", yesterday: "Ayer", close: "Cerrar" },
  fr: { btn: "Conversations précédentes", search: "Rechercher dans vos questions et réponses…", noMatch: "Rien trouvé.", today: "Aujourd’hui", yesterday: "Hier", close: "Fermer" },
  de: { btn: "Frühere Gespräche", search: "In deinen Fragen und Antworten suchen…", noMatch: "Nichts gefunden.", today: "Heute", yesterday: "Gestern", close: "Schließen" },
  pt: { btn: "Conversas anteriores", search: "Pesquise nas suas perguntas e respostas…", noMatch: "Nada encontrado.", today: "Hoje", yesterday: "Ontem", close: "Fechar" },
  ru: { btn: "Прошлые разговоры", search: "Поиск по вашим вопросам и ответам…", noMatch: "Ничего не найдено.", today: "Сегодня", yesterday: "Вчера", close: "Закрыть" },
};

export const TRAIL_LANGS = Object.keys(T);

export function trailStrings(lang: string | null | undefined): TrailStrings {
  return T[String(lang ?? "en").toLowerCase().split("-")[0]] ?? T.en;
}

export interface TrailItem { id: string; at: string; system: string; topic: string | null; question: string; answer: string }
export interface TrailDay { key: string; items: TrailItem[] }

/** Local calendar day "YYYY-MM-DD" of an ISO time (in the viewer's own time zone). */
export function dayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Oldest day first, oldest question first inside a day (reads like a chat). Optional search filter. */
export function groupTrail(items: TrailItem[], query = ""): TrailDay[] {
  const q = query.trim().toLocaleLowerCase();
  const hit = (x: TrailItem) => !q || x.question.toLocaleLowerCase().includes(q) || x.answer.toLocaleLowerCase().includes(q);
  const sorted = items.filter(hit).slice().sort((a, b) => a.at.localeCompare(b.at));
  const days: TrailDay[] = [];
  for (const it of sorted) {
    const k = dayKey(it.at);
    const last = days[days.length - 1];
    if (last && last.key === k) last.items.push(it);
    else days.push({ key: k, items: [it] });
  }
  return days;
}

/** "Today" / "Yesterday" / a local date in the page language. */
export function dayLabel(key: string, lang: string, now: Date = new Date()): string {
  const s = trailStrings(lang);
  if (key === dayKey(now.toISOString())) return s.today;
  const y = new Date(now); y.setDate(y.getDate() - 1);
  if (key === dayKey(y.toISOString())) return s.yesterday;
  const [Y, M, D] = key.split("-").map(Number);
  try {
    return new Date(Y, (M || 1) - 1, D || 1).toLocaleDateString(lang, { day: "numeric", month: "long", year: Y === now.getFullYear() ? undefined : "numeric" });
  } catch {
    return key;
  }
}
