// src/lib/imotara/moodHeadlines.ts
//
// #220 (owner, 29 Nov 2026: "mood line, 22 languages"): the chat header pill and the tone card
// showed "Captured N message(s)" (cloud analysis — a count, not a feeling) or an English-only mood
// line (on-device analysis). Both now carry a mood KEY, and the page shows that key's line in the
// person's language (same language choice as #218 ⇒ analysisLang()). Plain description of the
// tone of what was written — never a diagnosis, never advice.

import type { AnalysisLang } from "./analysisLines";

export const MOOD_KEYS = [
  "joy", "surprise", "calmPositive", "calmHeavy", "unclear",
  "sadness", "anger", "fear", "disgust", "mixed", "none",
] as const;
export type MoodKey = (typeof MOOD_KEYS)[number];

export const MOOD_HEADLINES: Record<AnalysisLang, Record<MoodKey, string>> = {
  en: { joy: "Mostly positive with moments of ease", surprise: "Curious, with a few unexpected turns", calmPositive: "Calm with a gentle positive tone", calmHeavy: "Calm with a slightly heavy tone", unclear: "No clear tone yet", sadness: "A heavier tone lately", anger: "Irritation and pushback are noticeable", fear: "Worry and uncertainty are present", disgust: "Aversion shows up in places", mixed: "Mixed feelings overall", none: "No analysis yet" },
  hi: { joy: "ज़्यादातर अच्छा, कुछ सुकून भरे पल", surprise: "जिज्ञासा, कुछ अनपेक्षित मोड़ों के साथ", calmPositive: "शांत, हल्का सकारात्मक भाव", calmHeavy: "शांत, थोड़ा भारी भाव", unclear: "अभी कोई साफ़ भाव नहीं दिखा", sadness: "हाल में मन थोड़ा भारी है", anger: "झुंझलाहट और विरोध दिख रहा है", fear: "चिंता और अनिश्चितता है", disgust: "कहीं-कहीं अरुचि दिख रही है", mixed: "कुल मिलाकर मिले-जुले भाव", none: "अभी कोई विश्लेषण नहीं" },
  mr: { joy: "बहुतेक सकारात्मक, काही निवांत क्षण", surprise: "कुतूहल, काही अनपेक्षित वळणांसह", calmPositive: "शांत, हलका सकारात्मक सूर", calmHeavy: "शांत, थोडा जड सूर", unclear: "अजून स्पष्ट सूर जाणवत नाही", sadness: "अलीकडे मन थोडं जड आहे", anger: "चिडचिड आणि विरोध जाणवतोय", fear: "काळजी आणि अनिश्चितता आहे", disgust: "काही ठिकाणी नावड दिसते", mixed: "एकूण संमिश्र भावना", none: "अजून विश्लेषण नाही" },
  bn: { joy: "বেশিরভাগই ভালো, কিছু স্বস্তির মুহূর্ত", surprise: "কৌতূহল, কয়েকটা অপ্রত্যাশিত মোড়সহ", calmPositive: "শান্ত, হালকা ইতিবাচক সুর", calmHeavy: "শান্ত, একটু ভারী সুর", unclear: "এখনও স্পষ্ট কোনো সুর বোঝা যায়নি", sadness: "সম্প্রতি একটু ভারী সুর", anger: "বিরক্তি আর প্রতিরোধ চোখে পড়ছে", fear: "দুশ্চিন্তা আর অনিশ্চয়তা আছে", disgust: "কোথাও কোথাও অনীহা দেখা যাচ্ছে", mixed: "সব মিলিয়ে মিশ্র অনুভূতি", none: "এখনও কোনো বিশ্লেষণ নেই" },
  ta: { joy: "பெரும்பாலும் நேர்மறை, சில நிம்மதியான தருணங்கள்", surprise: "ஆர்வம், சில எதிர்பாராத திருப்பங்களுடன்", calmPositive: "அமைதி, மென்மையான நேர்மறை தொனி", calmHeavy: "அமைதி, சற்று கனமான தொனி", unclear: "இன்னும் தெளிவான தொனி தெரியவில்லை", sadness: "சமீபத்தில் சற்று கனமான தொனி", anger: "எரிச்சலும் எதிர்ப்பும் தெரிகிறது", fear: "கவலையும் நிச்சயமின்மையும் உள்ளன", disgust: "சில இடங்களில் வெறுப்பு தெரிகிறது", mixed: "மொத்தத்தில் கலவையான உணர்வுகள்", none: "இன்னும் பகுப்பாய்வு இல்லை" },
  te: { joy: "ఎక్కువగా సానుకూలంగా, కొన్ని హాయి క్షణాలు", surprise: "ఆసక్తి, కొన్ని ఊహించని మలుపులతో", calmPositive: "ప్రశాంతం, మృదువైన సానుకూల ధోరణి", calmHeavy: "ప్రశాంతం, కొంచెం బరువైన ధోరణి", unclear: "ఇంకా స్పష్టమైన ధోరణి కనిపించలేదు", sadness: "ఇటీవల కొంచెం బరువైన ధోరణి", anger: "చిరాకు, ఎదురుతిరుగుడు కనిపిస్తున్నాయి", fear: "ఆందోళన, అనిశ్చితి ఉన్నాయి", disgust: "అక్కడక్కడ అయిష్టం కనిపిస్తోంది", mixed: "మొత్తంగా మిశ్రమ భావాలు", none: "ఇంకా విశ్లేషణ లేదు" },
  kn: { joy: "ಹೆಚ್ಚಾಗಿ ಸಕಾರಾತ್ಮಕ, ಕೆಲವು ನೆಮ್ಮದಿಯ ಕ್ಷಣಗಳು", surprise: "ಕುತೂಹಲ, ಕೆಲವು ಅನಿರೀಕ್ಷಿತ ತಿರುವುಗಳೊಂದಿಗೆ", calmPositive: "ಶಾಂತ, ಮೃದುವಾದ ಸಕಾರಾತ್ಮಕ ಧ್ವನಿ", calmHeavy: "ಶಾಂತ, ಸ್ವಲ್ಪ ಭಾರವಾದ ಧ್ವನಿ", unclear: "ಇನ್ನೂ ಸ್ಪಷ್ಟ ಧ್ವನಿ ಕಾಣಿಸಿಲ್ಲ", sadness: "ಇತ್ತೀಚೆಗೆ ಸ್ವಲ್ಪ ಭಾರವಾದ ಧ್ವನಿ", anger: "ಕಿರಿಕಿರಿ ಮತ್ತು ವಿರೋಧ ಕಾಣುತ್ತಿದೆ", fear: "ಚಿಂತೆ ಮತ್ತು ಅನಿಶ್ಚಿತತೆ ಇದೆ", disgust: "ಅಲ್ಲಲ್ಲಿ ಅಸಹ್ಯ ಕಾಣುತ್ತಿದೆ", mixed: "ಒಟ್ಟಾರೆ ಮಿಶ್ರ ಭಾವನೆಗಳು", none: "ಇನ್ನೂ ವಿಶ್ಲೇಷಣೆ ಇಲ್ಲ" },
  ml: { joy: "കൂടുതലും പോസിറ്റീവ്, ചില ആശ്വാസ നിമിഷങ്ങൾ", surprise: "ജിജ്ഞാസ, ചില അപ്രതീക്ഷിത വഴിത്തിരിവുകളോടെ", calmPositive: "ശാന്തം, മൃദുവായ പോസിറ്റീവ് ഭാവം", calmHeavy: "ശാന്തം, അൽപ്പം ഭാരമുള്ള ഭാവം", unclear: "ഇതുവരെ വ്യക്തമായ ഭാവം കാണുന്നില്ല", sadness: "ഈയിടെ അൽപ്പം ഭാരമുള്ള ഭാവം", anger: "അസ്വസ്ഥതയും എതിർപ്പും കാണുന്നു", fear: "ആശങ്കയും അനിശ്ചിതത്വവുമുണ്ട്", disgust: "ചിലയിടങ്ങളിൽ വെറുപ്പ് കാണുന്നു", mixed: "മൊത്തത്തിൽ സമ്മിശ്ര വികാരങ്ങൾ", none: "ഇതുവരെ വിശകലനം ഇല്ല" },
  gu: { joy: "મોટે ભાગે સકારાત્મક, થોડી હળવાશની પળો", surprise: "કુતૂહલ, થોડા અણધાર્યા વળાંકો સાથે", calmPositive: "શાંત, હળવો સકારાત્મક સૂર", calmHeavy: "શાંત, થોડો ભારે સૂર", unclear: "હજી સ્પષ્ટ સૂર દેખાયો નથી", sadness: "હમણાંથી થોડો ભારે સૂર", anger: "ચીડ અને વિરોધ દેખાય છે", fear: "ચિંતા અને અનિશ્ચિતતા છે", disgust: "ક્યાંક ક્યાંક અણગમો દેખાય છે", mixed: "એકંદરે મિશ્ર લાગણીઓ", none: "હજી કોઈ વિશ્લેષણ નથી" },
  pa: { joy: "ਜ਼ਿਆਦਾਤਰ ਸਕਾਰਾਤਮਕ, ਕੁਝ ਸੁਕੂਨ ਭਰੇ ਪਲ", surprise: "ਉਤਸੁਕਤਾ, ਕੁਝ ਅਣਕਿਆਸੇ ਮੋੜਾਂ ਨਾਲ", calmPositive: "ਸ਼ਾਂਤ, ਹਲਕਾ ਸਕਾਰਾਤਮਕ ਸੁਰ", calmHeavy: "ਸ਼ਾਂਤ, ਥੋੜ੍ਹਾ ਭਾਰੀ ਸੁਰ", unclear: "ਅਜੇ ਕੋਈ ਸਾਫ਼ ਸੁਰ ਨਹੀਂ ਦਿਸਿਆ", sadness: "ਹਾਲ ਹੀ ਵਿੱਚ ਥੋੜ੍ਹਾ ਭਾਰੀ ਸੁਰ", anger: "ਖਿਝ ਅਤੇ ਵਿਰੋਧ ਦਿਸ ਰਿਹਾ ਹੈ", fear: "ਚਿੰਤਾ ਅਤੇ ਅਨਿਸ਼ਚਿਤਤਾ ਹੈ", disgust: "ਕਿਤੇ-ਕਿਤੇ ਨਾਪਸੰਦਗੀ ਦਿਸਦੀ ਹੈ", mixed: "ਕੁੱਲ ਮਿਲਾ ਕੇ ਮਿਲੀਆਂ-ਜੁਲੀਆਂ ਭਾਵਨਾਵਾਂ", none: "ਅਜੇ ਕੋਈ ਵਿਸ਼ਲੇਸ਼ਣ ਨਹੀਂ" },
  or: { joy: "ଅଧିକାଂଶ ସକାରାତ୍ମକ, କିଛି ଆରାମର ମୁହୂର୍ତ୍ତ", surprise: "କୌତୂହଳ, କିଛି ଅପ୍ରତ୍ୟାଶିତ ମୋଡ଼ ସହ", calmPositive: "ଶାନ୍ତ, ହାଲୁକା ସକାରାତ୍ମକ ସ୍ୱର", calmHeavy: "ଶାନ୍ତ, ଟିକିଏ ଭାରି ସ୍ୱର", unclear: "ଏପର୍ଯ୍ୟନ୍ତ ସ୍ପଷ୍ଟ ସ୍ୱର ଦେଖାଯାଇନାହିଁ", sadness: "ନିକଟରେ ଟିକିଏ ଭାରି ସ୍ୱର", anger: "ବିରକ୍ତି ଓ ବିରୋଧ ଦେଖାଯାଉଛି", fear: "ଚିନ୍ତା ଓ ଅନିଶ୍ଚିତତା ଅଛି", disgust: "କେଉଁଠି କେଉଁଠି ଅରୁଚି ଦେଖାଯାଉଛି", mixed: "ସମୁଦାୟରେ ମିଶ୍ରିତ ଭାବନା", none: "ଏପର୍ଯ୍ୟନ୍ତ କୌଣସି ବିଶ୍ଳେଷଣ ନାହିଁ" },
  ur: { joy: "زیادہ تر مثبت، کچھ سکون کے لمحے", surprise: "تجسس، کچھ غیر متوقع موڑوں کے ساتھ", calmPositive: "پرسکون، ہلکا مثبت لہجہ", calmHeavy: "پرسکون، تھوڑا بھاری لہجہ", unclear: "ابھی کوئی واضح لہجہ نظر نہیں آیا", sadness: "حال ہی میں ذرا بھاری لہجہ", anger: "جھنجھلاہٹ اور مزاحمت نمایاں ہے", fear: "فکر اور بے یقینی موجود ہے", disgust: "کہیں کہیں ناپسندیدگی نظر آتی ہے", mixed: "مجموعی طور پر ملے جلے جذبات", none: "ابھی کوئی تجزیہ نہیں" },
  ar: { joy: "إيجابي في الغالب مع لحظات من الارتياح", surprise: "فضول مع بعض المنعطفات غير المتوقعة", calmPositive: "هادئ بنبرة إيجابية لطيفة", calmHeavy: "هادئ بنبرة ثقيلة قليلًا", unclear: "لا تتضح النبرة بعد", sadness: "نبرة أثقل مؤخرًا", anger: "الانزعاج والممانعة واضحان", fear: "هناك قلق وعدم يقين", disgust: "يظهر النفور في بعض المواضع", mixed: "مشاعر مختلطة عمومًا", none: "لا يوجد تحليل بعد" },
  he: { joy: "בעיקר חיובי, עם רגעים של רוגע", surprise: "סקרנות, עם כמה תפניות לא צפויות", calmPositive: "רגוע, עם נימה חיובית עדינה", calmHeavy: "רגוע, עם נימה מעט כבדה", unclear: "הנימה עדיין לא ברורה", sadness: "נימה כבדה יותר לאחרונה", anger: "ניכרים עצבנות והתנגדות", fear: "יש דאגה וחוסר ודאות", disgust: "סלידה מופיעה פה ושם", mixed: "רגשות מעורבים בסך הכול", none: "עדיין אין ניתוח" },
  de: { joy: "Überwiegend positiv, mit Momenten der Leichtigkeit", surprise: "Neugierig, mit ein paar unerwarteten Wendungen", calmPositive: "Ruhig, mit leicht positivem Ton", calmHeavy: "Ruhig, mit etwas schwerem Ton", unclear: "Noch kein klarer Ton erkennbar", sadness: "Zuletzt ein schwererer Ton", anger: "Ärger und Gegenwehr sind spürbar", fear: "Sorge und Unsicherheit sind da", disgust: "Hier und da zeigt sich Abneigung", mixed: "Insgesamt gemischte Gefühle", none: "Noch keine Auswertung" },
  ja: { joy: "おおむね前向きで、ほっとする瞬間も", surprise: "好奇心と、いくつかの思いがけない展開", calmPositive: "穏やかで、やわらかく前向きなトーン", calmHeavy: "穏やかだけど、少し重めのトーン", unclear: "まだはっきりしたトーンは見えていません", sadness: "最近は少し重めのトーン", anger: "いら立ちや反発が見られる", fear: "心配や不安がある", disgust: "ところどころに嫌悪感がある", mixed: "全体的に複雑な気持ち", none: "まだ分析はありません" },
  es: { joy: "Mayormente positivo, con momentos de calma", surprise: "Curiosidad, con algunos giros inesperados", calmPositive: "Tranquilo, con un tono suavemente positivo", calmHeavy: "Tranquilo, con un tono algo pesado", unclear: "Aún no se percibe un tono claro", sadness: "Un tono más pesado últimamente", anger: "Se nota irritación y resistencia", fear: "Hay preocupación e incertidumbre", disgust: "Aparece rechazo en algunos momentos", mixed: "Sentimientos mezclados en general", none: "Aún no hay análisis" },
  fr: { joy: "Plutôt positif, avec des moments de détente", surprise: "Curieux, avec quelques tournants inattendus", calmPositive: "Calme, avec une note doucement positive", calmHeavy: "Calme, avec une note un peu lourde", unclear: "Pas encore de tonalité claire", sadness: "Une tonalité plus lourde ces derniers temps", anger: "De l'irritation et de la résistance se font sentir", fear: "Inquiétude et incertitude sont présentes", disgust: "Du rejet apparaît par moments", mixed: "Des sentiments mêlés dans l'ensemble", none: "Pas encore d'analyse" },
  pt: { joy: "Na maior parte positivo, com momentos de leveza", surprise: "Curiosidade, com algumas reviravoltas", calmPositive: "Calmo, com um tom levemente positivo", calmHeavy: "Calmo, com um tom um pouco pesado", unclear: "Ainda sem um tom claro", sadness: "Um tom mais pesado ultimamente", anger: "Irritação e resistência aparecem", fear: "Há preocupação e incerteza", disgust: "Aparece aversão em alguns momentos", mixed: "Sentimentos misturados no geral", none: "Ainda sem análise" },
  ru: { joy: "В основном позитивно, с моментами лёгкости", surprise: "Любопытство и несколько неожиданных поворотов", calmPositive: "Спокойно, с мягким позитивным оттенком", calmHeavy: "Спокойно, с немного тяжёлым оттенком", unclear: "Тон пока неясен", sadness: "В последнее время тон тяжелее", anger: "Заметны раздражение и сопротивление", fear: "Есть тревога и неуверенность", disgust: "Местами проявляется неприязнь", mixed: "В целом смешанные чувства", none: "Анализа пока нет" },
  zh: { joy: "大体积极，也有轻松的时刻", surprise: "好奇，也有些意想不到的转折", calmPositive: "平静，带着温和的积极基调", calmHeavy: "平静，但基调略显沉重", unclear: "还看不出明确的基调", sadness: "最近基调有些沉重", anger: "能感到烦躁和抗拒", fear: "有担忧和不确定感", disgust: "有些地方流露出反感", mixed: "整体情绪复杂", none: "还没有分析" },
  id: { joy: "Sebagian besar positif, dengan momen-momen lega", surprise: "Penasaran, dengan beberapa kejutan", calmPositive: "Tenang, dengan nada positif yang lembut", calmHeavy: "Tenang, dengan nada yang agak berat", unclear: "Belum terlihat nada yang jelas", sadness: "Nada yang lebih berat belakangan ini", anger: "Kekesalan dan penolakan terasa", fear: "Ada kekhawatiran dan ketidakpastian", disgust: "Rasa tidak suka muncul di beberapa bagian", mixed: "Perasaan campur aduk secara umum", none: "Belum ada analisis" },
};

/** The mood key for a detected feeling (and, for neutral, the average tone when known). */
export function moodKeyFor(emotion: string | null | undefined, polarity = 0): MoodKey {
  const e = String(emotion ?? "").trim().toLowerCase();
  if (!e) return "none";
  if (e === "joy" || e === "happy" || e === "happiness" || e === "gratitude" || e === "hope" || e === "hopeful") return "joy";
  if (e === "surprise") return "surprise";
  if (e === "sadness" || e === "sad" || e === "lonely" || e === "loneliness" || e === "grief") return "sadness";
  if (e === "anger" || e === "angry" || e === "frustrated") return "anger";
  if (e === "fear" || e === "anxious" || e === "anxiety" || e === "stressed" || e === "stress" || e === "worried") return "fear";
  if (e === "disgust") return "disgust";
  // ⚠️ "neutral" usually means NO feeling was detected, not that the person is calm: measured 29 Nov, 19 of 44
  // clearly sad / lonely / worried test messages came back "neutral" (es/fr/pt/ru/zh/id …). So the pill never says
  // "steady" or "calm" on that alone — only with a clear tone signal; otherwise "No clear tone yet".
  if (e === "neutral" || e === "calm") return polarity > 0.2 ? "calmPositive" : polarity < -0.2 ? "calmHeavy" : "unclear";
  return "mixed";
}

const isMoodKey = (k: string): k is MoodKey => (MOOD_KEYS as readonly string[]).includes(k);

/** The line to show: the key's line in `lang`; an unknown key falls back to the given English headline. */
export function moodHeadlineText(key: string | null | undefined, lang: AnalysisLang, fallback = ""): string {
  if (key && isMoodKey(key)) return MOOD_HEADLINES[lang][key];
  return fallback;
}
