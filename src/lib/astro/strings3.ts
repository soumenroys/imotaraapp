// #334 round 3 (owner 26 Dec 2026, approved mock-up) — page text for: own language for Your stars,
// birthplace map, rough birth time + "Help me narrow the time", "My stars history", the shared free 20.
// en / bn / hi here; the other 19 languages in ./i18n3/<code>.ts. Missing key ⇒ English.
// ⛔ No "AI", no "chatbot", no vendor names (owner rules). Bengali: তুমি. Hindi: तुम/आप as in strings.ts.
import { es } from "@/lib/astro/i18n3/es";
import { fr } from "@/lib/astro/i18n3/fr";
import { pt } from "@/lib/astro/i18n3/pt";
import { de } from "@/lib/astro/i18n3/de";
import { ru } from "@/lib/astro/i18n3/ru";
import { id } from "@/lib/astro/i18n3/id";
import { zh } from "@/lib/astro/i18n3/zh";
import { ja } from "@/lib/astro/i18n3/ja";
import { ar } from "@/lib/astro/i18n3/ar";
import { he } from "@/lib/astro/i18n3/he";
import { mr } from "@/lib/astro/i18n3/mr";
import { ta } from "@/lib/astro/i18n3/ta";
import { te } from "@/lib/astro/i18n3/te";
import { gu } from "@/lib/astro/i18n3/gu";
import { pa } from "@/lib/astro/i18n3/pa";
import { kn } from "@/lib/astro/i18n3/kn";
import { ml } from "@/lib/astro/i18n3/ml";
import { or } from "@/lib/astro/i18n3/or";
import { ur } from "@/lib/astro/i18n3/ur";

export type WindowKey = "latenight" | "early" | "morning" | "afternoon" | "evening" | "night";
export type EventKey = "marriage" | "class10" | "class12" | "graduation" | "firstJob" | "promotion" | "child" | "moved" | "abroad" | "fatherLoss" | "motherLoss" | "illness" | "home" | "other";
export type TopicKey = "work" | "money" | "love" | "family" | "study" | "home" | "travel" | "self" | "other";
export type SignKey = "Aries" | "Taurus" | "Gemini" | "Cancer" | "Leo" | "Virgo" | "Libra" | "Scorpio" | "Sagittarius" | "Capricorn" | "Aquarius" | "Pisces";

export interface Round3Strings {
  // ① own language
  starsLang: string; sameAsImotara: string; starsLangHint: string;
  // ③ map
  pickOnMap: string; mapTitle: string; mapHint: string; usePlace: string; cancel: string; near: string; tapToPin: string;
  zoomIn: string; zoomOut: string; mapLoading: string;
  // ④ time
  timeExact: string; timeRough: string; timeUnknown: string; roughWhen: string;
  windows: Record<WindowKey, string>;
  /** "We'll use 10:00 (the middle) for now. In this window your rising sign could be Aries, Taurus or Gemini — …" */
  roughNote: (time: string, signs: string) => string;
  narrowTime: string; step1: string; step1Skip: string; risingLabel: (sign: string) => string;
  risingDesc: Record<SignKey, string>;
  step2: string; events: Record<EventKey, string>; monthUnknown: string; year: string; otherPlaceholder: string;
  pickTwo: string; findTime: string; finding: string;
  bestFit: (time: string, sign: string, fits: number, total: number) => string;
  nextBest: (time: string, sign: string, fits: number, total: number) => string;
  useEstimated: (time: string) => string; keepTime: (time: string) => string;
  rectifyHow: string; estimateWarn: string; estimatedTag: string; roughTag: string; noFit: string;
  // ② history
  historyBtn: string; historyTitle: string; historyEmpty: string; historyNote: string; closeHistory: string;
  youAsked: (when: string) => string; iSaid: string; stillHolds: string; changed: string;
  topics: Record<TopicKey, string>;
  // ⑤ shared free 20
  usedToday: (used: number, limit: number) => string;
  limitShared: (limit: number) => string; recharge: string; seePlus: string;
}

const en: Round3Strings = {
  starsLang: "Language for Your stars",
  sameAsImotara: "Same as Imotara",
  starsLangHint: "Changing it here changes only Your stars — the reading, the answers and the voice. Imotara's own language stays as it is.",
  pickOnMap: "Pick on map",
  mapTitle: "Pick your birthplace on the map",
  mapHint: "Drag the map, zoom in, and tap the spot where you were born.",
  usePlace: "Use this place", cancel: "Cancel", near: "near",
  tapToPin: "Tap the map to drop the pin.",
  zoomIn: "Zoom in", zoomOut: "Zoom out", mapLoading: "Finding the place…",
  timeExact: "I know the exact time", timeRough: "I know roughly", timeUnknown: "I don't know",
  roughWhen: "Roughly when?",
  windows: { latenight: "Late night", early: "Early morning", morning: "Morning", afternoon: "Afternoon", evening: "Evening", night: "Night" },
  roughNote: (time, signs) => `We'll use ${time} (the middle) for now. In this window your rising sign could be ${signs} — so the house-by-house part is a best guess. Planets in signs, Moon sign and nakshatra stay correct.`,
  narrowTime: "Help me narrow the time",
  step1: "Which feels most like you? (optional)",
  step1Skip: "Not sure — skip",
  risingLabel: (sign) => `${sign} rising`,
  risingDesc: {
    Aries: "quick to start things, direct, restless when waiting",
    Taurus: "steady, slow to change, loves comfort and good food",
    Gemini: "talkative, curious, many interests at once",
    Cancer: "caring, home-loving, feelings run deep",
    Leo: "warm, proud, likes to lead and be seen",
    Virgo: "careful, helpful, notices every detail",
    Libra: "friendly, fair, dislikes quarrels",
    Scorpio: "intense, private, very determined",
    Sagittarius: "open, cheerful, loves freedom and travel",
    Capricorn: "serious, hard-working, plans for the long run",
    Aquarius: "independent, thinks differently, a good friend",
    Pisces: "gentle, dreamy, feels what others feel",
  },
  step2: "Big moments in your life (pick 2–5)",
  events: {
    marriage: "Marriage", class10: "Class 10 exam", class12: "Class 12 exam", graduation: "Graduation",
    firstJob: "First job", promotion: "Promotion / job change", child: "Child born", moved: "Moved home / city",
    abroad: "Went abroad", fatherLoss: "Loss of father", motherLoss: "Loss of mother", illness: "Big illness / operation",
    home: "Bought a home", other: "Something else…",
  },
  monthUnknown: "Month?", year: "Year", otherPlaceholder: "What happened?",
  pickTwo: "Pick at least 2 moments.",
  findTime: "Find my birth time", finding: "Checking…",
  bestFit: (time, sign, fits, total) => `Best fit: ${time} (${sign} rising) — fits ${fits} of ${total} moments.`,
  nextBest: (time, sign, fits, total) => `Next best: ${time} (${sign} rising) — fits ${fits} of ${total}.`,
  useEstimated: (time) => `Use ${time} (estimated)`,
  keepTime: (time) => `Keep ${time}`,
  rectifyHow: "Worked out from your chart: for every few minutes in your window we check each moment against the running period and the slow planets on that date, and pick the time that fits most. No cost.",
  estimateWarn: "This is an estimate, not your real birth time. A time from a birth certificate is always better.",
  estimatedTag: "estimated", roughTag: "approx.",
  noFit: "None of the times fits these moments well. Keep the rough time, or try other moments.",
  historyBtn: "My stars history", historyTitle: "Your earlier questions",
  historyEmpty: "No questions yet.",
  historyNote: "Only you see this. \"Delete my birth details\" also deletes it.",
  closeHistory: "Close",
  youAsked: (when) => `You asked this on ${when}`,
  iSaid: "I said:", stillHolds: "Still holds", changed: "Changed",
  topics: { work: "work", money: "money", love: "love", family: "family", study: "study", home: "home", travel: "travel", self: "you", other: "other" },
  usedToday: (used, limit) => `Today: ${Math.min(used, limit)} of ${limit} free messages (chat and Your stars together)`,
  limitShared: (limit) => `You've used today's ${limit} free messages (chat and Your stars share them). Come back tomorrow, or recharge to keep going now.`,
  recharge: "Recharge", seePlus: "See Plus",
};

const bn: Round3Strings = {
  starsLang: "তোমার তারা-র ভাষা",
  sameAsImotara: "ইমোতারার মতোই",
  starsLangHint: "এখানে বদলালে শুধু তোমার তারা বদলাবে — রিডিং, উত্তর আর কণ্ঠ। ইমোতারার নিজের ভাষা যেমন আছে তেমনই থাকবে।",
  pickOnMap: "ম্যাপে বেছে নাও",
  mapTitle: "ম্যাপে তোমার জন্মস্থান বেছে নাও",
  mapHint: "ম্যাপটা টেনে সরাও, বড় করো, তারপর যেখানে জন্মেছ সেখানে ট্যাপ করো।",
  usePlace: "এই জায়গাটা নাও", cancel: "বাতিল", near: "কাছে",
  tapToPin: "পিন বসাতে ম্যাপে ট্যাপ করো।",
  zoomIn: "বড় করো", zoomOut: "ছোট করো", mapLoading: "জায়গাটা খুঁজছি…",
  timeExact: "সঠিক সময় জানি", timeRough: "মোটামুটি জানি", timeUnknown: "জানি না",
  roughWhen: "মোটামুটি কখন?",
  windows: { latenight: "গভীর রাত", early: "ভোর", morning: "সকাল", afternoon: "দুপুর", evening: "বিকেল-সন্ধে", night: "রাত" },
  roughNote: (time, signs) => `আপাতত ${time} (মাঝের সময়) ধরছি। এই সময়ের মধ্যে তোমার লগ্ন হতে পারে ${signs} — তাই ঘর-ভিত্তিক অংশটা আন্দাজ। রাশিতে গ্রহ, চন্দ্র রাশি আর নক্ষত্র ঠিকই থাকবে।`,
  narrowTime: "সময়টা ঠিক করতে সাহায্য করো",
  step1: "কোনটা তোমার সঙ্গে সবচেয়ে মেলে? (ইচ্ছে হলে)",
  step1Skip: "নিশ্চিত নই — বাদ দাও",
  risingLabel: (sign) => `${sign} লগ্ন`,
  risingDesc: {
    Aries: "চটপট কাজ শুরু করো, সোজাসুজি কথা বলো, অপেক্ষা করতে অস্থির লাগে",
    Taurus: "স্থির, সহজে বদলাও না, আরাম আর ভালো খাবার ভালোবাসো",
    Gemini: "কথা বলতে ভালোবাসো, কৌতূহলী, একসঙ্গে অনেক দিকে আগ্রহ",
    Cancer: "যত্নশীল, ঘর ভালোবাসো, অনুভূতি গভীর",
    Leo: "উষ্ণ, আত্মমর্যাদা আছে, নেতৃত্ব দিতে আর নজরে আসতে ভালো লাগে",
    Virgo: "সাবধানী, সাহায্য করো, প্রতিটা খুঁটিনাটি চোখে পড়ে",
    Libra: "মিশুকে, ন্যায্য, ঝগড়া পছন্দ করো না",
    Scorpio: "তীব্র, নিজের কথা নিজের কাছে রাখো, খুব জেদি",
    Sagittarius: "খোলামেলা, হাসিখুশি, স্বাধীনতা আর ঘোরা ভালোবাসো",
    Capricorn: "গম্ভীর, পরিশ্রমী, অনেক দূর ভেবে পরিকল্পনা করো",
    Aquarius: "স্বাধীনচেতা, অন্যরকম ভাবো, ভালো বন্ধু",
    Pisces: "কোমল, স্বপ্নালু, অন্যের অনুভূতি টের পাও",
  },
  step2: "জীবনের বড় মুহূর্তগুলো (২–৫টা বেছে নাও)",
  events: {
    marriage: "বিয়ে", class10: "মাধ্যমিক / ক্লাস ১০ পরীক্ষা", class12: "উচ্চমাধ্যমিক / ক্লাস ১২ পরীক্ষা", graduation: "গ্র্যাজুয়েশন",
    firstJob: "প্রথম চাকরি", promotion: "প্রোমোশন / চাকরি বদল", child: "সন্তানের জন্ম", moved: "বাড়ি / শহর বদল",
    abroad: "বিদেশে যাওয়া", fatherLoss: "বাবাকে হারানো", motherLoss: "মাকে হারানো", illness: "বড় অসুখ / অপারেশন",
    home: "বাড়ি কেনা", other: "অন্য কিছু…",
  },
  monthUnknown: "মাস?", year: "বছর", otherPlaceholder: "কী হয়েছিল?",
  pickTwo: "অন্তত ২টো মুহূর্ত বেছে নাও।",
  findTime: "আমার জন্মসময় খুঁজে দাও", finding: "দেখছি…",
  bestFit: (time, sign, fits, total) => `সবচেয়ে ভালো মিল: ${time} (${sign} লগ্ন) — ${total}টার মধ্যে ${fits}টা মুহূর্তের সঙ্গে মেলে।`,
  nextBest: (time, sign, fits, total) => `তার পরেরটা: ${time} (${sign} লগ্ন) — ${total}টার মধ্যে ${fits}টা।`,
  useEstimated: (time) => `${time} নাও (আন্দাজ)`,
  keepTime: (time) => `${time}-ই রাখো`,
  rectifyHow: "তোমার চার্ট থেকে হিসেব করা: তোমার সময়ের মধ্যে প্রতি কয়েক মিনিটে আমরা দেখি সেই তারিখে চলা দশা আর ধীর গ্রহগুলো প্রতিটা মুহূর্তের সঙ্গে মেলে কিনা, যে সময়টা সবচেয়ে বেশি মেলে সেটাই বাছি। কোনো খরচ নেই।",
  estimateWarn: "এটা আন্দাজ, তোমার আসল জন্মসময় নয়। জন্মের সার্টিফিকেটের সময় সবসময়ই ভালো।",
  estimatedTag: "আন্দাজ", roughTag: "মোটামুটি",
  noFit: "কোনো সময়ই এই মুহূর্তগুলোর সঙ্গে ভালো মেলেনি। মোটামুটি সময়টাই রাখো, বা অন্য মুহূর্ত দিয়ে দেখো।",
  historyBtn: "আমার তারার ইতিহাস", historyTitle: "তোমার আগের প্রশ্নগুলো",
  historyEmpty: "এখনও কোনো প্রশ্ন নেই।",
  historyNote: "এটা শুধু তুমিই দেখতে পাও। \"আমার জন্মের তথ্য মুছে দাও\" চাপলে এটাও মুছে যাবে।",
  closeHistory: "বন্ধ করো",
  youAsked: (when) => `তুমি এটা জিজ্ঞেস করেছিলে ${when}`,
  iSaid: "আমি বলেছিলাম:", stillHolds: "এখনও খাটে", changed: "বদলেছে",
  topics: { work: "কাজ", money: "টাকা", love: "ভালোবাসা", family: "পরিবার", study: "পড়াশোনা", home: "বাড়ি", travel: "ভ্রমণ", self: "নিজে", other: "অন্য" },
  usedToday: (used, limit) => `আজ: ${limit}টার মধ্যে ${Math.min(used, limit)}টা ফ্রি মেসেজ (চ্যাট আর তোমার তারা মিলিয়ে)`,
  limitShared: (limit) => `আজকের ${limit}টা ফ্রি মেসেজ শেষ (চ্যাট আর তোমার তারা একসঙ্গে ভাগ করে)। কাল আবার এসো, বা এখনই চালিয়ে যেতে রিচার্জ করো।`,
  recharge: "রিচার্জ", seePlus: "Plus দেখো",
};

const hi: Round3Strings = {
  starsLang: "आपके सितारे की भाषा",
  sameAsImotara: "Imotara जैसी ही",
  starsLangHint: "यहाँ बदलने से सिर्फ़ आपके सितारे बदलेंगे — रीडिंग, जवाब और आवाज़। Imotara की अपनी भाषा जैसी है वैसी ही रहेगी।",
  pickOnMap: "मैप पर चुनें",
  mapTitle: "मैप पर अपना जन्मस्थान चुनें",
  mapHint: "मैप को खिसकाएँ, बड़ा करें, और जहाँ आपका जन्म हुआ वहाँ टैप करें।",
  usePlace: "यह जगह लें", cancel: "रद्द करें", near: "के पास",
  tapToPin: "पिन लगाने के लिए मैप पर टैप करें।",
  zoomIn: "बड़ा करें", zoomOut: "छोटा करें", mapLoading: "जगह ढूँढ रही हूँ…",
  timeExact: "सही समय पता है", timeRough: "लगभग पता है", timeUnknown: "पता नहीं",
  roughWhen: "लगभग कब?",
  windows: { latenight: "देर रात", early: "तड़के", morning: "सुबह", afternoon: "दोपहर", evening: "शाम", night: "रात" },
  roughNote: (time, signs) => `अभी के लिए ${time} (बीच का समय) ले रहे हैं। इस समय में आपका लग्न ${signs} हो सकता है — इसलिए भाव-वार हिस्सा अनुमान है। राशियों में ग्रह, चंद्र राशि और नक्षत्र सही रहेंगे।`,
  narrowTime: "समय पक्का करने में मदद करें",
  step1: "इनमें से कौन-सा आप जैसा सबसे ज़्यादा है? (चाहें तो)",
  step1Skip: "पक्का नहीं — छोड़ें",
  risingLabel: (sign) => `${sign} लग्न`,
  risingDesc: {
    Aries: "जल्दी काम शुरू करते हैं, सीधी बात, इंतज़ार में बेचैनी",
    Taurus: "स्थिर, जल्दी नहीं बदलते, आराम और अच्छा खाना पसंद",
    Gemini: "बातूनी, जिज्ञासु, एक साथ कई रुचियाँ",
    Cancer: "ख़याल रखने वाले, घर से प्यार, भावनाएँ गहरी",
    Leo: "गर्मजोशी, स्वाभिमान, आगे रहना और दिखना पसंद",
    Virgo: "सावधान, मददगार, हर बारीकी पर नज़र",
    Libra: "मिलनसार, न्यायप्रिय, झगड़ा पसंद नहीं",
    Scorpio: "गहरे, अपनी बात अपने तक रखते हैं, बहुत दृढ़",
    Sagittarius: "खुले, ख़ुशमिज़ाज, आज़ादी और यात्रा पसंद",
    Capricorn: "गंभीर, मेहनती, लंबी योजना बनाते हैं",
    Aquarius: "स्वतंत्र, अलग सोच, अच्छे दोस्त",
    Pisces: "कोमल, सपनों में खोए, दूसरों की भावना महसूस करते हैं",
  },
  step2: "ज़िंदगी के बड़े पल (2–5 चुनें)",
  events: {
    marriage: "शादी", class10: "10वीं की परीक्षा", class12: "12वीं की परीक्षा", graduation: "ग्रेजुएशन",
    firstJob: "पहली नौकरी", promotion: "प्रमोशन / नौकरी बदली", child: "संतान का जन्म", moved: "घर / शहर बदला",
    abroad: "विदेश गए", fatherLoss: "पिता को खोया", motherLoss: "माँ को खोया", illness: "बड़ी बीमारी / ऑपरेशन",
    home: "घर ख़रीदा", other: "कुछ और…",
  },
  monthUnknown: "महीना?", year: "साल", otherPlaceholder: "क्या हुआ था?",
  pickTwo: "कम से कम 2 पल चुनें।",
  findTime: "मेरा जन्म-समय ढूँढें", finding: "देख रही हूँ…",
  bestFit: (time, sign, fits, total) => `सबसे अच्छा मेल: ${time} (${sign} लग्न) — ${total} में से ${fits} पलों से मेल।`,
  nextBest: (time, sign, fits, total) => `उसके बाद: ${time} (${sign} लग्न) — ${total} में से ${fits}।`,
  useEstimated: (time) => `${time} लें (अनुमान)`,
  keepTime: (time) => `${time} ही रखें`,
  rectifyHow: "आपकी कुंडली से निकाला गया: आपके समय में हर कुछ मिनट पर हम देखते हैं कि उस तारीख़ पर चल रही दशा और धीमे ग्रह हर पल से मेल खाते हैं या नहीं, और जो समय सबसे ज़्यादा मेल खाए वही चुनते हैं। कोई ख़र्च नहीं।",
  estimateWarn: "यह अनुमान है, आपका असली जन्म-समय नहीं। जन्म प्रमाणपत्र का समय हमेशा बेहतर है।",
  estimatedTag: "अनुमान", roughTag: "लगभग",
  noFit: "कोई भी समय इन पलों से अच्छी तरह मेल नहीं खाया। लगभग वाला समय रखें, या दूसरे पल आज़माएँ।",
  historyBtn: "मेरे सितारों का इतिहास", historyTitle: "आपके पिछले सवाल",
  historyEmpty: "अभी कोई सवाल नहीं।",
  historyNote: "इसे सिर्फ़ आप देख सकते हैं। \"मेरी जन्म की जानकारी मिटाएँ\" से यह भी मिट जाएगा।",
  closeHistory: "बंद करें",
  youAsked: (when) => `आपने यह ${when} को पूछा था`,
  iSaid: "मैंने कहा था:", stillHolds: "अब भी सही", changed: "बदल गया",
  topics: { work: "काम", money: "पैसा", love: "प्यार", family: "परिवार", study: "पढ़ाई", home: "घर", travel: "यात्रा", self: "आप", other: "अन्य" },
  usedToday: (used, limit) => `आज: ${limit} में से ${Math.min(used, limit)} मुफ़्त मैसेज (चैट और आपके सितारे मिलाकर)`,
  limitShared: (limit) => `आज के ${limit} मुफ़्त मैसेज ख़त्म (चैट और आपके सितारे इन्हें साझा करते हैं)। कल फिर आइए, या अभी जारी रखने के लिए रिचार्ज करें।`,
  recharge: "रिचार्ज", seePlus: "Plus देखें",
};

const ALL: Record<string, Round3Strings> = { en, bn, hi, es, fr, pt, de, ru, id, zh, ja, ar, he, mr, ta, te, gu, pa, kn, ml, or, ur };

export function round3Strings(lang: string): Round3Strings {
  return ALL[lang] ?? en;
}
export const ROUND3_LANGS = Object.keys(ALL);
