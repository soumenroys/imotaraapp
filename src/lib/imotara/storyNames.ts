// storyNames.ts — the right names when a checked story is told in Bengali or Hindi (owner 18 Dec 2026).
//
// Why: the checked stories are written in English and the model translates them while it writes. In a
// ₹50 test (18 Dec) it wrote "বিষ্ণুমিত্র" for Vishwamitra (a different, non-existent name), Karna's divine
// armour as "বর্ম-ঝাল" (it is কবচ-কুণ্ডল), and Hindi "जाम्बवन" for Jambavan. The owner: keep stories in
// Bengali, improve them. So the model gets the correct spelling of every name and key word that appears in
// the stories it is offered — nothing else — plus one short rule at the END of the prompt (a rule in the
// middle of the long prompt gets drowned — see trap_a_mid_prompt_rule_is_drowned).
// Same switch as the rest of the natural-speech work (IMOTARA_NATURAL_SPEECH).

type Entry = [english: string, bn: string, hi: string];

// Every proper name in the Indian checked pool (mythologyEngine INDIAN), plus the words the model got wrong.
// Longer names first so "Guru Nanak" wins over "Nanak", "Katha Upanishad" over "Upanishad".
export const STORY_NAME_TABLE: readonly Entry[] = [
    ["Guru Gobind Singh", "গুরু গোবিন্দ সিংহ", "गुरु गोबिंद सिंह"],
    ["Guru Granth Sahib", "গুরু গ্রন্থ সাহিব", "गुरु ग्रंथ साहिब"],
    ["Guru Nanak", "গুরু নানক", "गुरु नानक"],
    ["Bhai Kanhaiya", "ভাই কানহাইয়া", "भाई कन्हैया"],
    ["Katha Upanishad", "কঠ উপনিষদ", "कठ उपनिषद"],
    ["Bhagavata Purana", "ভাগবত পুরাণ", "भागवत पुराण"],
    ["Bhagavad Gita", "ভগবদ্গীতা", "भगवद्गीता"],
    ["Majjhima Nikaya", "মজ্ঝিম নিকায়", "मज्झिम निकाय"],
    ["Shravan Kumar", "শ্রবণ কুমার", "श्रवण कुमार"],
    ["Kisa Gotami", "কিসা গোতমী", "किसा गोतमी"],
    ["Kisagotami", "কিসা গোতমী", "किसा गोतमी"],
    ["King Dasharatha", "রাজা দশরথ", "राजा दशरथ"],
    ["King Bharata", "রাজা ভরত", "राजा भरत"],
    ["divine armor", "কবচ-কুণ্ডল", "कवच-कुंडल"],
    ["Mahabharata", "মহাভারত", "महाभारत"],
    ["Ramayana", "রামায়ণ", "रामायण"],
    ["Thirukkural", "তিরুক্কুরাল", "तिरुक्कुरल"],
    ["Thiruvalluvar", "তিরুবল্লুবর", "तिरुवल्लुवर"],
    ["Upanishads", "উপনিষদ", "उपनिषद"],
    ["Puranas", "পুরাণ", "पुराण"],
    ["Bodhisattva", "বোধিসত্ত্ব", "बोधिसत्व"],
    ["Siddhartha", "সিদ্ধার্থ", "सिद्धार्थ"],
    ["Buddha", "বুদ্ধ", "बुद्ध"],
    ["Ananda", "আনন্দ", "आनंद"],
    ["Angulimala", "অঙ্গুলিমাল", "अंगुलिमाल"],
    ["Jataka", "জাতক", "जातक"],
    ["Nachiketa", "নচিকেতা", "नचिकेता"],
    ["Yama", "যম", "यम"],
    ["Yaksha", "যক্ষ", "यक्ष"],
    ["Krishna", "কৃষ্ণ", "कृष्ण"],
    ["Radha", "রাধা", "राधा"],
    ["Shiva", "শিব", "शिव"],
    ["Vishnu", "বিষ্ণু", "विष्णु"],
    ["Brahma", "ব্রহ্মা", "ब्रह्मा"],
    ["Indra", "ইন্দ্র", "इंद्र"],
    ["Brihaspati", "বৃহস্পতি", "बृहस्पति"],
    ["Narada", "নারদ", "नारद"],
    ["Prahlada", "প্রহ্লাদ", "प्रह्लाद"],
    ["Dhruva", "ধ্রুব", "ध्रुव"],
    ["Savitri", "সাবিত্রী", "सावित्री"],
    ["Sati", "সতী", "सती"],
    ["Kali", "কালী", "काली"],
    ["Durga", "দুর্গা", "दुर्गा"],
    ["Vishwamitra", "বিশ্বামিত্র", "विश्वामित्र"],
    ["Viswamitra", "বিশ্বামিত্র", "विश्वामित्र"],
    ["Parashurama", "পরশুরাম", "परशुराम"],
    ["Rama", "রাম", "राम"],
    ["Sita", "সীতা", "सीता"],
    ["Lakshmana", "লক্ষ্মণ", "लक्ष्मण"],
    ["Hanuman", "হনুমান", "हनुमान"],
    ["Jambavan", "জাম্ববান", "जाम्बवान"],
    ["Lanka", "লঙ্কা", "लंका"],
    ["Yudhishthira", "যুধিষ্ঠির", "युधिष्ठिर"],
    ["Arjuna", "অর্জুন", "अर्जुन"],
    ["Bhima", "ভীম", "भीम"],
    ["Draupadi", "দ্রৌপদী", "द्रौपदी"],
    ["Pandavas", "পাণ্ডবরা", "पांडव"],
    ["Kunti", "কুন্তী", "कुंती"],
    ["Karna", "কর্ণ", "कर्ण"],
    ["Vikarna", "বিকর্ণ", "विकर्ण"],
    ["Duryodhana", "দুর্যোধন", "दुर्योधन"],
    ["Gandhari", "গান্ধারী", "गांधारी"],
    ["Vidura", "বিদুর", "विदुर"],
    ["Drona", "দ্রোণ", "द्रोण"],
    ["Ekalavya", "একলব্য", "एकलव्य"],
    ["Kurukshetra", "কুরুক্ষেত্র", "कुरुक्षेत्र"],
    ["Hastinapura", "হস্তিনাপুর", "हस्तिनापुर"],
    ["Anandpur", "আনন্দপুর", "आनंदपुर"],
    ["Kabir", "কবীর", "कबीर"],
    ["Nanak", "নানক", "नानक"],
    ["Kanhaiya", "কানহাইয়া", "कन्हैया"],
    ["Bodhi", "বোধি", "बोधि"],
    ["charioteer", "সারথি", "सारथी"],
    ["hermitage", "আশ্রম", "आश्रम"],
    ["exile", "বনবাস", "वनवास"],
    ["tapas", "তপস্যা", "तपस्या"],
];

const LANG_COL: Record<string, 1 | 2> = { bn: 1, hi: 2 };
const LANG_NAME: Record<string, string> = { bn: "BENGALI", hi: "HINDI" };

const wordRe = (w: string) => new RegExp(`(^|[^A-Za-z])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z])`, "i");

/** The names (and key words) that appear in these stories, with their spelling in this language. */
export function storyNamesFor(lang: string | null | undefined, storyTexts: readonly string[]): Array<[string, string]> {
    const col = LANG_COL[String(lang ?? "").trim().toLowerCase().split("-")[0]];
    if (!col || storyTexts.length === 0) return [];
    let text = storyTexts.join(" \n ");
    const out: Array<[string, string]> = [];
    const seen = new Set<string>();
    for (const row of STORY_NAME_TABLE) {
        const re = wordRe(row[0]);
        if (!re.test(text)) continue;
        // a longer name already listed covers its parts ("Guru Nanak" ⇒ not "Nanak" again)
        text = text.replace(new RegExp(re.source, "gi"), "$1 ");
        if (seen.has(row[col])) continue;
        seen.add(row[col]);
        out.push([row[0], row[col]]);
    }
    return out;
}

/** Placed right after the checked stories: the spelling list. Empty when nothing applies. */
export function storyNamesLine(lang: string | null | undefined, storyTexts: readonly string[]): string {
    const names = storyNamesFor(lang, storyTexts);
    if (!names.length) return "";
    const code = String(lang ?? "").trim().toLowerCase().split("-")[0];
    return `NAMES IN ${LANG_NAME[code]} — if you tell one of these stories, write these names and words exactly like this: ` +
        names.map(([en, nat]) => `${en} = ${nat}`).join("; ") + ".";
}

/** The last word on stories (recency): short, only the checked facts, names as listed. */
export function storyFinalCheck(lang: string | null | undefined): string {
    const code = String(lang ?? "").trim().toLowerCase().split("-")[0];
    if (!LANG_COL[code]) return "";
    return `IF YOU TELL A STORY IN ${LANG_NAME[code]}: two or three short sentences, only what the checked text says (no new names, objects, events or feelings), every name spelled as in the NAMES list — and only if it truly fits what the person said; otherwise tell none.`;
}
