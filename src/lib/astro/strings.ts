// #334 "Your stars" — words on the page in all 22 languages (owner rule: every screen in 22 languages).
// en / bn / hi here; the other 19 in ./i18n/<code>.ts (translated 26 Dec 2026, not yet read by native speakers).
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
  // big Talk button + voice mode (owner-approved mock-up 26 Dec)
  talkStars: string; talkStarsHint: string; listeningBig: string; speakingBig: string; thinkingBig: string;
  quietHint: string; stopVoice: string; typeInstead: string;
  // "Show the full calculation"
  showCalc: string; hideCalc: string; calcBasics: string; calcHouses: string; calcPlanets: string; calcAspects: string; calcNow: string;
  colHouse: string; colSign: string; colRuledBy: string; colPlanetsIn: string; colArea: string;
  colPlanet: string; colBirthSign: string; colInHouse: string; colRules: string; colNow: string;
  houseAreas: string[]; housesFromLagna: string; housesFromMoon: string; housesFromRising: string; noHouses: string;
  retro: string; moonNakNow: string; runningPeriod: string; skyAsOf: string; calcNote: string;
  basicLabels: Record<string, string>; aspectWords: Record<string, string>;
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
  talkStars: "Talk about your stars", talkStarsHint: "Tap and just speak — Imotara answers aloud, then listens again. Say \"yes\" to go deeper.",
  listeningBig: "Listening… say \"yes\" or ask anything", speakingBig: "Speaking…", thinkingBig: "Looking at your chart…",
  quietHint: "Closes by itself after 20 seconds of quiet", stopVoice: "Stop", typeInstead: "Type instead",
  showCalc: "Show the full calculation", hideCalc: "Hide the calculation",
  calcBasics: "Step 1 · Your chart basics", calcHouses: "Step 2 · House by house", calcPlanets: "Step 3 · Planet by planet",
  calcAspects: "Closest aspects at birth", calcNow: "Step 4 · What this reading looks at",
  colHouse: "House", colSign: "Sign", colRuledBy: "Ruled by", colPlanetsIn: "Planets in it", colArea: "Area of life",
  colPlanet: "Planet", colBirthSign: "Birth sign", colInHouse: "In house", colRules: "Rules houses", colNow: "Moving through now",
  houseAreas: ["you, body, how you come across", "money you earn, family, speech", "courage, effort, siblings, short trips", "home, mother, inner peace", "children, creativity, learning", "daily work, routines, service", "partner, marriage, business partners", "big changes, shared money", "luck, teachers, faith, long journeys", "career, reputation", "gains, friends, wishes", "rest, spending, letting go, abroad"],
  housesFromLagna: "Houses counted from your lagna (whole signs).", housesFromMoon: "Birth time unknown — houses counted from your Moon sign.",
  housesFromRising: "Placidus houses from your rising sign.", noHouses: "Birth time unknown — houses can't be worked out, so only signs are shown.",
  retro: "retrograde", moonNakNow: "Moon's nakshatra now", runningPeriod: "Running period", skyAsOf: "The sky as of",
  calcNote: "All numbers come straight from the calculation. The area-of-life lines are fixed short labels, not predictions.",
  basicLabels: { lagna: "Lagna", rashi: "Rashi (Moon)", nakshatra: "Nakshatra · pada", ayanamsa: "Ayanamsa", sun: "Sun", moon: "Moon", rising: "Rising", houseSystem: "Houses" },
  aspectWords: { conjunction: "conjunct", sextile: "sextile", square: "square", trine: "trine", opposition: "opposite" },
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
  talkStars: "তোমার তারা নিয়ে কথা বলো", talkStarsHint: "ট্যাপ করে শুধু বলো — ইমোতারা জোরে উত্তর দেবে, তারপর আবার শুনবে। আরও জানতে বলো \"হ্যাঁ\"।",
  listeningBig: "শুনছি… \"হ্যাঁ\" বলো বা যা খুশি জিজ্ঞেস করো", speakingBig: "বলছি…", thinkingBig: "তোমার চার্ট দেখছি…",
  quietHint: "২০ সেকেন্ড চুপ থাকলে নিজেই বন্ধ হয়ে যাবে", stopVoice: "থামাও", typeInstead: "লিখে জিজ্ঞেস করো",
  showCalc: "পুরো হিসাবটা দেখাও", hideCalc: "হিসাবটা লুকাও",
  calcBasics: "ধাপ ১ · তোমার চার্টের মূল কথা", calcHouses: "ধাপ ২ · ঘর ধরে ধরে", calcPlanets: "ধাপ ৩ · গ্রহ ধরে ধরে",
  calcAspects: "জন্মের সময়ের সবচেয়ে কাছের দৃষ্টি", calcNow: "ধাপ ৪ · এই রিডিং কী কী দেখছে",
  colHouse: "ঘর", colSign: "রাশি", colRuledBy: "অধিপতি", colPlanetsIn: "যে গ্রহ আছে", colArea: "জীবনের দিক",
  colPlanet: "গ্রহ", colBirthSign: "জন্মের রাশি", colInHouse: "কোন ঘরে", colRules: "যে ঘরের অধিপতি", colNow: "এখন যেখান দিয়ে যাচ্ছে",
  houseAreas: ["তুমি নিজে, শরীর, তোমাকে কেমন দেখায়", "রোজগার, পরিবার, কথা", "সাহস, চেষ্টা, ভাইবোন, ছোট যাত্রা", "বাড়ি, মা, মনের শান্তি", "সন্তান, সৃষ্টিশীলতা, পড়াশোনা", "রোজকার কাজ, অভ্যাস, সেবা", "সঙ্গী, বিয়ে, ব্যবসার অংশীদার", "বড় পরিবর্তন, যৌথ টাকা", "ভাগ্য, গুরু, বিশ্বাস, দূরের যাত্রা", "কেরিয়ার, সুনাম", "লাভ, বন্ধু, ইচ্ছে", "বিশ্রাম, খরচ, ছেড়ে দেওয়া, বিদেশ"],
  housesFromLagna: "ঘরগুলো তোমার লগ্ন থেকে গোনা (পুরো রাশি ধরে)।", housesFromMoon: "জন্মের সময় জানা নেই — ঘরগুলো তোমার চন্দ্র রাশি থেকে গোনা।",
  housesFromRising: "তোমার লগ্ন থেকে প্লাসিডাস ঘর।", noHouses: "জন্মের সময় জানা নেই — ঘর বের করা যায় না, তাই শুধু রাশি দেখানো হলো।",
  retro: "বক্রী", moonNakNow: "এখন চাঁদের নক্ষত্র", runningPeriod: "চলতি দশা", skyAsOf: "আকাশের অবস্থা",
  calcNote: "সব সংখ্যা সরাসরি হিসাব থেকে। 'জীবনের দিক' লাইনগুলো ছোট নির্দিষ্ট লেবেল, ভবিষ্যদ্বাণী নয়।",
  basicLabels: { lagna: "লগ্ন", rashi: "রাশি (চন্দ্র)", nakshatra: "নক্ষত্র · পদ", ayanamsa: "অয়নাংশ", sun: "সূর্য", moon: "চন্দ্র", rising: "লগ্ন", houseSystem: "ঘর" },
  aspectWords: { conjunction: "যুতি", sextile: "ষষ্ঠ দৃষ্টি", square: "কেন্দ্র দৃষ্টি", trine: "ত্রিকোণ দৃষ্টি", opposition: "সম্মুখ দৃষ্টি" },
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
  talkStars: "अपने सितारों के बारे में बात कीजिए", talkStarsHint: "टैप करके बस बोलिए — इमोतारा जवाब बोलकर देगी, फिर दोबारा सुनेगी। आगे जानने के लिए \"हाँ\" कहिए।",
  listeningBig: "सुन रही हूँ… \"हाँ\" कहिए या कुछ भी पूछिए", speakingBig: "बोल रही हूँ…", thinkingBig: "आपका चार्ट देख रही हूँ…",
  quietHint: "20 सेकंड चुप रहने पर अपने आप बंद हो जाएगा", stopVoice: "रोकें", typeInstead: "लिखकर पूछें",
  showCalc: "पूरी गणना दिखाएँ", hideCalc: "गणना छिपाएँ",
  calcBasics: "चरण 1 · आपके चार्ट की मूल बातें", calcHouses: "चरण 2 · भाव दर भाव", calcPlanets: "चरण 3 · ग्रह दर ग्रह",
  calcAspects: "जन्म के समय सबसे नज़दीकी दृष्टियाँ", calcNow: "चरण 4 · यह रीडिंग क्या-क्या देखती है",
  colHouse: "भाव", colSign: "राशि", colRuledBy: "स्वामी", colPlanetsIn: "इसमें ग्रह", colArea: "जीवन का क्षेत्र",
  colPlanet: "ग्रह", colBirthSign: "जन्म राशि", colInHouse: "किस भाव में", colRules: "किन भावों का स्वामी", colNow: "अभी कहाँ से गुज़र रहा है",
  houseAreas: ["आप, शरीर, आप कैसे दिखते हैं", "कमाई, परिवार, वाणी", "साहस, मेहनत, भाई-बहन, छोटी यात्राएँ", "घर, माँ, मन की शांति", "संतान, रचनात्मकता, पढ़ाई", "रोज़ का काम, दिनचर्या, सेवा", "साथी, विवाह, व्यापार साझेदार", "बड़े बदलाव, साझा धन", "भाग्य, गुरु, आस्था, लंबी यात्राएँ", "करियर, प्रतिष्ठा", "लाभ, दोस्त, इच्छाएँ", "आराम, ख़र्च, छोड़ना, विदेश"],
  housesFromLagna: "भाव आपके लग्न से गिने गए हैं (पूरी राशि)।", housesFromMoon: "जन्म समय नहीं पता — भाव आपकी चंद्र राशि से गिने गए हैं।",
  housesFromRising: "आपके लग्न से प्लासिडस भाव।", noHouses: "जन्म समय नहीं पता — भाव नहीं निकाले जा सकते, इसलिए सिर्फ़ राशियाँ दिखाई गई हैं।",
  retro: "वक्री", moonNakNow: "अभी चंद्रमा का नक्षत्र", runningPeriod: "चल रही दशा", skyAsOf: "आकाश की स्थिति",
  calcNote: "सभी अंक सीधे गणना से हैं। 'जीवन का क्षेत्र' वाली पंक्तियाँ छोटे तय लेबल हैं, भविष्यवाणी नहीं।",
  basicLabels: { lagna: "लग्न", rashi: "राशि (चंद्र)", nakshatra: "नक्षत्र · पद", ayanamsa: "अयनांश", sun: "सूर्य", moon: "चंद्र", rising: "लग्न", houseSystem: "भाव" },
  aspectWords: { conjunction: "युति", sextile: "षष्ठ दृष्टि", square: "केंद्र दृष्टि", trine: "त्रिकोण दृष्टि", opposition: "सम्मुख दृष्टि" },
  chatDraft: (label, text) => `मेरे सितारों (${label}) ने कहा: "${text}" — `,
};

import { es } from "@/lib/astro/i18n/es";
import { fr } from "@/lib/astro/i18n/fr";
import { pt } from "@/lib/astro/i18n/pt";
import { de } from "@/lib/astro/i18n/de";
import { ru } from "@/lib/astro/i18n/ru";
import { id } from "@/lib/astro/i18n/id";
import { zh } from "@/lib/astro/i18n/zh";
import { ja } from "@/lib/astro/i18n/ja";
import { ar } from "@/lib/astro/i18n/ar";
import { he } from "@/lib/astro/i18n/he";
import { mr } from "@/lib/astro/i18n/mr";
import { ta } from "@/lib/astro/i18n/ta";
import { te } from "@/lib/astro/i18n/te";
import { gu } from "@/lib/astro/i18n/gu";
import { pa } from "@/lib/astro/i18n/pa";
import { kn } from "@/lib/astro/i18n/kn";
import { ml } from "@/lib/astro/i18n/ml";
import { or } from "@/lib/astro/i18n/or";
import { ur } from "@/lib/astro/i18n/ur";

const ALL: Record<string, StarsStrings> = { en, bn, hi, es, fr, pt, de, ru, id, zh, ja, ar, he, mr, ta, te, gu, pa, kn, ml, or, ur };

export function starsStrings(lang: string | null | undefined): StarsStrings {
  return ALL[String(lang ?? "en").toLowerCase()] ?? en;
}

export const STARS_LANGS_DONE = Object.keys(ALL);
