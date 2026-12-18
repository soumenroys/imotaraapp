// Words are counted per language, and grief is recognised in every language (owner 18 Dec 2026).
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { countWords } from "@/lib/imotara/wordCount";

const ROUTE = fs.readFileSync(path.join(process.cwd(), "src/app/api/chat-reply/route.ts"), "utf8");
// the route's own emotional-signal pattern, read from the source (it is not exported)
const literal = ROUTE.match(/const EMOTIONAL_SIGNAL_RE =\s*\n\s*(\/.*\/iu);/)![1]!;
const EMOTIONAL_SIGNAL_RE = new Function(`return ${literal}`)() as RegExp;

// "my grandmother died last month" — own test text, one per language. The gentle forms ("দিদা চলে গেলেন",
// "आजी गेली", "ଆଈ ଚାଲିଗଲେ" = "went") are NOT keywords on purpose: they also mean "left" ("বাবা অফিসে চলে গেলেন").
// Such messages are long enough to get the full prompt anyway.
const GRIEF: Record<string, string> = {
    "bn": "ভালো না রে। গত মাসে দিদা মারা গেছেন",
    "hi": "ठीक नहीं हूँ यार। पिछले महीने नानी गुज़र गईं",
    "mr": "बरा नाही रे. मागच्या महिन्यात आजीचं निधन झालं",
    "te": "బాలేదు రా. పోయిన నెల మా అమ్మమ్మ చనిపోయింది",
    "pa": "ਠੀਕ ਨਹੀਂ ਯਾਰ। ਪਿਛਲੇ ਮਹੀਨੇ ਨਾਨੀ ਜੀ ਗੁਜ਼ਰ ਗਏ",
    "id": "Kurang baik. Nenekku meninggal bulan lalu",
    "ur": "ٹھیک نہیں ہوں یار۔ پچھلے مہینے نانی کا انتقال ہو گیا",
    "ar": "لست بخير. توفيت جدتي الشهر الماضي",
    "zh": "不太好。上个月我外婆去世了",
    "ja": "あんまり。先月、おばあちゃんが亡くなったんだ",
    "ru": "Не очень. В прошлом месяце умерла бабушка",
    "he": "לא משהו. סבתא שלי נפטרה בחודש שעבר",
    "es": "No muy bien. Mi abuela murió el mes pasado",
    "fr": "Pas trop. Ma grand-mère est morte le mois dernier",
    "de": "Nicht so gut. Meine Oma ist letzten Monat gestorben",
    "pt": "Não muito. Minha avó morreu no mês passado",
    "en": "Not great. My grandmother passed away last month",
    "ta": "நல்லா இல்ல. போன மாசம் பாட்டி இறந்துட்டாங்க",
    "kn": "ಚೆನ್ನಾಗಿಲ್ಲ. ಹೋದ ತಿಂಗಳು ಅಜ್ಜಿ ತೀರಿಕೊಂಡರು",
    "gu": "સારું નથી. ગયા મહિને બા ગુજરી ગયાં",
    "ml": "അത്ര സുഖമില്ല. കഴിഞ്ഞ മാസം അമ്മൂമ്മ മരിച്ചു",
    "or": "ଭଲ ନାହିଁ। ଗଲା ମାସରେ ଆଈଙ୍କ ମୃତ୍ୟୁ ହେଲା"
};
// "how are you?" — must stay a light hello
const GREETING: Record<string, string> = {
    "bn": "কেমন আছিস?",
    "hi": "कैसे हो?",
    "mr": "कसा आहेस?",
    "te": "ఎలా ఉన్నావు?",
    "pa": "ਕੀ ਹਾਲ ਹੈ?",
    "id": "Apa kabar?",
    "ur": "کیسے ہو؟",
    "ar": "كيف حالك؟",
    "zh": "最近怎么样？",
    "ja": "元気？",
    "ru": "Как дела?",
    "he": "מה שלומך?",
    "es": "¿Qué tal?",
    "fr": "Ça va ?",
    "de": "Wie geht's?",
    "pt": "Tudo bem?",
    "en": "Hey, how are you?",
    "ta": "எப்படி இருக்க?",
    "kn": "ಹೇಗಿದ್ದೀಯ?",
    "gu": "કેમ છે?",
    "ml": "സുഖമാണോ?",
    "or": "କେମିତି ଅଛୁ?"
};

describe("countWords", () => {
    it("languages written with spaces: EXACTLY the old count (nothing changes for them)", () => {
        for (const t of [...Object.values(GRIEF), ...Object.values(GREETING)].filter((x) => !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(x)))
            expect(countWords(t), t).toBe(t.trim().split(/\s+/).filter(Boolean).length);
    });
    it("Chinese and Japanese: real words, not 1 per sentence", () => {
        expect(countWords("总觉得应该多去看看她的。现在做什么都静不下心")).toBeGreaterThan(5);
        expect(countWords("もっと会いに行けばよかったって思っちゃう。何にも集中できない")).toBeGreaterThan(5);
        // a hello is still a hello
        for (const t of ["你好", "最近怎么样？", "元気？", "こんにちは"]) expect(countWords(t), t).toBeLessThanOrEqual(5);
    });
    it("empty is 0", () => {
        expect(countWords("")).toBe(0);
        expect(countWords("   ")).toBe(0);
    });
    it("the route counts with it", () => {
        expect(ROUTE).toMatch(/const lastUserWordCount = countWords\(lastUserMsg\);/);
        expect(ROUTE).not.toMatch(/lastUserMsg\.trim\(\)\.split\(\/\\s\+\/\)/);
    });
});

describe("a death in the family is an emotional message, in every language", () => {
    it.each(Object.entries(GRIEF))("%s", (lang, text) => {
        expect(EMOTIONAL_SIGNAL_RE.test(text), `${lang}: ${text}`).toBe(true);
    });
    it.each(Object.entries(GREETING))("but '%s' hello is not", (lang, text) => {
        expect(EMOTIONAL_SIGNAL_RE.test(text), `${lang}: ${text}`).toBe(false);
    });
});
