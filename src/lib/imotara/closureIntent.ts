// src/lib/imotara/closureIntent.ts
// #199 (owner, 28 Nov 2026): "is the person saying goodbye?" for /api/chat-reply.
//
// The old inline check matched SUBSTRINGS: "gn" (good night) is inside sign / ignore / design /
// assignment / foreign, "going out" inside "going out of my mind" — those messages got a forced
// 1–2 sentence, question-free send-off. Goodbyes in Indian scripts were not recognised at all.
// And a crisis message containing "bye" was answered with a send-off.
//
// Now: whole words only · native scripts · a long message that merely mentions "bye" is a story,
// not a goodbye · NEVER when the message (or the recent conversation) carries a crisis sign —
// the caller passes that in, and a crisis always wins.

/** Latin-script goodbyes — whole words / phrases (normalised: lowercase, punctuation → space). */
const LATIN = [
  // English
  "bye", "bye bye", "goodbye", "good bye", "good night", "goodnight", "gn", "nite", "talk later", "talk to you later",
  "chat later", "see you", "see ya", "brb", "ttyl", "catch you later", "gotta go", "got to go", "signing off",
  "going for a walk", "will talk later", "going to sleep now", "off to bed",
  // Hindi / Bengali / Tamil — romanized
  "kal milte", "baad mein baat", "shubh ratri", "jaata hoon", "jaati hoon", "alvida", "phir milenge", "chalte hain",
  "pore kotha", "shubho ratri", "kal bolbo", "appuram pesalam", "poga poren", "innaikku poren",
  // Spanish · French · German · Portuguese · Indonesian · Russian (translit)
  "hasta luego", "hasta pronto", "buenas noches", "me voy", "nos vemos", "adios", "adiós",
  "bonne nuit", "a bientot", "à bientôt", "à plus", "je m en vais", "on se parle", "au revoir",
  "gute nacht", "tschüss", "tschuss", "bis bald", "bis morgen",
  "ate logo", "até logo", "ate mais", "até mais", "boa noite", "vou indo", "tchau",
  "sampai jumpa", "selamat malam", "nanti ya", "dah dulu", "pamit dulu",
  "do svidaniya",
];
const LATIN_RE = new RegExp(`(?:^|\\s)(?:${LATIN.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?=\\s|$)`, "u");

/** Native-script goodbyes — phrases that do not occur inside ordinary words. */
const NATIVE = [
  // Hindi / Marathi
  "शुभ रात्रि", "शुभ रात्री", "अलविदा", "फिर मिलेंगे", "बाद में बात करेंगे", "परत भेटू", "नंतर बोलू",
  // Bengali
  "শুভ রাত্রি", "শুভরাত্রি", "শুভ রাত্রী", "পরে কথা হবে", "বিদায়", "আজ আসি", "এখন আসি",
  // Tamil · Telugu · Kannada · Malayalam
  "இனிய இரவு", "போய் வருகிறேன்", "அப்புறம் பேசலாம்", "శుభ రాత్రి", "మళ్ళీ కలుద్దాం", "తర్వాత మాట్లాడదాం",
  "ಶುಭ ರಾತ್ರಿ", "ಮತ್ತೆ ಸಿಗೋಣ", "ಆಮೇಲೆ ಮಾತಾಡೋಣ", "ശുഭ രാത്രി", "വീണ്ടും കാണാം", "പിന്നെ സംസാരിക്കാം",
  // Gujarati · Punjabi · Odia
  "શુભ રાત્રિ", "આવજો", "પછી વાત કરીએ", "ਸ਼ੁਭ ਰਾਤ", "ਅਲਵਿਦਾ", "ਫਿਰ ਮਿਲਾਂਗੇ", "ଶୁଭ ରାତ୍ରି", "ପରେ କଥା ହେବା",
  // Urdu · Arabic · Hebrew
  "خدا حافظ", "خداحافظ", "اللہ حافظ", "شب بخیر", "إلى اللقاء", "وداعاً", "مع السلامة", "تصبح على خير",
  "להתראות", "לילה טוב",
  // Chinese · Japanese · Russian
  "再见", "晚安", "先这样", "待会见", "回头见", "またね", "さようなら", "おやすみ",
  "до свидания", "спокойной ночи", "увидимся",
];

/** Words that are a goodbye only when they are (almost) the whole message: "пока" also means "while". */
const SHORT_ONLY = /^(?:пока|poka|ok bye|okay bye)[\s!.]*$/iu;

export function isClosureMessage(lastUserMsg: string, opts: { crisis: boolean }): boolean {
  if (opts.crisis) return false; // ⛔ a crisis is never answered with a send-off
  const raw = String(lastUserMsg ?? "").trim();
  if (!raw) return false;
  // A long message that mentions "bye" is telling a story, not leaving.
  const words = raw.split(/\s+/).filter(Boolean).length;
  if (words > 20 || raw.length > 160) return false;
  if (SHORT_ONLY.test(raw)) return true;
  if (NATIVE.some((p) => raw.includes(p))) return true;
  const norm = " " + raw.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim() + " ";
  if (/\bgoing out of\b/.test(norm)) return false; // "going out of my mind"
  if (/(?:^|\s)by+e+(?=\s|$)/u.test(norm) || /(?:^|\s)good\s?ni+ght+(?=\s|$)/u.test(norm)) return true; // "byeee", "goodniiight"
  return LATIN_RE.test(norm);
}
