// #334 round 4 (owner 26 Dec 2026, approved mock-up) — page text for: Life trends (line / bar / donut,
// reasons per month, turning points, "Talk about <month>"), KP as a third system, and the menu item.
// en / bn / hi here; the other 19 languages in ./i18n4/<code>.ts. Missing key ⇒ English.
// ⛔ No "AI", no "chatbot", no vendor names (owner rules). Bengali: তুমি. Hindi: आप.
import { es } from "@/lib/astro/i18n4/es";
import { fr } from "@/lib/astro/i18n4/fr";
import { pt } from "@/lib/astro/i18n4/pt";
import { de } from "@/lib/astro/i18n4/de";
import { ru } from "@/lib/astro/i18n4/ru";
import { id } from "@/lib/astro/i18n4/id";
import { zh } from "@/lib/astro/i18n4/zh";
import { ja } from "@/lib/astro/i18n4/ja";
import { ar } from "@/lib/astro/i18n4/ar";
import { he } from "@/lib/astro/i18n4/he";
import { mr } from "@/lib/astro/i18n4/mr";
import { ta } from "@/lib/astro/i18n4/ta";
import { te } from "@/lib/astro/i18n4/te";
import { gu } from "@/lib/astro/i18n4/gu";
import { pa } from "@/lib/astro/i18n4/pa";
import { kn } from "@/lib/astro/i18n4/kn";
import { ml } from "@/lib/astro/i18n4/ml";
import { or } from "@/lib/astro/i18n4/or";
import { ur } from "@/lib/astro/i18n4/ur";

export type AreaKey = "career" | "money" | "relationships" | "education" | "home";
export type BasisKey =
  | "D1" | "dasha3" | "transitLagnaMoon" | "transitMoon" | "ashtakavarga" | "D2" | "D4" | "D9" | "D10" | "D24" | "lahiri"
  | "kpCusps" | "kpSignificators" | "kpSubLord" | "kpAyanamsa"
  | "placidus" | "solarHouses" | "transitHouses" | "transitAspects" | "progressions" | "tropical";

export interface Round4Strings {
  kp: string;
  kpNeedsTime: string;
  trendsTitle: string;
  areas: Record<AreaKey, string>;
  tapHint: string;
  pastLabel: string;
  aheadLabel: string;
  today: string;
  thisMonth: (month: string) => string;
  shareTitle: string;
  strongest: string;
  reasonsFor: (month: string) => string;
  close: string;
  talkAbout: (month: string) => string;
  /** The question the "Talk about" button asks, in the person's words */
  talkQuestion: (month: string, area: string) => string;
  builtFrom: string;
  basis: Record<BasisKey, string>;
  trendsNote: string;
  roughTimeNote: string;
  noReasons: string;
  lifts: string;
  weighs: string;
  levels: { maha: string; antar: string; prat: string };
  from: { lagna: string; moon: string; asc: string; sun: string };
  /** reason lines — {…} pieces are already in the person's language */
  rDasha: (level: string, lord: string, houses: string) => string;
  rVarga: (lord: string, house: string, varga: string) => string;
  rHora: (lord: string, hora: string) => string;
  rTransit: (planet: string, house: string, from: string) => string;
  rPoints: (n: string) => string;
  rAspect: (planet: string, kind: string, natal: string, house: string) => string;
  rProg: (planet: string, house: string) => string;
  rKpDasha: (level: string, lord: string, houses: string) => string;
  rKpPromise: (cusp: string, sub: string, houses: string) => string;
  /** turning points under the line chart */
  tAntar: (maha: string, antar: string) => string;
  tSign: (planet: string, sign: string, house: string) => string;
  tHouse: (planet: string, house: string) => string;
  houseN: (n: string) => string;
  aspectKinds: { conjunction: string; sextile: string; square: string; trine: string; opposition: string };
  kpCusps: string;
  kpPlanets: string;
  colCusp: string;
  colStar: string;
  colSub: string;
  kpSignificators: string;
  rulingTitle: string;
  ruling: { day: string; moonSign: string; moonStar: string; moonSub: string; ascSign: string; ascStar: string; ascSub: string };
  kpAyanamsaLabel: string;
  kpHousesNote: string;
  /** owner 26 Dec: under every prediction; {email} becomes the social@ link */
  proContact: string;
  loadingTrends: string;
}

const en: Round4Strings = {
  kp: "KP",
  kpNeedsTime: "KP works from the exact birth time. Add your birth time — or use “Help me narrow the time” — to see KP.",
  trendsTitle: "How your life areas move — 12 months back, 12 ahead",
  areas: { career: "Career", money: "Money", relationships: "Relationships", education: "Education", home: "Home & family" },
  tapHint: "Tap a name to show or hide its line · tap a month for its reasons",
  pastLabel: "Past 12 months — did it match your life?",
  aheadLabel: "Next 12 months",
  today: "today",
  thisMonth: (m) => `This month (${m})`,
  shareTitle: "Next 12 months — where the support leans",
  strongest: "Strongest months ahead",
  reasonsFor: (m) => `Why ${m} looks like this`,
  close: "Close",
  talkAbout: (m) => `Talk about ${m}`,
  talkQuestion: (m, a) => `What does ${m} look like for my ${a.toLowerCase()}?`,
  builtFrom: "Built from — all calculated from your chart",
  basis: {
    D1: "Birth chart (D1) — houses, lords, planets",
    dasha3: "Vimshottari dasha — main → sub → sub-sub period",
    transitLagnaMoon: "Transits counted from your lagna and from your Moon",
    transitMoon: "Transits counted from your Moon (birth time not known)",
    ashtakavarga: "Ashtakavarga points — how strong each transit is for you",
    D2: "D2 hora chart — money",
    D4: "D4 chart — home and property",
    D9: "D9 navamsa — relationships",
    D10: "D10 dashamsa — career",
    D24: "D24 chart — education",
    lahiri: "Lahiri ayanamsa",
    kpCusps: "KP cusps (Placidus) with star and sub lords",
    kpSignificators: "KP significators of every house (four levels)",
    kpSubLord: "What each area's cusp sub lord promises",
    kpAyanamsa: "KP (Krishnamurti) ayanamsa",
    placidus: "Placidus houses from your rising sign",
    solarHouses: "Houses from your Sun sign (birth time not known)",
    transitHouses: "Transits through your houses",
    transitAspects: "Transit aspects to the rulers of each area",
    progressions: "Secondary progressions (Sun, Moon, Venus)",
    tropical: "Tropical zodiac",
  },
  trendsNote: "These are indicators calculated from your chart and compared with your own range — tendencies to reflect on, not predictions or guarantees. No health, death or legal areas. Please don’t use them for health, money or legal decisions.",
  roughTimeNote: "Your birth time is approximate, so the house-based parts are a best guess.",
  noReasons: "Nothing strong either way this month.",
  lifts: "lifts", weighs: "weighs",
  levels: { maha: "Main period", antar: "Sub-period", prat: "Sub-sub-period" },
  from: { lagna: "from your lagna", moon: "from your Moon", asc: "", sun: "from your Sun sign" },
  rDasha: (l, lord, h) => `${l} of ${lord} — linked to ${h}`,
  rVarga: (lord, h, v) => `${lord} in ${h} of your ${v}`,
  rHora: (lord, hora) => `${lord} in the ${hora} hora (D2)`,
  rTransit: (p, h, f) => `${p} passing ${h}${f ? ` ${f}` : ""}`,
  rPoints: (n) => `${n} of 8 points`,
  rAspect: (p, k, n, h) => `${p} ${k} your ${n} (ruler of ${h})`,
  rProg: (p, h) => `Progressed ${p} in ${h}`,
  rKpDasha: (l, lord, h) => `${l} lord ${lord} signifies ${h}`,
  rKpPromise: (c, s, h) => `Cusp ${c} sub lord ${s} signifies ${h}`,
  tAntar: (m, a) => `${m}–${a} sub-period begins`,
  tSign: (p, s, h) => `${p} enters ${s} (${h})`,
  tHouse: (p, h) => `${p} enters ${h}`,
  houseN: (n) => `house ${n}`,
  aspectKinds: { conjunction: "joins", sextile: "supports", square: "presses on", trine: "flows with", opposition: "faces" },
  kpCusps: "Cusps (Placidus, KP ayanamsa)",
  kpPlanets: "Planets",
  colCusp: "Cusp", colStar: "Star lord", colSub: "Sub lord",
  kpSignificators: "Significators of each house (strongest first)",
  rulingTitle: "Ruling planets now (at your birthplace)",
  ruling: { day: "Day lord", moonSign: "Moon sign lord", moonStar: "Moon star lord", moonSub: "Moon sub lord", ascSign: "Ascendant sign lord", ascStar: "Ascendant star lord", ascSub: "Ascendant sub lord" },
  kpAyanamsaLabel: "KP ayanamsa",
  kpHousesNote: "Houses run from one Placidus cusp to the next, on the KP ayanamsa — so they differ in size, unlike whole signs.",
  proContact: "Want to talk to a professional astrologer in person? Write to {email}",
  loadingTrends: "Calculating your trends…",
};

// Bengali case endings join the word: শনি → শনির, মঙ্গল → মঙ্গলের, ঘর → ঘরে, ১০ → ১০-এর.
const BN_VOWEL_END = /[\u09BE-\u09CC\u0985-\u0994]$/;
const bnGen = (w: string) => (/[\u09E6-\u09EF0-9A-Za-z]$/.test(w) ? `${w}-এর` : BN_VOWEL_END.test(w) ? `${w}র` : `${w}ের`);
const bnLoc = (w: string) => (/[\u09E6-\u09EF0-9A-Za-z]$/.test(w) ? `${w}-এ` : BN_VOWEL_END.test(w) ? `${w}য়` : `${w}ে`);

const bn: Round4Strings = {
  kp: "KP",
  kpNeedsTime: "KP চলে জন্মের ঠিক সময় থেকে। KP দেখতে তোমার জন্মসময় দাও — বা “সময়টা ঠিক করতে সাহায্য করো” ব্যবহার করো।",
  trendsTitle: "জীবনের দিকগুলো কীভাবে বদলাচ্ছে — পিছনের ১২ মাস, সামনের ১২ মাস",
  areas: { career: "কেরিয়ার", money: "টাকাপয়সা", relationships: "সম্পর্ক", education: "পড়াশোনা", home: "বাড়ি ও পরিবার" },
  tapHint: "নামে ছুঁয়ে লাইন দেখাও বা লুকাও · কোনো মাসে ছুঁলে তার কারণ দেখবে",
  pastLabel: "পিছনের ১২ মাস — তোমার জীবনের সঙ্গে মিলেছে?",
  aheadLabel: "সামনের ১২ মাস",
  today: "আজ",
  thisMonth: (m) => `এই মাস (${m})`,
  shareTitle: "সামনের ১২ মাস — সমর্থন কোন দিকে বেশি",
  strongest: "সামনের সবচেয়ে ভালো মাস",
  reasonsFor: (m) => `${m} কেন এমন`,
  close: "বন্ধ করো",
  talkAbout: (m) => `${m} নিয়ে কথা বলো`,
  talkQuestion: (m, a) => `${a} নিয়ে ${m} আমার কেমন যাবে?`,
  builtFrom: "যা থেকে তৈরি — সবই তোমার চার্ট থেকে হিসেব করা",
  basis: {
    D1: "জন্মকুণ্ডলী (D1) — ঘর, ঘরের অধিপতি, গ্রহ",
    dasha3: "বিংশোত্তরী দশা — মহাদশা → অন্তর্দশা → প্রত্যন্তর দশা",
    transitLagnaMoon: "গোচর — লগ্ন থেকে আর চন্দ্র থেকে গোনা",
    transitMoon: "গোচর — চন্দ্র থেকে গোনা (জন্মসময় জানা নেই)",
    ashtakavarga: "অষ্টকবর্গ বিন্দু — প্রতিটা গোচর তোমার জন্য কতটা জোরালো",
    D2: "D2 হোরা চার্ট — টাকাপয়সা",
    D4: "D4 চার্ট — বাড়ি ও সম্পত্তি",
    D9: "D9 নবাংশ — সম্পর্ক",
    D10: "D10 দশাংশ — কেরিয়ার",
    D24: "D24 চার্ট — পড়াশোনা",
    lahiri: "লাহিড়ী অয়নাংশ",
    kpCusps: "KP কাস্প (প্লাসিডাস) — নক্ষত্রপতি আর উপপতি সহ",
    kpSignificators: "প্রতিটা ঘরের KP কারক গ্রহ (চার স্তর)",
    kpSubLord: "প্রতিটা দিকের কাস্প-উপপতি কী প্রতিশ্রুতি দেয়",
    kpAyanamsa: "KP (কৃষ্ণমূর্তি) অয়নাংশ",
    placidus: "উদয়রাশি থেকে প্লাসিডাস ঘর",
    solarHouses: "সূর্যরাশি থেকে ঘর (জন্মসময় জানা নেই)",
    transitHouses: "তোমার ঘরগুলোর মধ্যে দিয়ে গোচর",
    transitAspects: "প্রতিটা দিকের অধিপতির উপর গোচরের দৃষ্টি",
    progressions: "সেকেন্ডারি প্রগ্রেশন (সূর্য, চন্দ্র, শুক্র)",
    tropical: "সায়ন (ট্রপিক্যাল) রাশিচক্র",
  },
  trendsNote: "এগুলো তোমার চার্ট থেকে হিসেব করা সূচক, তোমার নিজের ওঠানামার সঙ্গে তুলনা করে — ভাবার জন্য প্রবণতা, ভবিষ্যদ্বাণী বা নিশ্চয়তা নয়। স্বাস্থ্য, মৃত্যু বা আইনি বিষয় নেই। স্বাস্থ্য, টাকা বা আইনি সিদ্ধান্তে এগুলো ব্যবহার কোরো না।",
  roughTimeNote: "তোমার জন্মসময় আন্দাজে, তাই ঘর-ভিত্তিক অংশগুলো আন্দাজ।",
  noReasons: "এই মাসে কোনো দিকেই জোরালো কিছু নেই।",
  lifts: "বাড়ায়", weighs: "চাপ দেয়",
  levels: { maha: "মহাদশা", antar: "অন্তর্দশা", prat: "প্রত্যন্তর দশা" },
  from: { lagna: "লগ্ন থেকে", moon: "চন্দ্র থেকে", asc: "", sun: "সূর্যরাশি থেকে" },
  rDasha: (l, lord, h) => `${bnGen(lord)} ${l} — যুক্ত: ${h}`,
  rVarga: (lord, h, v) => `তোমার ${v}-এ ${lord} ${bnLoc(h)}`,
  rHora: (lord, hora) => `${lord} ${bnGen(hora)} হোরায় (D2)`,
  rTransit: (p, h, f) => `${p} ${f ? `${f} ` : ""}${h} দিয়ে যাচ্ছে`,
  rPoints: (n) => `৮-এর মধ্যে ${n} বিন্দু`,
  rAspect: (p, k, n, h) => `${p} ও তোমার জন্মের ${n} — ${k} (${bnGen(h)} অধিপতি)`,
  rProg: (p, h) => `প্রগ্রেসড ${p} ${bnLoc(h)}`,
  rKpDasha: (l, lord, h) => `${l}পতি ${lord} কারক: ${h}`,
  rKpPromise: (c, s, h) => `কাস্প ${bnGen(c)} উপপতি ${s} কারক: ${h}`,
  tAntar: (m, a) => `${m}–${a} অন্তর্দশা শুরু`,
  tSign: (p, s, h) => `${p} ${bnLoc(s)} ঢুকছে${h ? ` (${h})` : ""}`,
  tHouse: (p, h) => `${p} ${bnLoc(h)} ঢুকছে`,
  houseN: (n) => `${n} নম্বর ঘর`,
  aspectKinds: { conjunction: "যোগ", sextile: "সহায়ক দৃষ্টি", square: "চাপের দৃষ্টি", trine: "সহজ মিলের দৃষ্টি", opposition: "মুখোমুখি দৃষ্টি" },
  kpCusps: "কাস্প (প্লাসিডাস, KP অয়নাংশ)",
  kpPlanets: "গ্রহ",
  colCusp: "কাস্প", colStar: "নক্ষত্রপতি", colSub: "উপপতি",
  kpSignificators: "প্রতিটা ঘরের কারক গ্রহ (সবচেয়ে জোরালো আগে)",
  rulingTitle: "এখনকার রুলিং গ্রহ (তোমার জন্মস্থানে)",
  ruling: { day: "বারের অধিপতি", moonSign: "চন্দ্ররাশির অধিপতি", moonStar: "চন্দ্রের নক্ষত্রপতি", moonSub: "চন্দ্রের উপপতি", ascSign: "লগ্নরাশির অধিপতি", ascStar: "লগ্নের নক্ষত্রপতি", ascSub: "লগ্নের উপপতি" },
  kpAyanamsaLabel: "KP অয়নাংশ",
  kpHousesNote: "ঘর গোনা হয় এক প্লাসিডাস কাস্প থেকে পরের কাস্প পর্যন্ত, KP অয়নাংশে — তাই ঘরগুলো সমান মাপের নয়, পুরো রাশির মতো নয়।",
  proContact: "কোনো পেশাদার জ্যোতিষীর সঙ্গে সামনাসামনি কথা বলতে চাও? লেখো {email}-এ",
  loadingTrends: "তোমার প্রবণতা হিসেব করছি…",
};

const hi: Round4Strings = {
  kp: "KP",
  kpNeedsTime: "KP जन्म के सटीक समय से चलता है। KP देखने के लिए अपना जन्म-समय जोड़ें — या “समय तय करने में मदद करें” इस्तेमाल करें।",
  trendsTitle: "जीवन के पहलू कैसे बदल रहे हैं — पिछले 12 महीने, अगले 12 महीने",
  areas: { career: "करियर", money: "पैसा", relationships: "रिश्ते", education: "पढ़ाई", home: "घर और परिवार" },
  tapHint: "नाम छूकर उसकी रेखा दिखाएँ या छिपाएँ · किसी महीने को छूकर उसके कारण देखें",
  pastLabel: "पिछले 12 महीने — क्या आपके जीवन से मेल खाया?",
  aheadLabel: "अगले 12 महीने",
  today: "आज",
  thisMonth: (m) => `यह महीना (${m})`,
  shareTitle: "अगले 12 महीने — सहारा किस ओर ज़्यादा",
  strongest: "आगे के सबसे अच्छे महीने",
  reasonsFor: (m) => `${m} ऐसा क्यों दिखता है`,
  close: "बंद करें",
  talkAbout: (m) => `${m} के बारे में बात करें`,
  talkQuestion: (m, a) => `${m} मेरे ${a} के लिए कैसा रहेगा?`,
  builtFrom: "किससे बना — सब आपकी कुंडली से गणना किया हुआ",
  basis: {
    D1: "जन्म कुंडली (D1) — भाव, भावेश, ग्रह",
    dasha3: "विंशोत्तरी दशा — महादशा → अंतर्दशा → प्रत्यंतर दशा",
    transitLagnaMoon: "गोचर — लग्न से और चंद्र से गिना हुआ",
    transitMoon: "गोचर — चंद्र से गिना हुआ (जन्म-समय ज्ञात नहीं)",
    ashtakavarga: "अष्टकवर्ग बिंदु — हर गोचर आपके लिए कितना मज़बूत है",
    D2: "D2 होरा कुंडली — पैसा",
    D4: "D4 कुंडली — घर और संपत्ति",
    D9: "D9 नवांश — रिश्ते",
    D10: "D10 दशमांश — करियर",
    D24: "D24 कुंडली — पढ़ाई",
    lahiri: "लाहिड़ी अयनांश",
    kpCusps: "KP कस्प (प्लेसिडस) — नक्षत्र-स्वामी और उप-स्वामी सहित",
    kpSignificators: "हर भाव के KP कारक ग्रह (चार स्तर)",
    kpSubLord: "हर पहलू का कस्प उप-स्वामी क्या वादा करता है",
    kpAyanamsa: "KP (कृष्णमूर्ति) अयनांश",
    placidus: "लग्न राशि से प्लेसिडस भाव",
    solarHouses: "सूर्य राशि से भाव (जन्म-समय ज्ञात नहीं)",
    transitHouses: "आपके भावों से गुज़रते गोचर",
    transitAspects: "हर पहलू के स्वामी पर गोचर की दृष्टि",
    progressions: "सेकेंडरी प्रोग्रेशन (सूर्य, चंद्र, शुक्र)",
    tropical: "सायन (ट्रॉपिकल) राशिचक्र",
  },
  trendsNote: "ये आपकी कुंडली से गणना किए गए संकेत हैं, आपके अपने उतार-चढ़ाव से तुलना करके — सोचने के लिए रुझान, भविष्यवाणी या गारंटी नहीं। स्वास्थ्य, मृत्यु या कानूनी विषय नहीं। स्वास्थ्य, पैसे या कानूनी फ़ैसलों में इनका इस्तेमाल न करें।",
  roughTimeNote: "आपका जन्म-समय अनुमानित है, इसलिए भाव पर आधारित हिस्से अनुमान हैं।",
  noReasons: "इस महीने किसी ओर कुछ ख़ास मज़बूत नहीं।",
  lifts: "बढ़ाता है", weighs: "दबाव देता है",
  levels: { maha: "महादशा", antar: "अंतर्दशा", prat: "प्रत्यंतर दशा" },
  from: { lagna: "लग्न से", moon: "चंद्र से", asc: "", sun: "सूर्य राशि से" },
  rDasha: (l, lord, h) => `${lord} की ${l} — ${h} से जुड़ी`,
  rVarga: (lord, h, v) => `आपकी ${v} में ${lord} ${h} में`,
  rHora: (lord, hora) => `${lord} ${hora} की होरा में (D2)`,
  rTransit: (p, h, f) => `${p} ${f ? `${f} ` : ""}${h} से गुज़र रहा है`,
  rPoints: (n) => `8 में से ${n} बिंदु`,
  rAspect: (p, k, n, h) => `${p} — आपके जन्म के ${n}: ${k} (${h} का स्वामी)`,
  rProg: (p, h) => `प्रोग्रेस्ड ${p} ${h} में`,
  rKpDasha: (l, lord, h) => `${l} स्वामी ${lord} कारक: ${h}`,
  rKpPromise: (c, s, h) => `कस्प ${c} का उप-स्वामी ${s} कारक: ${h}`,
  tAntar: (m, a) => `${m}–${a} अंतर्दशा शुरू`,
  tSign: (p, s, h) => `${p} ${s} में प्रवेश (${h})`,
  tHouse: (p, h) => `${p} ${h} में प्रवेश`,
  houseN: (n) => `भाव ${n}`,
  aspectKinds: { conjunction: "युति", sextile: "सहायक दृष्टि", square: "दबाव की दृष्टि", trine: "सहज मेल की दृष्टि", opposition: "आमने-सामने की दृष्टि" },
  kpCusps: "कस्प (प्लेसिडस, KP अयनांश)",
  kpPlanets: "ग्रह",
  colCusp: "कस्प", colStar: "नक्षत्र-स्वामी", colSub: "उप-स्वामी",
  kpSignificators: "हर भाव के कारक ग्रह (सबसे मज़बूत पहले)",
  rulingTitle: "अभी के रूलिंग ग्रह (आपके जन्मस्थान पर)",
  ruling: { day: "वार का स्वामी", moonSign: "चंद्र राशि का स्वामी", moonStar: "चंद्र का नक्षत्र-स्वामी", moonSub: "चंद्र का उप-स्वामी", ascSign: "लग्न राशि का स्वामी", ascStar: "लग्न का नक्षत्र-स्वामी", ascSub: "लग्न का उप-स्वामी" },
  kpAyanamsaLabel: "KP अयनांश",
  kpHousesNote: "भाव एक प्लासिडस कस्प से अगले कस्प तक गिने जाते हैं, KP अयनांश पर — इसलिए पूरी राशि की तरह सब भाव बराबर नहीं होते।",
  proContact: "किसी पेशेवर ज्योतिषी से आमने-सामने बात करना चाहते हैं? {email} पर लिखिए",
  loadingTrends: "आपके रुझान गणना हो रहे हैं…",
};

const ALL: Record<string, Round4Strings> = { en, bn, hi, es, fr, pt, de, ru, id, zh, ja, ar, he, mr, ta, te, gu, pa, kn, ml, or, ur };

export function round4Strings(lang: string): Round4Strings {
  return ALL[lang] ?? en;
}
export const ROUND4_LANGS = Object.keys(ALL);
export { en as round4En };
