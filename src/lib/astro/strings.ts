// #334 "Your stars" — words on the page. en / bn / hi now; the other 19 languages are added
// BEFORE the switch is turned on for users (owner rule: every screen in 22 languages).
// ⛔ No "AI", no "chatbot", no vendor names (owner rules).

export interface StarsStrings {
  title: string; subtitle: string; disclaimer: string;
  dob: string; tob: string; noTime: string; noTimeHint: string; place: string; placeHint: string;
  make: string; noNameLine: string; keptLine: string; privateFoot: string; deleteDetails: string; deleteConfirm: string;
  editDetails: string; placeCredit: string; western: string; vedic: string;
  sun: string; moon: string; rising: string; lagna: string; rashi: string; nakshatra: string; pada: string; dashaNow: string; until: string;
  moonChart: string; unknownTime: string;
  today: string; week: string; month: string; loading: string; readingFailed: string; retry: string;
  listen: string; stop: string; talk: string; fromYourChart: string;
  askTitle: string; askPlaceholder: string; askHint: string; listening: string; send: string;
  alsoAsk: string; yesLook: string; notAnswered: string; notHere: string; care: string; limit: string; askFailed: string;
  voiceFailed: string; micDenied: string; chatDraft: (label: string, text: string) => string;
}

const en: StarsStrings = {
  title: "Your stars",
  subtitle: "Western + Vedic, from your birth details",
  disclaimer: "Astrology is not scientifically proven. Readings are for reflection — they don't predict or guarantee anything. Please don't use them for health, money or legal decisions.",
  dob: "Date of birth", tob: "Time of birth", noTime: "I don't know my birth time",
  noTimeHint: "Without a time we still show your sun and moon signs and nakshatra, but not your rising sign or houses.",
  place: "Place of birth", placeHint: "Start typing a city…",
  make: "Make my chart",
  noNameLine: "We don't ask your name or gender. Your chart needs only your birth date, time and place, and we keep as little about you as we can.",
  keptLine: "Kept only in your account, never shown to anyone else (not even an organisation you belong to). Delete any time.",
  privateFoot: "Your birth details are private to you", deleteDetails: "Delete my birth details",
  deleteConfirm: "Delete your birth details and readings? This can't be undone.",
  editDetails: "Change details", placeCredit: "Place data: GeoNames",
  western: "Western", vedic: "Vedic",
  sun: "Sun", moon: "Moon", rising: "Rising", lagna: "Lagna", rashi: "Rashi (Moon)", nakshatra: "Nakshatra", pada: "pada", dashaNow: "Dasha now", until: "till",
  moonChart: "Moon chart (birth time unknown)", unknownTime: "time unknown",
  today: "Today", week: "This week", month: "This month",
  loading: "Writing your reading…", readingFailed: "Couldn't write a reading right now.", retry: "Try again",
  listen: "Listen", stop: "Stop", talk: "Talk about this with Imotara", fromYourChart: "from your chart",
  askTitle: "Ask about your chart", askPlaceholder: "Type or speak your question…",
  askHint: "Tap the mic and ask out loud — the answer is read to you, then the mic opens again so you can just say \"yes\".",
  listening: "Listening… tap the mic again when you're done", send: "Ask",
  alsoAsk: "You might also ask", yesLook: "Yes, look at that",
  notAnswered: "Not answered here: health, death, accidents, or legal matters. For those, please talk to a professional — or tap Talk with Imotara.",
  notHere: "That's not something the stars page answers — health, accidents and legal matters need a real professional. If it's on your mind, Imotara is here to talk it through with you.",
  care: "It sounds like a lot is weighing on you. Your stars can wait — please talk to someone now.",
  limit: "That's all the questions for today — more tomorrow.",
  askFailed: "Couldn't answer right now — please try again later.",
  voiceFailed: "Couldn't play the voice right now.", micDenied: "The microphone isn't available — you can type instead.",
  chatDraft: (label, text) => `My stars (${label}) said: "${text}" — `,
};

const bn: StarsStrings = {
  title: "তোমার তারা",
  subtitle: "পাশ্চাত্য + বৈদিক, তোমার জন্মের তথ্য থেকে",
  disclaimer: "জ্যোতিষ বিজ্ঞানসম্মতভাবে প্রমাণিত নয়। এই লেখাগুলো ভাবার জন্য — এরা কিছু ভবিষ্যদ্বাণী বা নিশ্চয়তা দেয় না। স্বাস্থ্য, টাকা বা আইনি সিদ্ধান্তে এগুলো ব্যবহার কোরো না।",
  dob: "জন্মের তারিখ", tob: "জন্মের সময়", noTime: "আমি জন্মের সময় জানি না",
  noTimeHint: "সময় না থাকলেও তোমার সূর্য ও চন্দ্র রাশি আর নক্ষত্র দেখাব, কিন্তু লগ্ন বা ভাব নয়।",
  place: "জন্মস্থান", placeHint: "শহরের নাম লিখতে শুরু করো…",
  make: "আমার চার্ট বানাও",
  noNameLine: "আমরা তোমার নাম বা লিঙ্গ জিজ্ঞেস করি না। চার্টের জন্য শুধু জন্মের তারিখ, সময় আর জায়গা লাগে, আর তোমার সম্পর্কে যত কম সম্ভব রাখি।",
  keptLine: "শুধু তোমার অ্যাকাউন্টে থাকে, আর কাউকে দেখানো হয় না (তোমার কোনো প্রতিষ্ঠানকেও নয়)। যখন খুশি মুছে দিতে পারো।",
  privateFoot: "তোমার জন্মের তথ্য শুধু তোমার", deleteDetails: "আমার জন্মের তথ্য মুছে দাও",
  deleteConfirm: "জন্মের তথ্য আর লেখাগুলো মুছে দেবে? এটা আর ফেরানো যাবে না।",
  editDetails: "তথ্য বদলাও", placeCredit: "জায়গার তথ্য: GeoNames",
  western: "পাশ্চাত্য", vedic: "বৈদিক",
  sun: "সূর্য", moon: "চন্দ্র", rising: "লগ্ন (উদয়)", lagna: "লগ্ন", rashi: "রাশি (চন্দ্র)", nakshatra: "নক্ষত্র", pada: "পাদ", dashaNow: "এখনকার দশা", until: "পর্যন্ত",
  moonChart: "চন্দ্র চার্ট (জন্মের সময় অজানা)", unknownTime: "সময় অজানা",
  today: "আজ", week: "এই সপ্তাহ", month: "এই মাস",
  loading: "তোমার লেখা তৈরি হচ্ছে…", readingFailed: "এখন লেখাটা তৈরি করা গেল না।", retry: "আবার চেষ্টা করো",
  listen: "শোনো", stop: "থামাও", talk: "এ নিয়ে ইমোতারার সঙ্গে কথা বলো", fromYourChart: "তোমার চার্ট থেকে",
  askTitle: "তোমার চার্ট নিয়ে জিজ্ঞেস করো", askPlaceholder: "প্রশ্ন লেখো বা বলো…",
  askHint: "মাইকে ছুঁয়ে জোরে জিজ্ঞেস করো — উত্তর পড়ে শোনানো হবে, তারপর মাইক আবার খুলবে, শুধু \"হ্যাঁ\" বললেই হবে।",
  listening: "শুনছি… বলা হয়ে গেলে আবার মাইকে ছোঁও", send: "জিজ্ঞেস করো",
  alsoAsk: "এগুলোও জিজ্ঞেস করতে পারো", yesLook: "হ্যাঁ, সেটা দেখো",
  notAnswered: "এখানে উত্তর দেওয়া হয় না: স্বাস্থ্য, মৃত্যু, দুর্ঘটনা বা আইনি বিষয়। সেগুলোর জন্য একজন পেশাদারের সঙ্গে কথা বলো — বা ইমোতারার সঙ্গে কথা বলো।",
  notHere: "এটা তারার পাতার উত্তর দেওয়ার বিষয় নয় — স্বাস্থ্য, দুর্ঘটনা আর আইনি বিষয়ে একজন সত্যিকারের পেশাদার দরকার। মনে ভার থাকলে ইমোতারা তোমার সঙ্গে কথা বলার জন্য আছে।",
  care: "মনে হচ্ছে তোমার মনে অনেক ভার। তারা অপেক্ষা করতে পারে — এখনই কারও সঙ্গে কথা বলো।",
  limit: "আজকের প্রশ্ন শেষ — কাল আবার।",
  askFailed: "এখন উত্তর দেওয়া গেল না — পরে আবার চেষ্টা করো।",
  voiceFailed: "এখন আওয়াজটা চালানো গেল না।", micDenied: "মাইক পাওয়া যাচ্ছে না — লিখে জিজ্ঞেস করতে পারো।",
  chatDraft: (label, text) => `আমার তারা (${label}) বলছে: "${text}" — `,
};

const hi: StarsStrings = {
  title: "आपके सितारे",
  subtitle: "पश्चिमी + वैदिक, आपके जन्म की जानकारी से",
  disclaimer: "ज्योतिष वैज्ञानिक रूप से सिद्ध नहीं है। ये बातें सोचने के लिए हैं — ये कुछ भविष्यवाणी या गारंटी नहीं करतीं। कृपया इन्हें सेहत, पैसे या कानूनी फ़ैसलों के लिए इस्तेमाल न करें।",
  dob: "जन्म की तारीख़", tob: "जन्म का समय", noTime: "मुझे जन्म का समय नहीं पता",
  noTimeHint: "समय के बिना भी हम आपकी सूर्य और चंद्र राशि और नक्षत्र दिखाएँगे, पर लग्न या भाव नहीं।",
  place: "जन्म स्थान", placeHint: "शहर का नाम लिखना शुरू करें…",
  make: "मेरी कुंडली बनाएँ",
  noNameLine: "हम आपका नाम या लिंग नहीं पूछते। कुंडली के लिए सिर्फ़ जन्म की तारीख़, समय और जगह चाहिए, और हम आपके बारे में जितना कम हो सके उतना ही रखते हैं।",
  keptLine: "सिर्फ़ आपके खाते में रहती है, किसी और को नहीं दिखती (आपकी किसी संस्था को भी नहीं)। कभी भी मिटा सकते हैं।",
  privateFoot: "आपकी जन्म की जानकारी सिर्फ़ आपकी है", deleteDetails: "मेरी जन्म की जानकारी मिटाएँ",
  deleteConfirm: "जन्म की जानकारी और सारी बातें मिटा दें? यह वापस नहीं होगा।",
  editDetails: "जानकारी बदलें", placeCredit: "जगह की जानकारी: GeoNames",
  western: "पश्चिमी", vedic: "वैदिक",
  sun: "सूर्य", moon: "चंद्र", rising: "लग्न (उदय)", lagna: "लग्न", rashi: "राशि (चंद्र)", nakshatra: "नक्षत्र", pada: "पद", dashaNow: "अभी की दशा", until: "तक",
  moonChart: "चंद्र कुंडली (जन्म का समय अज्ञात)", unknownTime: "समय अज्ञात",
  today: "आज", week: "इस हफ़्ते", month: "इस महीने",
  loading: "आपकी बात लिखी जा रही है…", readingFailed: "अभी लिखा नहीं जा सका।", retry: "फिर कोशिश करें",
  listen: "सुनें", stop: "रोकें", talk: "इस पर इमोतारा से बात करें", fromYourChart: "आपकी कुंडली से",
  askTitle: "अपनी कुंडली के बारे में पूछें", askPlaceholder: "सवाल लिखें या बोलें…",
  askHint: "माइक दबाकर बोलकर पूछें — जवाब पढ़कर सुनाया जाएगा, फिर माइक अपने-आप खुलेगा, बस \"हाँ\" कहें।",
  listening: "सुन रहे हैं… बोल चुकें तो माइक फिर दबाएँ", send: "पूछें",
  alsoAsk: "आप यह भी पूछ सकते हैं", yesLook: "हाँ, वो देखिए",
  notAnswered: "यहाँ जवाब नहीं दिया जाता: सेहत, मृत्यु, दुर्घटना या कानूनी बातें। उनके लिए किसी पेशेवर से बात करें — या इमोतारा से बात करें।",
  notHere: "यह सितारों वाले पेज का विषय नहीं है — सेहत, दुर्घटना और कानूनी बातों के लिए असली पेशेवर चाहिए। मन पर बोझ हो तो इमोतारा आपसे बात करने के लिए है।",
  care: "लगता है आपके मन पर बहुत बोझ है। सितारे इंतज़ार कर सकते हैं — कृपया अभी किसी से बात करें।",
  limit: "आज के सवाल पूरे हो गए — कल फिर।",
  askFailed: "अभी जवाब नहीं दिया जा सका — बाद में फिर कोशिश करें।",
  voiceFailed: "अभी आवाज़ नहीं चल सकी।", micDenied: "माइक नहीं मिल रहा — आप लिखकर पूछ सकते हैं।",
  chatDraft: (label, text) => `मेरे सितारों (${label}) ने कहा: "${text}" — `,
};

const ALL: Record<string, StarsStrings> = { en, bn, hi };

export function starsStrings(lang: string | null | undefined): StarsStrings {
  return ALL[String(lang ?? "en").toLowerCase()] ?? en;
}

export const STARS_LANGS_DONE = Object.keys(ALL);
