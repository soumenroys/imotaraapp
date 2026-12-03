// src/lib/imotara/replyVariety.ts
//
// #228 Reply variety — STEP 1: spot what a reply USED, in any of the 22
// languages, so the next reply (minutes or days later) can be steered away
// from it. Pure functions only; nothing here changes a reply.
//
// 🔴 Why: the old repeat check (chat-reply route, STORY_FIGURES) matched
// LATIN names only and looked at the current request's messages only — a
// Bengali or Hindi reply (অর্জুন, अर्जुन) was invisible to it, and nothing
// carried over to the next visit. Users noticed the same story coming back.
//
// How a story is recognised:
//   • every checked story (mythologyEngine) has a MARKER — `key`, a lowercase
//     piece of its English text. Recording a key later excludes the stories
//     that contain it (verifiedStoriesFor's `alreadyUsed`).
//   • a reply is matched against the marker's spellings: Latin stems
//     (en/id/es/pt/fr/de + romanised Hindi), Devanagari (also matches
//     Bengali, Gurmukhi, Gujarati, Odia, Telugu, Kannada, Malayalam via
//     normaliseForMatch), explicit Tamil/Malayalam where the spelling really
//     differs, Arabic/Urdu, Chinese, Japanese, Cyrillic, Hebrew.
//   ✅ test: every checked story has a key; every key hits a story.
//
// ⚠️ A FALSE match only drops one story from the next offer (harmless);
// a MISSED match lets a story repeat (the complaint). Ambiguous words (काली
// = "black", আনন্দ = "joy", شمس = "sun") need a second anchor (`requires`).

export type StoryMarker = {
  /** lowercase text found in the English story (or stories) this marks */
  key: string;
  /** spellings to look for in a reply (any script); word-start prefix match, CJK = substring */
  find: readonly string[];
  /** at least one of these must ALSO appear (for ambiguous spellings) */
  requires?: readonly string[];
  /** a word starting with one of these is NOT a match (e.g. रामायण for राम) */
  except?: readonly string[];
};

// ─────────────────────────────────────────────────────────────────────────────
// Markers. Devanagari spellings cover the other Brahmic scripts (see
// normaliseForMatch); Tamil/Malayalam are listed where they really differ.
// ─────────────────────────────────────────────────────────────────────────────
export const STORY_MARKERS: readonly StoryMarker[] = [
  // ── INDIAN (hi bn mr ta te gu pa kn ml or en id) ──
  { key: "karna", find: ["karna", "karn", "कर्ण", "கர்ணன்", "കർണ്ണ"], except: ["karnatak", "karnal", "करणीय"] },
  { key: "savitri", find: ["savitri", "सावित्र", "சாவித்திரி"] },
  { key: "gotami", find: ["gotami", "kisagotami", "gautami", "गोतमी", "गौतमी", "கோதமி"] },
  { key: "sita was exiled", find: ["sita", "सीत", "சீதை"], except: ["sitar", "सीतापुर"] },
  { key: "dasharatha", find: ["dasharath", "dashrath", "dasarath", "दशरथ", "தசரத"] },
  { key: "radha", find: ["radha", "राधा", "ராதை", "ராதா"] },
  { key: "king bharata", find: ["king bharata", "jada bharata", "jadabharata", "राजा भरत", "जड़ भरत", "जड भरत", "जड़भरत"] },
  { key: "nachiketa", find: ["nachiket", "naciket", "नचिकेत", "நசிகேத"] },
  { key: "draupadi", find: ["draupadi", "द्रौपद", "திரௌபதி"] },
  { key: "kunti", find: ["kunti", "कुंती", "कुन्ती", "कुंति", "குந்தி"] },
  { key: "nanak", find: ["nanak", "नानक"] },
  { key: "arjuna", find: ["arjun", "अर्जुन", "அர்ஜுன", "அருச்சுன", "അർജ്ജുന"] },
  { key: "hanuman", find: ["hanuman", "hanumant", "हनुमान", "हनुमंत", "அனுமன்", "ஆஞ்சநேய"] },
  { key: "prahlada", find: ["prahlad", "प्रह्लाद", "प्रहलाद", "பிரகலாத"] },
  { key: "dhruva", find: ["dhruv", "ध्रुव", "துருவ"] },
  // ⚠️ not bare "churn" ("my stomach is churning"); मंथन alone also = "deep thought" ⇒ needs an ocean word.
  { key: "churn", find: ["churning of the ocean", "churned the", "samudra manthan", "manthan", "मंथन", "मन्थन", "பாற்கடல்"], requires: ["ocean", "samudra", "समुद्र", "सागर", "अमृत", "क्षीर", "கடல்"] },
  { key: "jataka tale tells of a hare", find: ["falling fruit", "खरगोश", "ससा"], requires: ["jataka", "जातक", "फल", "धप", "fruit"] },
  { key: "yudhishthira", find: ["yudhisht", "yudhist", "युधिष्ठिर", "யுதிஷ்டிர", "தருமன்"] },
  { key: "viswamitra", find: ["viswamitra", "vishwamitra", "vishvamitra", "visvamitra", "विश्वामित्र", "விசுவாமித்திர", "விஸ்வாமித்திர"] },
  { key: "vishwamitra", find: ["viswamitra", "vishwamitra", "vishvamitra", "visvamitra", "विश्वामित्र", "விசுவாமித்திர", "விஸ்வாமித்திர"] },
  { key: "ananda", find: ["ananda", "आनंद", "आनन्द"], requires: ["buddha", "बुद्ध", "புத்த"] },
  { key: "kabir", find: ["kabir", "kabeer", "कबीर", "கபீர்"] },
  { key: "thirukkural", find: ["thirukkural", "tirukkural", "kural", "thiruvalluvar", "tiruvalluvar", "तिरुक्कुरल", "तिरुवल्लुवर", "திருக்குறள்", "திருவள்ளுவர்"] },
  { key: "parashurama", find: ["parashuram", "parasuram", "parshuram", "परशुराम", "பரசுராம"] },
  { key: "duryodhana", find: ["duryodhan", "दुर्योधन", "துரியோதன"] },
  { key: "goddess kali", find: ["kali", "काली", "कालि", "காளி"], requires: ["durga", "raktabija", "दुर्ग", "रक्तबीज", "துர்க்கை"], except: ["kalimpong", "kalinga", "कालिख", "कालिदास"] },
  { key: "bhima", find: ["bhima", "bheem", "bhim", "भीम", "பீமன்"], except: ["bhimrao", "भीमराव"] },
  { key: "gandhari", find: ["gandhari", "गांधारी", "गान्धारी", "காந்தாரி"] },
  { key: "drona", find: ["drona", "dronacharya", "द्रोण", "துரோண"] },
  { key: "indra", find: ["indra", "इंद्र", "इन्द्र", "இந்திர"], except: ["indraprastha", "indradhanush", "इंद्रधनुष", "इंद्रिय", "इन्द्रिय", "इंद्रप्रस्थ", "இந்திரிய"] },
  { key: "sati died", find: ["sati", "सती", "சதி"], requires: ["shiva", "shiv", "शिव", "சிவ"] },
  { key: "bhai kanhaiya", find: ["kanhaiya", "ghanaiya", "भाई कन्हैया", "भाई घनैया", "भाई घनईआ", "भाई घन्नैया"] },
  { key: "angulimala", find: ["angulimal", "अंगुलिमाल", "अङ्गुलिमाल", "அங்குலிமால"] },
  { key: "rama lived", find: ["rama", "ram", "राम", "ராமன்", "இராமன்"], except: ["ramayan", "ramesh", "ramadan", "ramzan", "ramp", "रामायण", "रामेश", "रामज़ान", "रामदान", "ராமாயண"] },
  { key: "ekalavya", find: ["ekalavya", "eklavya", "eklavy", "एकलव्य", "ஏகலைவ"] },
  { key: "pandavas", find: ["pandav", "पांडव", "पाण्डव", "पांडु", "பாண்டவ"] },
  { key: "siddhartha", find: ["siddhart", "सिद्धार्थ", "சித்தார்த்த"] },
  { key: "shravan", find: ["shravan", "sravan", "श्रवण कुमार", "श्रवन कुमार", "சிரவண"] },
  { key: "vidura", find: ["vidur", "विदुर", "விதுர"] },

  // ── GREEK / ROMAN / EUROPEAN (es pt fr de) — accents are folded ──
  { key: "orpheus", find: ["orphe", "orfeo", "orfeu", "orfeus", "eurydi", "euridic"] },
  { key: "persephone", find: ["persephon", "persefon", "proserpin", "demeter", "deméter"] },
  { key: "achilles", find: ["achill", "aquiles", "aquile"] },
  { key: "gospel of luke", find: ["prodigal", "gospel of luke", "evangelio de lucas", "evangelho de lucas", "evangile de luc", "lukasevangelium", "prodigo", "prodigue", "verlorene sohn", "verlorenen sohn", "verlorener sohn"] },
  { key: "cygnet", find: ["ugly duckling", "patito feo", "patinho feio", "vilain petit canard", "hassliche entlein", "hasslichen entlein", "hassliches entlein", "andersen"] },
  { key: "perseus", find: ["perseus", "perseo", "perseu", "persee", "medusa", "meduse", "medousa"] },
  { key: "delphi", find: ["delph", "delfos", "delfi", "know thyself", "conocete a ti mismo", "conhece-te a ti mesmo", "connais-toi toi-meme", "erkenne dich selbst"] },
  { key: "seneca", find: ["seneca", "seneque", "seneka"] },
  { key: "epictetus", find: ["epictet", "epiktet"] },
  { key: "tortoise", find: ["tortoise", "tortuga", "tartaruga", "tortue", "schildkrot"] },
  { key: "north wind", find: ["north wind", "viento del norte", "vento norte", "vent du nord", "nordwind", "boreas", "borée", "borea"] },
  { key: "medea", find: ["medea", "medee", "medeia"] },
  { key: "prometheus", find: ["prometh", "promete"] },
  { key: "heracles was set twelve", find: ["heracl", "herakl", "hercul", "twelve labo", "doce trabajos", "doze trabalhos", "douze travaux", "zwolf arbeiten"] },
  { key: "atlas", find: ["atlas"] },
  { key: "penelope", find: ["penelop"] },
  { key: "la fontaine", find: ["la fontaine", "roseau", "junco", "canico", "schilfrohr", "the oak and the reed"] },
  { key: "sisyphus", find: ["sisyph", "sisif", "sisyf", "camus"] },

  // ── CHINESE (zh) ──
  { key: "huizi", find: ["huizi", "惠子", "鼓盆"] },
  { key: "weaver girl", find: ["weaver girl", "cowherd", "织女", "織女", "牛郎", "七夕"] },
  { key: "never ceasing", find: ["逝者如斯", "川上"] },
  { key: "horse ran away", find: ["塞翁"] },
  { key: "butterfly", find: ["butterfly dream", "蝴蝶", "梦蝶", "夢蝶"] },
  { key: "cook ding", find: ["cook ding", "庖丁"] },
  { key: "softer or weaker than water", find: ["莫柔弱于水", "莫柔弱於水", "上善若水", "柔弱胜刚强", "柔弱勝剛強"] },
  { key: "yu gong", find: ["yu gong", "愚公"] },
  { key: "keeps in mind", find: ["忿思难", "忿思難", "九思"] },
  { key: "empty boat", find: ["empty boat", "虚舟", "虛舟", "空船"] },
  { key: "reciprocity", find: ["己所不欲"] },
  { key: "wheelwright", find: ["wheelwright", "轮扁", "輪扁"] },
  { key: "yet nothing is left undone", find: ["无为而无不为", "無為而無不為", "无为", "無為"] },
  { key: "useless", find: ["无用之用", "無用之用", "栎社", "櫟社", "散木", "匠石"] },
  { key: "mencius", find: ["mencius", "孟子", "天将降大任", "天將降大任"] },
  { key: "valley spirit", find: ["谷神"] },

  // ── ISLAMIC / SUFI (ur ar) — Arabic and Urdu letters are folded together ──
  { key: "ya'qub", find: ["يعقوب", "یعقوب", "صبر جميل", "صبرِ جمیل", "صبر جمیل"] },
  { key: "reed flute", find: ["الناي", "بانسری", "بشنو", "نے نامہ", "نی نامہ"] },
  { key: "shams", find: ["شمس تبريز", "شمس تبریز", "شمس الدين", "شمس"], requires: ["رومي", "رومی", "تبريز", "تبریز"] },
  { key: "saadi", find: ["سعدي", "سعدی", "گلستان", "بنی آدم", "بني آدم"] },
  { key: "with hardship comes ease", find: ["مع العسر", "العسر يسرا", "مشکل کے ساتھ آسانی", "تنگی کے ساتھ آسانی"] },
  { key: "camel", find: ["اونٹ", "الناقة", "ناقة", "بعير", "اعقلها", "اعقِلها"] },
  { key: "past and future", find: ["الماضي والمستقبل", "ماضی اور مستقبل", "ماضی و مستقبل"], requires: ["رومي", "رومی", "مثنوي", "مثنوی"] },
  { key: "nasruddin", find: ["nasruddin", "nasreddin", "نصرالدين", "نصر الدين", "نصیرالدین", "ملا نصر", "جحا"] },
  { key: "strong man", find: ["الصرعة", "بالصرعة", "پہلوان", "طاقتور وہ نہیں", "الشديد الذي يملك"] },
  { key: "sit down", find: ["فليجلس", "فليضطجع", "بیٹھ جائے", "لیٹ جائے"] },
  { key: "khidr", find: ["khidr", "خضر", "الخضر"] },
  { key: "ibn adham", find: ["ibn adham", "ادهم", "أدهم", "ادھم"] },
  { key: "ayyub", find: ["ayyub", "ايوب", "أيوب", "ایوب"] },
  { key: "khayyam", find: ["khayyam", "خيام", "خیام"] },
  { key: "sabr, patience", find: ["sabr"] },

  // ── RUSSIAN (ru) ──
  { key: "thrice-nine", find: ["тридевят", "тридесят"] },
  { key: "chekhov", find: ["chekhov", "чехов", "иона потапов"] },
  { key: "karamazov", find: ["karamazov", "карамазов", "алеш", "илюш"] },
  { key: "morning is wiser", find: ["утро вечера мудренее", "мудренее"] },
  { key: "vasilisa", find: ["vasilisa", "василис"] },
  { key: "three questions", find: ["three questions", "три вопроса"] },
  { key: "eyes are afraid", find: ["глаза боятся"] },
  { key: "spark neglected", find: ["упустишь огонь", "не потушишь"] },
  { key: "fisherman and the fish", find: ["рыбак", "золотая рыбк", "золотой рыбк", "золотую рыбк"] },
  { key: "sparrow", find: ["воробе", "воробь"] },
  { key: "slower you go", find: ["тише едешь"] },
  { key: "the turnip", find: ["репк"] },
  { key: "ilya muromets", find: ["muromets", "муромц", "муромец"] },

  // ── JAPANESE / ZEN (ja) ──
  { key: "mono no aware", find: ["mono no aware", "もののあはれ", "もののあわれ", "物の哀れ"] },
  { key: "izanagi", find: ["izanagi", "イザナギ", "伊邪那岐", "イザナミ", "伊邪那美"] },
  { key: "kintsugi", find: ["kintsugi", "金継", "きんつぎ"] },
  { key: "urashima", find: ["urashima", "浦島"] },
  { key: "nan-in", find: ["nan-in", "南隠"] },
  { key: "samurai asked the zen master hakuin", find: ["地獄", "極楽", "天国"], requires: ["白隠", "侍", "武士"] },
  { key: "fall down seven times", find: ["七転び八起き", "七転八起", "七転び"] },
  { key: "koans", find: ["koan", "公案", "隻手", "片手の音"] },
  { key: "insulted the buddha", find: ["侮辱", "悪口", "罵"], requires: ["ブッダ", "仏陀", "釈迦", "お釈迦"] },
  { key: "ryōkan", find: ["ryokan", "良寛"] },
  { key: "scorpion", find: ["scorpion", "サソリ", "蠍", "さそり"] },
  { key: "layman pang", find: ["layman pang", "龐居士", "龐蘊", "ホウ居士"] },
  { key: "bamboo", find: ["竹"] },
  { key: "wabi-sabi", find: ["wabi-sabi", "wabi sabi", "侘び寂び", "わびさび", "侘寂", "ワビサビ"] },

  // ── JEWISH (he) — niqqud is stripped ──
  { key: "brokenhearted", find: ["לנשברי לב", "נשברי לב", "נשברי-לב"] },
  { key: "naomi", find: ["נעמי", "מגילת רות"] },
  { key: "lamentations", find: ["מגילת איכה", "ספר איכה"] },
  { key: "weeping may stay", find: ["ילין בכי"] },
  { key: "red sea", find: ["ים סוף", "נחשון"] },
  { key: "hillel", find: ["hillel", "הלל הזקן", "אם אין אני לי"] },
  { key: "nachman", find: ["nachman", "נחמן", "גשר צר"] },
  { key: "ecclesiastes", find: ["קהלת", "לכל זמן"] },
  { key: "slow to anger", find: ["ארך אפים", "ארך אפיים"] },
  { key: "joseph was sold", find: ["יוסף"], requires: ["אחיו", "אחים", "מצרים", "נמכר"] },
  { key: "golden calf", find: ["עגל הזהב", "הלוחות", "לוחות הברית"] },
  { key: "elijah", find: ["אליהו"] },
  { key: "gamzu", find: ["גם זו לטובה", "גמזו"] },
  { key: "tarfon", find: ["tarfon", "טרפון", "לא עליך המלאכה"] },
  { key: "shabbat", find: ["שבת"] },
];

// ─────────────────────────────────────────────────────────────────────────────
// Normalisation
// ─────────────────────────────────────────────────────────────────────────────

// Indic blocks after Devanagari are laid out on the same 128-slot grid, so
// "same offset" = same letter (ক U+0995 ↔ क U+0915). Exceptions fixed below.
const INDIC_FIRST = 0x0980;
const INDIC_LAST = 0x0d7f;
const MALAYALAM_CHILLU: Record<number, string> = {
  0x0d7a: "ण", 0x0d7b: "न", 0x0d7c: "र", 0x0d7d: "ल", 0x0d7e: "ल", 0x0d7f: "क",
};
const DEVANAGARI_FOLD: Record<string, string> = {
  "्": "", // virama — Punjabi rarely writes it, others do
  "़": "", // nukta
  "ँ": "", // candrabindu
  "ः": "", // visarga
  "ं": "न", // anusvara ≈ nasal (कुंती = कुन्ती)
  "॰": "न", // Gurmukhi tippi (mapped)
  "ॱ": "", // Gurmukhi addak (gemination)
  "ङ": "न", "ञ": "न", "ऩ": "न",
  "ऱ": "र", "ळ": "ल", "ऴ": "ल",
  "व": "ब", // Bengali/Odia write ব for both
  "क़": "क", "ख़": "ख", "ग़": "ग", "ज़": "ज", "ड़": "ड", "ढ़": "ढ", "फ़": "फ", "य़": "य",
  "ॆ": "े", "ॊ": "ो", "ऎ": "ए", "ऒ": "ओ", // short e/o (ta te kn ml)
  "ॗ": "ौ", // au length mark (ml ൗ, bn ৗ)
  "ॎ": "त", // Bengali khanda ta (ৎ) lands here
};
const ARABIC_FOLD: Record<string, string> = {
  "ی": "ي", "ى": "ي", "ے": "ي", "ۓ": "ي", "ئ": "ي",
  "ک": "ك", "ہ": "ه", "ھ": "ه", "ة": "ه", "ۀ": "ه",
  "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ؤ": "و",
};

/** Fold a text so the same name written in a sister script / with accents compares equal. */
export function normaliseForMatch(input: string): string {
  const s = String(input ?? "").normalize("NFC").toLowerCase();
  let out = "";
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    let c = ch;
    if (cp >= INDIC_FIRST && cp <= INDIC_LAST) {
      c = MALAYALAM_CHILLU[cp] ?? String.fromCodePoint(0x0900 + (cp & 0x7f));
      if (cp === 0x0b71) c = "ब"; // Odia wa
      if (cp === 0x09ce) c = "त"; // Bengali khanda ta
    }
    if (c >= "ऀ" && c <= "ॿ") {
      out += DEVANAGARI_FOLD[c] ?? c;
      continue;
    }
    if (cp >= 0x00c0 && cp <= 0x024f) {
      out += ch.normalize("NFD").replace(/[̀-ͯ]/g, "").replace("ß", "ss");
      continue;
    }
    if ((cp >= 0x064b && cp <= 0x065f) || cp === 0x0670 || cp === 0x0640) continue; // harakat, tatweel
    if (cp >= 0x0591 && cp <= 0x05c7 && cp !== 0x05be) continue; // niqqud / cantillation
    if (cp === 0x05be) { out += " "; continue; } // maqaf
    if (cp === 0x200c || cp === 0x200d) continue; // ZWNJ / ZWJ
    if (ch === "ё") { out += "е"; continue; }
    if (ch === "’" || ch === "ʼ" || ch === "‘") { out += "'"; continue; }
    out += ARABIC_FOLD[ch] ?? ch;
  }
  return out;
}

const CJK = /[぀-ヿ㐀-鿿豈-﫿]/;
const WORD = /[\p{L}\p{M}\p{N}]/u;

type Compiled = { key: string; find: string[]; requires: string[]; except: string[] };
const COMPILED: Compiled[] = STORY_MARKERS.map((m) => ({
  key: m.key,
  find: m.find.map(normaliseForMatch),
  requires: (m.requires ?? []).map(normaliseForMatch),
  except: (m.except ?? []).map(normaliseForMatch),
}));

/** True if `stem` occurs in `text` at the start of a word (CJK: anywhere), not as one of `except`. */
function occurs(text: string, stem: string, except: readonly string[] = []): boolean {
  if (!stem) return false;
  const cjk = CJK.test(stem);
  let from = 0;
  for (;;) {
    const i = text.indexOf(stem, from);
    if (i < 0) return false;
    from = i + 1;
    if (!cjk && i > 0 && WORD.test(text[i - 1]!)) continue;
    const rest = text.slice(i);
    if (except.some((e) => rest.startsWith(e))) continue;
    return true;
  }
}

/** Keys of the checked stories this reply told (any script). */
export function detectStoryKeys(reply: string): string[] {
  const text = normaliseForMatch(reply);
  if (!text.trim()) return [];
  const out: string[] = [];
  for (const m of COMPILED) {
    if (!m.find.some((f) => occurs(text, f, m.except))) continue;
    if (m.requires.length && !m.requires.some((r) => occurs(text, r))) continue;
    out.push(m.key);
  }
  return out;
}

/**
 * Authors of quotes in the form  "…" — Author  (any script, any quote mark).
 * Lowercased, at most 4 words. Open-ended on purpose: quotes are not limited
 * to the checked stories.
 */
export function detectQuoteAuthors(reply: string): string[] {
  const out = new Set<string>();
  const re = /["”»“«」』'’]\s*[—–-]{1,2}\s*([\p{L}\p{M}.'’ ]{2,48}?)(?=\s*(?:[,.;:!?।۔。\n(]|$))/gu;
  for (const m of String(reply ?? "").matchAll(re)) {
    const raw = m[1]!.trim();
    // Latin names start with a capital; "…" — and then he left  is prose, not an author.
    if (/^[a-z]/.test(raw)) continue;
    const name = normaliseForMatch(raw).replace(/\s+/g, " ").trim();
    const words = name.split(" ");
    if (name.length >= 2 && words.length <= 4) out.add(name);
  }
  return [...out];
}

/**
 * The reply's opening, as a key: first 3 words (CJK: first 6 characters),
 * folded. "That kind of heaviness…" and "That kind of tiredness…" share one.
 */
export function openerKey(reply: string): string {
  // 🔒 No names in the record: a first word followed by a comma is an address
  // ("Priya, that sounds…"), and a capitalised word after the first is a name
  // ("That Ramesh said…") — both are dropped before the key is made.
  let raw = String(reply ?? "").trim().replace(/^[^\s,]{1,30},\s*/u, "");
  raw = raw.split(/\s+/).filter((w, i) => i === 0 || !/^\p{Lu}/u.test(w)).join(" ");
  const text = normaliseForMatch(raw).replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").trim();
  if (!text) return "";
  const first = text.split(/\s+/)[0] ?? "";
  if (CJK.test(first)) return [...text.replace(/\s+/g, "")].slice(0, 6).join("");
  return text.split(/\s+/).slice(0, 3).join(" ");
}

// ─────────────────────────────────────────────────────────────────────────────
// Per-person record — LABELS only (story keys, author names, opening words),
// never the user's text. Capped by count and age.
// ─────────────────────────────────────────────────────────────────────────────
export type VarietyKind = "story" | "quote" | "opener" | "ending";
export type VarietyEntry = { k: string; at: number };
export type VarietyRecord = { v: 1 } & Record<VarietyKind, VarietyEntry[]>;

export const VARIETY_LIMITS = { perKind: 20, maxAgeDays: 30 } as const;
const KINDS: readonly VarietyKind[] = ["story", "quote", "opener", "ending"];
const DAY_MS = 86_400_000;

export function emptyVarietyRecord(): VarietyRecord {
  return { v: 1, story: [], quote: [], opener: [], ending: [] };
}

/** Accept anything (stored JSON may be old, partial or tampered) and return a clean, capped record. */
export function sanitiseVarietyRecord(raw: unknown, now: number = Date.now()): VarietyRecord {
  const rec = emptyVarietyRecord();
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  for (const kind of KINDS) {
    const list = Array.isArray(src[kind]) ? (src[kind] as unknown[]) : [];
    for (const e of list) {
      const k = (e as VarietyEntry)?.k;
      const at = Number((e as VarietyEntry)?.at);
      if (typeof k === "string" && k.length > 0 && k.length <= 64 && Number.isFinite(at)) rec[kind].push({ k, at });
    }
  }
  return capRecord(rec, now);
}

function capRecord(rec: VarietyRecord, now: number): VarietyRecord {
  const oldest = now - VARIETY_LIMITS.maxAgeDays * DAY_MS;
  for (const kind of KINDS) {
    const latest = new Map<string, number>();
    for (const e of rec[kind]) if (e.at >= oldest && e.at <= now + DAY_MS) latest.set(e.k, Math.max(latest.get(e.k) ?? 0, e.at));
    rec[kind] = [...latest].map(([k, at]) => ({ k, at })).sort((a, b) => b.at - a.at).slice(0, VARIETY_LIMITS.perKind);
  }
  return rec;
}

/** What one reply used, ready to record. */
export function usageOfReply(reply: string): Record<VarietyKind, string[]> {
  const op = openerKey(reply);
  return { story: detectStoryKeys(reply), quote: detectQuoteAuthors(reply), opener: op ? [op] : [], ending: [] };
}

/** Add one reply's usage to a record (newest first, deduplicated, capped). Pure. */
export function recordReplyUsage(record: unknown, reply: string, now: number = Date.now(), ending?: ReplyEnding | null): VarietyRecord {
  const rec = sanitiseVarietyRecord(record, now);
  const used = usageOfReply(reply);
  if (ending && (REPLY_ENDINGS as readonly string[]).includes(ending)) used.ending = [ending];
  for (const kind of KINDS) for (const k of used[kind]) rec[kind].push({ k: k.slice(0, 64), at: now });
  return capRecord(rec, now);
}

/** Keys of one kind still inside the window, newest first. */
export function recentKeys(record: unknown, kind: VarietyKind, now: number = Date.now()): string[] {
  return sanitiseVarietyRecord(record, now)[kind].map((e) => e.k);
}

// ─────────────────────────────────────────────────────────────────────────────
// #228 step 3 — what the prompt is told (only when the switch is on).
// ⛔ SURFACE ONLY (owner, 3 Dec 2026): opening words and quote authors. It never
// names a tool, never changes the order (state → validate → one tool by the
// ladder), and the route never adds it on a crisis turn. Stories are handled
// by exclusion in the story list, not by this line.
// ─────────────────────────────────────────────────────────────────────────────
export function varietyStoryKeys(record: unknown, sessionAssistantTexts: readonly string[], now: number = Date.now()): string[] {
  return [...new Set([...sessionAssistantTexts.flatMap(detectStoryKeys), ...recentKeys(record, "story", now)])];
}

export function varietyPromptNote(record: unknown, sessionAssistantTexts: readonly string[], now: number = Date.now()): string {
  const recentFirst = [...sessionAssistantTexts].reverse();
  const openers = [...new Set([...recentFirst.map(openerKey).filter(Boolean), ...recentKeys(record, "opener", now)])].slice(0, 6);
  const authors = [...new Set([...recentFirst.flatMap(detectQuoteAuthors), ...recentKeys(record, "quote", now)])].slice(0, 6);
  if (!openers.length && !authors.length) return "";
  return [
    "VARIETY WITH THIS PERSON (surface only — it never changes which tool you choose or the order above; if anything here conflicts with a rule above, the rule above wins):",
    openers.length ? `- Your recent replies to this person opened with: ${openers.map((o) => `"${o}…"`).join(", ")}. Open this reply a different way.` : "",
    authors.length ? `- Quotes you already shared with this person: ${authors.join(", ")}. If a quote truly fits, choose a different author; no quote is fine.` : "",
  ].filter(Boolean).join("\n");
}

/** Identity keys of a CHECKED (English) story text — whole-word marker keys it contains. */
export function checkedStoryIdentity(text: string): string[] {
  const lt = String(text ?? "").toLowerCase();
  return STORY_MARKERS.filter((m) => {
    const esc = m.key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^\\p{L}\\p{N}])${esc}(?![\\p{L}\\p{N}])`, "u").test(lt);
  }).map((m) => m.key);
}

/** #228 owner choice A (3 Dec 2026): at most ONE story per conversation. */
export function storyAlreadyToldThisChat(sessionAssistantTexts: readonly string[]): boolean {
  return sessionAssistantTexts.some((t) => detectStoryKeys(t).length > 0);
}

// ─────────────────────────────────────────────────────────────────────────────
// #228 step 5 (owner A, 3 Dec 2026) — vary only the ENDING of a reply, in code.
// ⛔ Acknowledgement first and the chosen tool are untouched: the line says the
// tool and every rule above win. Never used on crisis turns (route), goodbyes or
// light chat (route), and "a small step" repeats the existing grief/flood guard.
// ─────────────────────────────────────────────────────────────────────────────
export const REPLY_ENDINGS = ["question", "reflection", "step"] as const;
export type ReplyEnding = (typeof REPLY_ENDINGS)[number];

/** Did this reply end with a question mark (any script)? */
export function endsWithQuestion(reply: string): boolean {
  return /[?？؟;՞]\s*["'”’»)\]]*\s*$/u.test(String(reply ?? "").trim());
}

/**
 * Choose this reply's ending: never the one this person got last time, never a
 * question right after a reply that ended with one; rotated by turn number.
 */
export function chooseReplyEnding(record: unknown, sessionAssistantTexts: readonly string[], userTurnCount: number, now: number = Date.now()): ReplyEnding {
  const lastRecorded = recentKeys(record, "ending", now)[0];
  const lastReply = sessionAssistantTexts[sessionAssistantTexts.length - 1] ?? "";
  let options: ReplyEnding[] = REPLY_ENDINGS.filter((e) => e !== lastRecorded);
  if (endsWithQuestion(lastReply)) options = options.filter((e) => e !== "question");
  if (!options.length) options = ["reflection"];
  return options[Math.abs(userTurnCount) % options.length]!;
}

export function replyEndingNote(ending: ReplyEnding): string {
  const how: Record<ReplyEnding, string> = {
    question: "end with ONE open, gentle question about what they shared.",
    reflection: "end with a short, warm reflection — no advice and no question.",
    step: "end with ONE small, concrete step they could take — but never when they are grieving, flooded or in crisis; then end with a warm close instead.",
  };
  return `ENDING FOR THIS REPLY (only if your chosen tool does not already decide how the reply ends — the tool and every rule above win): ${how[ending]}`;
}
