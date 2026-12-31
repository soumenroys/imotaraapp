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
  one: string;       // "{n} question" (n = 1)
  many: string;      // "{n} questions"
  allDates: string;  // back to the date list
}

const T: Record<string, TrailStrings> = {
  en: { btn: "Earlier conversations", search: "Search your questions and answers…", noMatch: "Nothing found.", today: "Today", yesterday: "Yesterday", close: "Close", one: "{n} question", many: "{n} questions", allDates: "All dates" },
  bn: { btn: "পুরনো আলোচনা", search: "তোমার প্রশ্ন আর উত্তরে খোঁজো…", noMatch: "কিছু পাওয়া গেল না।", today: "আজ", yesterday: "গতকাল", close: "বন্ধ করো", one: "{n}টি প্রশ্ন", many: "{n}টি প্রশ্ন", allDates: "সব তারিখ" },
  hi: { btn: "पुरानी बातचीत", search: "अपने सवाल और जवाब में खोजें…", noMatch: "कुछ नहीं मिला।", today: "आज", yesterday: "कल", close: "बंद करें", one: "{n} सवाल", many: "{n} सवाल", allDates: "सभी तारीखें" },
  mr: { btn: "जुनी संभाषणे", search: "तुमचे प्रश्न आणि उत्तरे शोधा…", noMatch: "काहीही सापडले नाही.", today: "आज", yesterday: "काल", close: "बंद करा", one: "{n} प्रश्न", many: "{n} प्रश्न", allDates: "सर्व तारखा" },
  ta: { btn: "முந்தைய உரையாடல்கள்", search: "உங்கள் கேள்விகளிலும் பதில்களிலும் தேடுங்கள்…", noMatch: "எதுவும் கிடைக்கவில்லை.", today: "இன்று", yesterday: "நேற்று", close: "மூடு", one: "கேள்விகள்: {n}", many: "கேள்விகள்: {n}", allDates: "எல்லா தேதிகளும்" },
  te: { btn: "పాత సంభాషణలు", search: "మీ ప్రశ్నలు, సమాధానాల్లో వెతకండి…", noMatch: "ఏమీ దొరకలేదు.", today: "ఈరోజు", yesterday: "నిన్న", close: "మూసివేయండి", one: "ప్రశ్నలు: {n}", many: "ప్రశ్నలు: {n}", allDates: "అన్ని తేదీలు" },
  kn: { btn: "ಹಿಂದಿನ ಸಂಭಾಷಣೆಗಳು", search: "ನಿಮ್ಮ ಪ್ರಶ್ನೆ ಮತ್ತು ಉತ್ತರಗಳಲ್ಲಿ ಹುಡುಕಿ…", noMatch: "ಏನೂ ಸಿಗಲಿಲ್ಲ.", today: "ಇಂದು", yesterday: "ನಿನ್ನೆ", close: "ಮುಚ್ಚಿ", one: "ಪ್ರಶ್ನೆಗಳು: {n}", many: "ಪ್ರಶ್ನೆಗಳು: {n}", allDates: "ಎಲ್ಲಾ ದಿನಾಂಕಗಳು" },
  ml: { btn: "പഴയ സംഭാഷണങ്ങൾ", search: "നിങ്ങളുടെ ചോദ്യങ്ങളിലും ഉത്തരങ്ങളിലും തിരയൂ…", noMatch: "ഒന്നും കണ്ടെത്തിയില്ല.", today: "ഇന്ന്", yesterday: "ഇന്നലെ", close: "അടയ്ക്കൂ", one: "ചോദ്യങ്ങൾ: {n}", many: "ചോദ്യങ്ങൾ: {n}", allDates: "എല്ലാ തീയതികളും" },
  gu: { btn: "જૂની વાતચીત", search: "તમારા પ્રશ્નો અને જવાબોમાં શોધો…", noMatch: "કંઈ મળ્યું નહીં.", today: "આજે", yesterday: "ગઈકાલે", close: "બંધ કરો", one: "પ્રશ્નો: {n}", many: "પ્રશ્નો: {n}", allDates: "બધી તારીખો" },
  pa: { btn: "ਪੁਰਾਣੀਆਂ ਗੱਲਾਂ", search: "ਆਪਣੇ ਸਵਾਲਾਂ ਤੇ ਜਵਾਬਾਂ ਵਿੱਚ ਲੱਭੋ…", noMatch: "ਕੁਝ ਨਹੀਂ ਮਿਲਿਆ।", today: "ਅੱਜ", yesterday: "ਕੱਲ੍ਹ", close: "ਬੰਦ ਕਰੋ", one: "{n} ਸਵਾਲ", many: "{n} ਸਵਾਲ", allDates: "ਸਾਰੀਆਂ ਤਾਰੀਖਾਂ" },
  or: { btn: "ପୁରୁଣା କଥାବାର୍ତ୍ତା", search: "ତୁମ ପ୍ରଶ୍ନ ଓ ଉତ୍ତରରେ ଖୋଜ…", noMatch: "କିଛି ମିଳିଲା ନାହିଁ।", today: "ଆଜି", yesterday: "ଗତକାଲି", close: "ବନ୍ଦ କର", one: "{n}ଟି ପ୍ରଶ୍ନ", many: "{n}ଟି ପ୍ରଶ୍ନ", allDates: "ସବୁ ତାରିଖ" },
  ur: { btn: "پرانی گفتگو", search: "اپنے سوالوں اور جوابوں میں تلاش کرو…", noMatch: "کچھ نہیں ملا۔", today: "آج", yesterday: "کل", close: "بند کرو", one: "{n} سوال", many: "{n} سوال", allDates: "تمام تاریخیں" },
  ar: { btn: "المحادثات السابقة", search: "ابحث في أسئلتك وإجاباتك…", noMatch: "لم يُعثر على شيء.", today: "اليوم", yesterday: "أمس", close: "إغلاق", one: "الأسئلة: {n}", many: "الأسئلة: {n}", allDates: "كل التواريخ" },
  he: { btn: "שיחות קודמות", search: "חיפוש בשאלות ובתשובות שלכם…", noMatch: "לא נמצא דבר.", today: "היום", yesterday: "אתמול", close: "סגירה", one: "שאלות: {n}", many: "שאלות: {n}", allDates: "כל התאריכים" },
  zh: { btn: "以前的对话", search: "搜索你的问题和回答…", noMatch: "没有找到。", today: "今天", yesterday: "昨天", close: "关闭", one: "{n} 个问题", many: "{n} 个问题", allDates: "所有日期" },
  ja: { btn: "これまでの会話", search: "質問と答えを検索…", noMatch: "見つかりませんでした。", today: "今日", yesterday: "昨日", close: "閉じる", one: "質問 {n} 件", many: "質問 {n} 件", allDates: "すべての日付" },
  id: { btn: "Percakapan sebelumnya", search: "Cari di pertanyaan dan jawabanmu…", noMatch: "Tidak ada yang ditemukan.", today: "Hari ini", yesterday: "Kemarin", close: "Tutup", one: "{n} pertanyaan", many: "{n} pertanyaan", allDates: "Semua tanggal" },
  es: { btn: "Conversaciones anteriores", search: "Busca en tus preguntas y respuestas…", noMatch: "No se encontró nada.", today: "Hoy", yesterday: "Ayer", close: "Cerrar", one: "{n} pregunta", many: "{n} preguntas", allDates: "Todas las fechas" },
  fr: { btn: "Conversations précédentes", search: "Rechercher dans vos questions et réponses…", noMatch: "Rien trouvé.", today: "Aujourd’hui", yesterday: "Hier", close: "Fermer", one: "{n} question", many: "{n} questions", allDates: "Toutes les dates" },
  de: { btn: "Frühere Gespräche", search: "In deinen Fragen und Antworten suchen…", noMatch: "Nichts gefunden.", today: "Heute", yesterday: "Gestern", close: "Schließen", one: "{n} Frage", many: "{n} Fragen", allDates: "Alle Daten" },
  pt: { btn: "Conversas anteriores", search: "Pesquise nas suas perguntas e respostas…", noMatch: "Nada encontrado.", today: "Hoje", yesterday: "Ontem", close: "Fechar", one: "{n} pergunta", many: "{n} perguntas", allDates: "Todas as datas" },
  ru: { btn: "Прошлые разговоры", search: "Поиск по вашим вопросам и ответам…", noMatch: "Ничего не найдено.", today: "Сегодня", yesterday: "Вчера", close: "Закрыть", one: "Вопросов: {n}", many: "Вопросов: {n}", allDates: "Все даты" },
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

/** "3 questions" in the page language (digits in the language's own script). */
export function questionCount(n: number, lang: string, numFn: (n: number, lang: string) => string): string {
  const s = trailStrings(lang);
  return (n === 1 ? s.one : s.many).replace("{n}", numFn(n, lang));
}

/** The Date for a local day key "YYYY-MM-DD" (noon, so no day slips). */
export function dateOfKey(key: string): Date {
  const [Y, M, D] = key.split("-").map(Number);
  return new Date(Y, (M || 1) - 1, D || 1, 12);
}
