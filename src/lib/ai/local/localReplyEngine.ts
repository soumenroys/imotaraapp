import {
    BN_SAD_REGEX,
    EN_LANG_HINT_REGEX,
    HI_STRESS_REGEX,
    ROMAN_BN_LANG_HINT_REGEX,
    ROMAN_HI_LANG_HINT_REGEX,
    ROMAN_TA_LANG_HINT_REGEX,
    ROMAN_TE_LANG_HINT_REGEX,
    TA_SAD_REGEX,
    TA_STRESS_REGEX,
    TE_SAD_REGEX,
    TE_STRESS_REGEX,
    TE_ANGER_REGEX,
} from "@/lib/emotion/keywordMaps";
import { detectAdultContent, buildAdultSafetyRefusal } from "@/lib/safety/adultContentGuard";
import { buildNativeWisdom } from "@/lib/ai/local/nativeWisdomEngine";
import { getCulturalEmotionWord } from "@/lib/ai/cultural/culturalEmotionVocab";

type LocalResponseTone =
    | "calm"
    | "supportive"
    | "practical"
    | "coach"
    | "gentle-humor"
    | "direct";

type LocalLanguage =
    | "en"
    | "hi"
    | "mr"
    | "bn"
    | "ta"
    | "te"
    | "gu"
    | "pa"
    | "kn"
    | "ml"
    | "or"
    | "ur"
    | "zh"
    | "es"
    | "ar"
    | "fr"
    | "pt"
    | "ru"
    | "id"
    | "de"
    | "he"
    | "ja";

type LocalReplyBankLanguage = "en" | "hi" | "mr" | "bn" | "ta" | "te" | "gu" | "pa" | "kn" | "ml" | "or" | "ur" | "zh" | "es" | "ar" | "fr" | "pt" | "ru" | "id" | "de" | "he" | "ja";

type ToneContext = {
    companion?: {
        name?: string;
        relationship?: string;
        tone?: LocalResponseTone;
        gender?: string;   // "female" | "male" | "nonbinary" | "prefer_not" | "other"
        ageRange?: string; // "under_13" | "13_17" | ... | "65_plus" | "prefer_not"
    };
    userName?: string;  // user's display name for occasional personal address
    userAge?: string;   // e.g. "under_13", "13_17", "65_plus"
    userGender?: string; // "female" | "male" | "nonbinary" | "prefer_not" | "other"
    sessionTurn?: number;            // #9: per-turn seed offset for variety
    preferredResponseStyle?: string; // #16: "comfort"|"reflect"|"motivate"|"advise"
};

type LocalRecentContext = {
    recentUserTexts?: string[];
    recentAssistantTexts?: string[]; // #7: for follow-up reference
    lastDetectedLanguage?: string;   // #12: language smoothing hint
    emotionMemory?: string;          // #2: compact emotion history summary for empathy calibration
    preferredLang?: string;          // user's stored language preference — fallback when detection is ambiguous
};

export type LocalReplyResult = {
    message: string;
    reflectionSeed?: {
        intent: "reflect" | "clarify" | "reframe";
        title?: string;
        prompt: string;
    };
};

function hash32(input: string): number {
    // FNV-1a 32-bit
    let h = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
        h ^= input.charCodeAt(i);
        h = (h * 0x01000193) >>> 0;
    }
    return h >>> 0;
}

function pick<T>(arr: T[], seed: number) {
    return arr[seed % arr.length];
}

// Picks from arr, preferring items not already visible in recent assistant messages.
// Falls back to full pool if everything has been seen recently.
function pickAvoidingRecent<T extends string>(arr: T[], seed: number, recentAssistant: string[]): T {
    const recentText = recentAssistant.join(" ");
    const fresh = arr.filter(a => !recentText.includes(a));
    const pool = fresh.length > 0 ? fresh : arr;
    return pool[seed % pool.length];
}

function dedupeAdjacentSentences(text: string): string {
    const parts = text
        .split(/(?<=[.!?।])\s+/)
        .map((part) => part.trim())
        .filter(Boolean);

    const deduped: string[] = [];
    for (const part of parts) {
        const normalized = part.toLowerCase();
        const prev = deduped[deduped.length - 1]?.toLowerCase();
        if (normalized !== prev) {
            deduped.push(part);
        }
    }

    return deduped.join(" ").trim();
}

function toReplyBankLanguage(language: LocalLanguage): LocalReplyBankLanguage {
    return language; // All 20 languages now have dedicated template banks
}

function countMatches(text: string, regex: RegExp): number {
    const matches = text.match(regex);
    return matches ? matches.length : 0;
}

function buildRecentSignature(recentContext?: LocalRecentContext): string {
    const recent = (recentContext?.recentUserTexts ?? [])
        .map((t) => String(t || "").trim().toLowerCase())
        .filter(Boolean)
        .slice(-2);

    return recent.join(" || ");
}

function hasRecentEmotionalSignal(recentContext?: LocalRecentContext): boolean {
    const recent = (recentContext?.recentUserTexts ?? [])
        .map((t) => String(t || "").trim())
        .filter(Boolean)
        .slice(-3);

    if (recent.length === 0) return false;

    return recent.some((text) => {
        const lang = detectLanguage(text, recentContext);
        return detectSignal(text, lang) !== "okay";
    });
}

function detectLanguage(text: string, recentContext?: LocalRecentContext): LocalLanguage {
    const raw = text || "";
    const t = raw.toLowerCase();

    if (/[\u0980-\u09ff]/.test(raw)) return "bn";
    // #11: Marathi uses Devanagari — check for Marathi-unique romanized keywords first
    const mrScore = countMatches(t, /\b(mala|majhya|aahe|naahi|karu|kasa|kiti|aaj|khup|baru|nahi ka|kay karu|kay zala|kaay zhala|ho ka|ahes ka|baru nahi|majha|mazha|tuzha|tyacha|ticha|aahet|nasto|naste|aamhi|apan|bara|thaklo|dukh zala|mann jad)\b/g);
    if (mrScore >= 2) return "mr";
    if (/[\u0900-\u097f]/.test(raw)) return "hi";
    if (/[\u0B80-\u0BFF]/.test(raw)) return "ta";
    if (/[\u0C00-\u0C7F]/.test(raw)) return "te";
    if (/[\u0A80-\u0AFF]/.test(raw)) return "gu";
    if (/[\u0A00-\u0A7F]/.test(raw)) return "pa";
    if (/[\u0C80-\u0CFF]/.test(raw)) return "kn";
    if (/[\u0D00-\u0D7F]/.test(raw)) return "ml";
    if (/[\u0B00-\u0B7F]/.test(raw)) return "or";
    // Urdu-specific chars (ں پ چ ڈ ٹ گ ک ے ۓ) before generic Arabic block to avoid misclassification
    if (/[\u067E\u0686\u0688\u0691\u0679\u06AF\u06A9\u06BA\u06D2\u06D3]/.test(raw)) return "ur";
    if (/[\u05D0-\u05EA]/.test(raw)) return "he";            // Hebrew letters (before Arabic block)
    if (/[\u0600-\u06FF]/.test(raw)) return "ar";            // Arabic script
    if (/[\u3040-\u30FF]/.test(raw)) return "ja";            // Japanese Hiragana + Katakana (before CJK)
    if (/[\u4E00-\u9FFF\u3400-\u4DBF\uF900-\uFAFF]/.test(raw)) return "zh"; // CJK / Chinese
    if (/[\u0400-\u04FF]/.test(raw)) return "ru";            // Cyrillic / Russian

    const sharedBn = ROMAN_BN_LANG_HINT_REGEX.test(t) ? 2 : 0;
    const sharedHi = ROMAN_HI_LANG_HINT_REGEX.test(t) ? 2 : 0;
    const sharedTa = ROMAN_TA_LANG_HINT_REGEX.test(t) ? 2 : 0;
    const sharedTe = ROMAN_TE_LANG_HINT_REGEX.test(t) ? 2 : 0;
    const sharedEn = EN_LANG_HINT_REGEX.test(t) ? 1 : 0;

    const bnScore =
        sharedBn +
        countMatches(
            t,
            /\b(ami|amar|amake|tumi|tomar|amaro|mon|khub|bhalo|valo|kharap|onek|lagche|lagchhe|korbo|korchi|korcho|korchho|ki|ki korbo|ki khabo|ki korcho|ki korchho|ekhon|ekhono|achhi|achi|nao|nei|valo na|bhalo na|mon ta)\b/g
        ) +
        countMatches(
            t,
            /\b(ki korcho ekhon|ki korchho ekhon|amar mon kharap|mon kharap lagche|valo nei|bhalo nei)\b/g
        );

    const hiScore =
        sharedHi +
        countMatches(
            t,
            /\b(mera|meri|mujhe|mujhse|main|mai|hum|tum|kya|kyu|kyon|nahi|nahin|acha|accha|thik|theek|bahut|zyada|yar|yaar|karu|karoon|kaise|dimag|dil|mera dil|mujhe lag raha|ho raha hai)\b/g
        ) +
        countMatches(
            t,
            /\b(kya karu|kya karoon|mujhe tension|bahut tension|kaise karu|kaise karoon)\b/g
        );

    const taScore = sharedTa;
    const teScore = sharedTe;

    if (bnScore >= 2 && bnScore > hiScore && bnScore > taScore && bnScore > teScore) return "bn";
    if (hiScore >= 2 && hiScore > bnScore && hiScore > taScore && hiScore > teScore) return "hi";
    if (taScore >= 2 && taScore > bnScore && taScore > hiScore && taScore >= teScore) return "ta";
    if (teScore >= 2 && teScore > bnScore && teScore > hiScore && teScore >= taScore) return "te";

    if (bnScore >= 2) return "bn";
    if (hiScore >= 2) return "hi";
    if (taScore >= 2) return "ta";
    if (teScore >= 2) return "te";
    // Score distinctive keywords for es/fr/pt/id/de before falling back to English
    const _esKw = (t.match(/\b(estoy|siento|tengo|tiene|pero|cuando|siempre|trabajo|familia|amor|vida|muy|algo|eso|esto|hola|quiero|ahora|todo)\b/g) ?? []).length;
    const _frKw = (t.match(/\b(suis|mon|mes|avec|dans|mais|travail|famille|merci|comment|toujours|jamais|encore|rien|moi|toi|tres|bon|triste)\b/g) ?? []).length;
    const _ptKw = (t.match(/\b(estou|tenho|muito|sempre|tudo|mas|quero|obrigado|porque|agora|aqui|voce|tambem)\b/g) ?? []).length;
    const _idKw = (t.match(/\b(aku|kamu|tidak|sudah|masih|dengan|untuk|karena|kalau|tapi|juga|sangat|baik|buruk|sedih|kerja|keluarga|cinta|hidup|bisa|mau|ingin)\b/g) ?? []).length;
    const _deKw = (t.match(/\b(ich|nicht|sehr|aber|auch|noch|schon|doch|mein|mir|wir|schlecht|arbeit|leben|warum|immer|alles|nichts|danke|bitte)\b/g) ?? []).length;
    const _latinMax = Math.max(_esKw, _frKw, _ptKw, _idKw, _deKw);
    if (_latinMax >= 2) {
        if (_esKw === _latinMax) return "es";
        if (_frKw === _latinMax) return "fr";
        if (_ptKw === _latinMax) return "pt";
        if (_idKw === _latinMax) return "id";
        if (_deKw === _latinMax) return "de";
    }
    if (sharedEn > 0) return "en";

    const recentTexts = recentContext?.recentUserTexts ?? [];
    for (let i = recentTexts.length - 1; i >= 0; i -= 1) {
        const prev = (recentTexts[i] || "").trim();
        if (!prev) continue;

        const prevLower = prev.toLowerCase();

        if (/[\u0980-\u09ff]/.test(prev) || ROMAN_BN_LANG_HINT_REGEX.test(prevLower)) {
            return "bn";
        }
        if (/[\u0900-\u097f]/.test(prev) || ROMAN_HI_LANG_HINT_REGEX.test(prevLower)) {
            return "hi";
        }
        if (ROMAN_TA_LANG_HINT_REGEX.test(prevLower)) {
            return "ta";
        }
        if (ROMAN_TE_LANG_HINT_REGEX.test(prevLower)) {
            return "te";
        }
    }

    // #12: Use the explicit last-detected language hint as final fallback before defaulting to English.
    // This prevents jarring language switches when the user sends a short/ambiguous message mid-session.
    const hintLang = recentContext?.lastDetectedLanguage;
    if (hintLang && hintLang !== "en") {
        return hintLang as LocalLanguage;
    }

    // Use the user's stored preferred language as a last resort before defaulting to English.
    // Helps when the user sends a short/ambiguous romanized message at the start of a session.
    const prefLang = recentContext?.preferredLang;
    if (prefLang && prefLang !== "en") {
        return prefLang as LocalLanguage;
    }

    return "en";
}

// #5: Detect indirect / hedging / deflection expressions that mask emotional distress.
// Returns the underlying signal when the surface text looks "fine" but isn't.
function detectIndirectSignal(text: string): "sad" | "anxious" | "angry" | "tired" | null {
    const t = (text || "").toLowerCase().trim();

    // English — Deflection & minimization → likely sad/suppressed
    if (/\b(i'?m fine|it'?s fine|i'?m okay|i'?m ok|whatever|doesn'?t matter|never mind|forget it|it is what it is|it'?s nothing|not a big deal|i don'?t know|don'?t even know|can'?t explain|hard to explain)\b/.test(t)) return "sad";
    // English — Resignation / hopelessness
    if (/\b(i give up|can'?t anymore|can't do this|too much|i'?m done|so over it|sick of (this|everything)|nothing (matters|helps|works))\b/.test(t)) return "sad";
    // English — Overwhelm → anxious
    if (/\b(i don'?t know what to do|don'?t know where to start|all at once|can'?t keep up|spinning|head (is|feels) full|too many (things|thoughts))\b/.test(t)) return "anxious";
    // English — Suppressed anger
    if (/\b(so annoying|why (does|do|is) (this|everything|everyone|he|she|they)|seriously\?|unbelievable|i can'?t believe|ridiculous)\b/.test(t)) return "angry";
    // English — Physical exhaustion
    if (/\b(just tired|so tired|exhausted (of|by)|drained|running on empty|no energy|wiped)\b/.test(t)) return "tired";

    // Hindi / Roman Indic — deflection
    if (/\b(theek hoon|sab theek|kuch nahi|chhodo|chod do|bas yahi|jo bhi ho|kya farak|koi baat nahi|nahi pata|samajh nahi)\b/.test(t)) return "sad";
    // Hindi — resignation
    if (/\b(haar gaya|haar gayi|thak gaya|thak gayi|chalta hai|kuch nahi hoga|sab bekaar)\b/.test(t)) return "sad";
    // Marathi — exhaustion/deflection
    if (/\b(thaklo|thakle|khup thaklo|kaay karau|nako vatato|aaik nahi|mann nahi|sod de|soDun de)\b/.test(t)) return "tired";

    // Bengali Roman — deflection
    if (/\b(ami thik achi|kichhu na|chharo|jaak|thak gechhi|ki hobe|ki dorkaar|bujhte parchi na)\b/.test(t)) return "sad";

    // Spanish — deflection
    if (/\b(estoy bien|no es nada|da igual|no importa|qué más da|no sé|imposible explicar|me rindo|ya fue)\b/.test(t)) return "sad";
    if (/\b(no sé qué hacer|demasiado|estoy harto|estoy harta)\b/.test(t)) return "anxious";

    // French — deflection
    if (/\b(je vais bien|c'?est rien|peu importe|laisse tomber|tant pis|j'?en sais rien|je m'?en fous|à quoi bon)\b/.test(t)) return "sad";
    if (/\b(j'?abandonne|c'?est trop|je suis épuisé)\b/.test(t)) return "tired";

    // Portuguese — deflection
    if (/\b(tô bem|estou bem|não é nada|tanto faz|deixa pra lá|não sei|desisti|é demais)\b/.test(t)) return "sad";

    // Russian — deflection
    if (/\b(я в порядке|всё нормально|ладно|неважно|забудь|не знаю|сдался|сдалась|слишком много)\b/.test(t)) return "sad";
    if (/\b(я устал|я устала|нет сил|больше не могу)\b/.test(t)) return "tired";

    // Indonesian — deflection
    if (/\b(aku baik|gak apa-apa|gak papa|biarin|terserah|nggak tau|udah menyerah|terlalu banyak)\b/.test(t)) return "sad";
    if (/\b(aku lelah|capek banget|udah gak kuat)\b/.test(t)) return "tired";

    // Arabic / Urdu — native script deflection
    if (/(أنا بخير|لا شيء|مهما|لا يهم|اتركني|لا أعرف|استسلمت)/.test(text)) return "sad";
    if (/(أنا متعب|أنا متعبة|لا طاقة لي)/.test(text)) return "tired";
    // Urdu Nastaliq
    if (/(میں ٹھیک ہوں|کچھ نہیں|جانے دو|پتہ نہیں|ہار گیا|ہار گئی)/.test(text)) return "sad";

    // Chinese — deflection
    if (/(我很好|没什么|算了|无所谓|不知道|随便|放弃了|太多了)/.test(text)) return "sad";
    if (/(太累了|没劲|撑不住了|不想动)/.test(text)) return "tired";

    return null;
}

// #6: Detect whether the user is venting vs. actively seeking advice.
function detectIntent(text: string): "venting" | "advice-seeking" | "neutral" {
    const t = (text || "").toLowerCase().trim();

    // Explicit advice signals (language-agnostic: ends with ?)
    if (/\?$/.test(t)) return "advice-seeking";
    // English advice keywords
    if (/\b(what should (i|we)|how (do|can|should) i|can you help|any advice|any tips|what do i do|what would you|suggest|recommend|what'?s the best|how to deal|tell me (what|how))\b/.test(t)) return "advice-seeking";
    // Hindi / Roman advice
    if (/\b(kya karna chahiye|kya karun|kaise karun|koi advice|koi tips|mujhe batao|kya sahi rahega|kaise deal karoon)\b/.test(t)) return "advice-seeking";
    // Spanish advice
    if (/\b(qué debo hacer|qué hago|cómo puedo|me ayudas|algún consejo|qué recomiendas)\b/.test(t)) return "advice-seeking";
    // French advice
    if (/\b(que dois-je faire|comment puis-je|tu peux m'aider|des conseils|qu'est-ce que tu recommandes)\b/.test(t)) return "advice-seeking";
    // Portuguese advice
    if (/\b(o que devo fazer|como posso|pode me ajudar|algum conselho|o que você recomenda)\b/.test(t)) return "advice-seeking";
    // Indonesian advice
    if (/\b(apa yang harus aku lakukan|bagaimana caranya|bisa bantu|ada saran|apa yang kamu sarankan)\b/.test(t)) return "advice-seeking";

    // English venting
    if (/\b(just (want to|wanted to|needed to) (say|vent|share|talk)|not looking for advice|just (listen|listening)|feel like telling|had to tell someone|couldn'?t hold it|ugh|argh|so frustrated|so upset|so sad|i hate this|i hate (it|when)|can'?t (take|stand|handle) (this|it|anymore))\b/.test(t)) return "venting";
    // Hindi / Roman venting
    if (/\b(bas suno|sirf suno|sunna tha|vent karna tha|kisi ko batana tha|advice nahi chahiye|dil halka karna|baat karni thi)\b/.test(t)) return "venting";
    // Bengali Roman venting
    if (/\b(shudhu shono|kothaa boltey cheyechhi|mon halka kortey cheyechhi|upodesh dorkar na|keno je)\b/.test(t)) return "venting";
    // Spanish venting
    if (/\b(solo quiero hablar|solo escúchame|necesitaba decirlo|no busco consejos|tenía que contárselo a alguien|qué asco|odio esto|no aguanto más)\b/.test(t)) return "venting";
    // French venting
    if (/\b(j'?avais juste besoin de parler|je voulais juste dire|écoute-moi|pas de conseils|j'?en pouvais plus|je déteste ça|trop c'?est trop)\b/.test(t)) return "venting";
    // Portuguese venting
    if (/\b(só quero falar|só me ouve|precisava contar|não quero conselhos|tava guardando isso|odeio isso|não aguento mais)\b/.test(t)) return "venting";
    // Russian venting
    if (/\b(просто хочу поговорить|просто послушай|мне нужно было сказать|не ищу советов|держал внутри|ненавижу это|больше не могу)\b/.test(t)) return "venting";
    // Indonesian venting
    if (/\b(mau cerita aja|cuma mau ngomong|gak butuh saran|pendam sendiri|benci ini|udah gak tahan)\b/.test(t)) return "venting";
    // Arabic / Urdu / Chinese native-script venting
    if (/(أريد فقط أن أتحدث|فقط اسمعني|لا أريد نصيحة|كنت أحتفظ بهذا)/.test(text)) return "venting";
    if (/(صرف سننا ہے|بس دل کا بوجھ اتارنا تھا|کوئی مشورہ نہیں چاہیے)/.test(text)) return "venting";
    if (/(只想说说|只是想倾诉|你就听着|不需要建议|忍了很久了|烦死了|受不了了)/.test(text)) return "venting";

    return "neutral";
}

// #10: Detect the broad topic context of the message for contextual replies.
function detectTopic(text: string, recentTexts: string[] = []): "work" | "relationship" | "health" | "existential" | "general" {
    const combined = ([text, ...recentTexts].join(" ") || "").toLowerCase();

    // Work — English + multilingual keywords
    if (/\b(work|job|boss|office|deadline|project|meeting|colleague|team|interview|career|study|exam|college|school|client|manager|promotion|salary|assignment)\b/.test(combined)) return "work";
    // Hindi/Marathi/Bengali romanized work
    if (/\b(kaam|naukri|boss|daftar|deadline|interview|padhai|exam|school|college|salary|office|promotion)\b/.test(combined)) return "work";
    // Spanish work
    if (/\b(trabajo|jefe|oficina|reunión|entrevista|carrera|estudio|examen|colegio|salario|proyecto|cliente)\b/.test(combined)) return "work";
    // French work
    if (/\b(travail|patron|bureau|réunion|entretien|carrière|études|examen|école|salaire|projet|client)\b/.test(combined)) return "work";
    // Portuguese work
    if (/\b(trabalho|chefe|escritório|reunião|entrevista|carreira|estudo|exame|escola|salário|projeto|cliente)\b/.test(combined)) return "work";
    // Russian work
    if (/\b(работа|начальник|офис|дедлайн|собеседование|карьера|учёба|экзамен|школа|зарплата|проект)\b/.test(combined)) return "work";
    // Indonesian work
    if (/\b(kerja|bos|kantor|deadline|wawancara|karir|belajar|ujian|sekolah|gaji|proyek|klien)\b/.test(combined)) return "work";
    // Chinese/Japanese work native script
    if (/(工作|老板|公司|截止|面试|职业|学习|考试|学校|工资|项目|客户|上班|同事)/.test(combined)) return "work";
    if (/(仕事|上司|会社|締め切り|面接|キャリア|勉強|試験|学校|給料|プロジェクト)/.test(combined)) return "work";
    // Arabic work
    if (/(عمل|رئيس|مكتب|موعد نهائي|مقابلة عمل|مسيرة مهنية|دراسة|امتحان|مدرسة|راتب)/.test(combined)) return "work";

    // Relationship — English
    if (/\b(friend|family|mom|dad|mother|father|partner|boyfriend|girlfriend|relationship|love|marriage|divorce|breakup|fight|argument|toxic|miss (you|him|her|them)|alone|lonely)\b/.test(combined)) return "relationship";
    // Hindi/Roman Indic relationship
    if (/\b(dost|yaar|maa|papa|boyfriend|girlfriend|rishta|pyaar|shaadi|talaak|breakup|jhagda|akela|yaad aa raha)\b/.test(combined)) return "relationship";
    // Spanish relationship
    if (/\b(amigo|familia|mamá|papá|novio|novia|relación|amor|matrimonio|divorcio|ruptura|pelea|soledad)\b/.test(combined)) return "relationship";
    // French relationship
    if (/\b(ami|famille|maman|papa|petit ami|petite amie|relation|amour|mariage|divorce|rupture|dispute|solitude)\b/.test(combined)) return "relationship";
    // Portuguese relationship
    if (/\b(amigo|família|mãe|pai|namorado|namorada|relacionamento|amor|casamento|divórcio|término|briga|solidão)\b/.test(combined)) return "relationship";
    // Russian relationship
    if (/\b(друг|семья|мама|папа|парень|девушка|отношения|любовь|брак|развод|расставание|ссора|одинокий)\b/.test(combined)) return "relationship";
    // Indonesian relationship
    if (/\b(teman|keluarga|ibu|ayah|pacar|hubungan|cinta|pernikahan|cerai|putus|pertengkaran|kesepian)\b/.test(combined)) return "relationship";
    // Chinese/Japanese relationship native
    if (/(朋友|家人|妈妈|爸爸|男友|女友|关系|爱情|婚姻|离婚|分手|争吵|孤独|想念)/.test(combined)) return "relationship";
    if (/(友達|家族|お母さん|お父さん|彼氏|彼女|関係|愛情|結婚|離婚|別れ|喧嘩|孤独)/.test(combined)) return "relationship";
    // Arabic relationship
    if (/(صديق|عائلة|أم|أب|حبيب|حبيبة|علاقة|حب|زواج|طلاق|انفصال|خلاف|وحيد)/.test(combined)) return "relationship";

    // Health — English
    if (/\b(sick|pain|health|doctor|medicine|hospital|sleep|insomnia|eat|appetite|headache|migraine|tired|body|anxiety|depression|mental health|therapy|therapist|panic attack)\b/.test(combined)) return "health";
    // Hindi/Roman health
    if (/\b(bimaar|dard|doctor|dawai|hospital|neend|bhookh|sir dard|mental health|therapy|panic)\b/.test(combined)) return "health";
    // Spanish health
    if (/\b(enfermo|dolor|salud|médico|medicina|hospital|sueño|insomnio|apetito|depresión|ansiedad|terapia)\b/.test(combined)) return "health";
    // French health
    if (/\b(malade|douleur|santé|médecin|médicament|hôpital|sommeil|insomnie|appétit|dépression|anxiété|thérapie)\b/.test(combined)) return "health";
    // Portuguese health
    if (/\b(doente|dor|saúde|médico|remédio|hospital|sono|insônia|apetite|depressão|ansiedade|terapia)\b/.test(combined)) return "health";
    // Russian health
    if (/\b(болен|больна|боль|здоровье|врач|лекарство|больница|сон|аппетит|депрессия|тревога|терапия)\b/.test(combined)) return "health";
    // Indonesian health
    if (/\b(sakit|nyeri|kesehatan|dokter|obat|rumah sakit|tidur|insomnia|nafsu makan|depresi|kecemasan|terapi)\b/.test(combined)) return "health";
    // Chinese/Japanese health native
    if (/(生病|疼痛|健康|医生|药|医院|睡眠|失眠|食欲|抑郁|焦虑|治疗|身体)/.test(combined)) return "health";
    if (/(病気|痛み|健康|医者|薬|病院|睡眠|不眠|食欲|うつ|不安|療法)/.test(combined)) return "health";
    // Arabic health
    if (/(مريض|مريضة|ألم|صحة|طبيب|دواء|مستشفى|نوم|أرق|شهية|اكتئاب|قلق|علاج)/.test(combined)) return "health";

    // Existential — English
    if (/\b(life|meaning|purpose|why (am i|do i|does it)|exist|worth it|future|hope|everything|nothing matters|pointless|empty|lost|who am i|identity|direction)\b/.test(combined)) return "existential";
    // Hindi/Roman existential
    if (/\b(zindagi|matlab|purpose|kyun hoon|exist|future|umeed|kuch nahi|bekaar|khoya|kaun hoon|direction)\b/.test(combined)) return "existential";
    // Spanish existential
    if (/\b(vida|sentido|propósito|por qué existo|futuro|esperanza|nada importa|sin sentido|vacío|perdido|quién soy)\b/.test(combined)) return "existential";
    // French existential
    if (/\b(vie|sens|but|pourquoi j'existe|avenir|espoir|rien n'a de sens|vide|perdu|qui suis-je|identité)\b/.test(combined)) return "existential";
    // Portuguese existential
    if (/\b(vida|sentido|propósito|por que existo|futuro|esperança|nada importa|vazio|perdido|quem sou)\b/.test(combined)) return "existential";
    // Russian existential
    if (/\b(жизнь|смысл|цель|зачем живу|будущее|надежда|ничего не важно|пустота|потерян|кто я)\b/.test(combined)) return "existential";
    // Indonesian existential
    if (/\b(hidup|makna|tujuan|kenapa aku ada|masa depan|harapan|tidak ada artinya|hampa|tersesat|siapa aku)\b/.test(combined)) return "existential";
    // Chinese/Japanese existential native
    if (/(人生|意义|目的|为什么活着|未来|希望|什么都没意义|空虚|迷失|我是谁|身份)/.test(combined)) return "existential";
    if (/(人生|意味|目的|なぜ生きる|未来|希望|何も意味がない|虚ろ|迷子|自分が誰)/.test(combined)) return "existential";
    // Arabic existential
    if (/(الحياة|المعنى|الهدف|لماذا أوجد|المستقبل|الأمل|لا شيء يهم|فراغ|ضائع|من أنا)/.test(combined)) return "existential";

    return "general";
}

// Detect the dominant emotional signal across a set of recent user messages.
// Used to identify emotional arcs (persisting, shifting) in long conversations.
function detectDominantSignalInHistory(recentTexts: string[]): "sad" | "anxious" | "angry" | "tired" | null {
    if (!recentTexts.length) return null;
    const counts = { sad: 0, anxious: 0, angry: 0, tired: 0 };
    for (const text of recentTexts) {
        const t = (text || "").toLowerCase();
        if (/(sad|down|depressed|hopeless|cry|hurt|painful|dukhi|udaas|kharap|dukkho|koshto|triste|حزين|грустно|sedih)/.test(t)) counts.sad++;
        else if (/(anxious|worried|panic|overwhelm|stress|pressure|tension|ghabra|chinta|anxious|ansiedad|قلق|тревога|cemas)/.test(t)) counts.anxious++;
        else if (/(angry|mad|furious|irritated|annoyed|frustrated|gussa|raag|enojado|غاضب|злой|marah)/.test(t)) counts.angry++;
        else if (/(tired|exhausted|drained|no energy|thak|klanto|thaklo|cansado|متعب|устал|lelah)/.test(t)) counts.tired++;
    }
    const max = Math.max(...Object.values(counts));
    if (max === 0) return null;
    return (Object.entries(counts).find(([, v]) => v === max)?.[0] ?? null) as "sad" | "anxious" | "angry" | "tired" | null;
}

// Count how many times a topic keyword appears across recent user texts.
function countTopicRecurrence(topic: string, recentTexts: string[]): number {
    if (!topic || !recentTexts.length) return 0;
    const t = topic.toLowerCase();
    return recentTexts.filter(msg => (msg || "").toLowerCase().includes(t)).length;
}

// #8: Detect when the user is correcting a previous misread.
function detectCorrection(text: string): boolean {
    const t = (text || "").toLowerCase();
    return /\b(no[,.]?\s+(that|you|i|not|it)|you misunderstood|i didn'?t mean|not what i meant|that'?s not (it|what|right)|wrong|actually|i meant|what i (said|meant) was|let me rephrase|to clarify)\b/.test(t);
}

// #7: Extract a salient named topic from recent messages for follow-up reference.
function extractKeyTopic(recentTexts: string[]): string | null {
    const joined = (recentTexts || []).join(" ").toLowerCase();
    // English + multilingual keywords — relationship/work/health anchors
    const match = joined.match(/\b(mom|dad|mother|father|partner|boyfriend|girlfriend|friend|brother|sister|wife|husband|work|boss|job|exam|interview|school|college|health|sleep|breakup|divorce|maa|papa|bhai|behen|dost|yaar|naukri|kaam|pariksha|school|shaadi|talaak|rishta|amigo|jefe|trabajo|novio|novia|examen|mama|ami|tumi|baba|kakima|bondhu|kaaj|pariksha|travail|patron|ami|examen|trabalho|chefe|namorado|namorada|saúde|sono|работа|начальник|друг|здоровье|сон|друзья|kerja|bos|teman|kesehatan|tidur|pacar)\b/);
    if (match) return match[0];
    // Non-Latin script anchors — relationship terms
    const nativeMatch = joined.match(/(妈妈|爸爸|朋友|男友|女友|工作|老板|考试|健康|睡眠|мама|папа|друг|работа|健康|お母さん|お父さん|友達|仕事|試験|أم|أب|صديق|حبيب|عمل|امتحان|ما|با|دوست|کام)/);
    return nativeMatch?.[0] ?? null;
}

function detectSignal(text: string, lang: LocalLanguage): "sad" | "anxious" | "angry" | "tired" | "okay" {
    const raw = text || "";
    const t = raw.toLowerCase();

    if (BN_SAD_REGEX.test(raw) || TA_SAD_REGEX.test(raw)) return "sad";
    if (
        HI_STRESS_REGEX.test(raw) ||
        TA_STRESS_REGEX.test(raw) ||
        /\b(tension|stress|stressed|overwhelm|overwhelmed|pressure)\b/i.test(raw)
    ) {
        return "anxious";
    }

    // #11: Marathi signals
    if (lang === "mr") {
        if (/(sad|down|depressed|hopeless|cry|dukh|udaas|radu|mann jad|baru nahi|nako vatata)/.test(t)) return "sad";
        if (/(anxious|worried|panic|overwhelm|stress|tension|chinta|ghabra|bhiti|dara|pressure)/.test(t)) return "anxious";
        if (/(angry|mad|furious|irritated|annoyed|rag|chidchid|kopavla|ras)/.test(t)) return "angry";
        if (/(tired|exhausted|drained|thaklo|thakle|shakti nahi|kami pado)/.test(t)) return "tired";
        return "okay";
    }

    if (lang === "hi") {
        if (/(sad|down|depressed|hopeless|cry|udaas|udas|dukhi|bura lag|rona|ro raha|ro rahi)/.test(t)) return "sad";
        if (/(anxious|worried|panic|overwhelm|stress|tension|ghabra|pareshan|pressure|bojh)/.test(t)) return "anxious";
        if (/(angry|mad|furious|irritated|annoyed|gussa|gussa aa raha|chidh|chidha)/.test(t)) return "angry";
        if (/(tired|exhausted|drained|sleepy|burnt|thak|thaka|thaki|thak gaya|thak gayi)/.test(t)) return "tired";
        return "okay";
    }

    if (lang === "bn") {
        if (/(sad|down|depressed|hopeless|cry|mon kharap|kharap lagche|dukho|dukkho|kosto|koshto|kanna|valo nei|bhalo nei)/.test(t)) return "sad";
        if (/(anxious|worried|panic|overwhelm|stress|chinta|tension|chap|pressure|bhoy|voy|ghabra)/.test(t)) return "anxious";
        if (/(angry|mad|furious|irritated|annoyed|rag|rosh|khub rag|raeg)/.test(t)) return "angry";
        if (/(tired|exhausted|drained|sleepy|burnt|klanto|ghum pachche|shokti nei)/.test(t)) return "tired";
        return "okay";
    }

    if (lang === "ta") {
        if (TA_SAD_REGEX.test(raw) || /(sogama|kashtama|kastama|manasu sari illa|manasu seriya illa)/.test(t)) return "sad";
        if (TA_STRESS_REGEX.test(raw) || /(pressure|stress|tension|bayama|manasu romba odudhu)/.test(t)) return "anxious";
        if (/(kovam|erichal|frustrating|annoyed|irritated)/.test(t)) return "angry";
        if (/(tired|drained|burnt|sorvu|saerndhu tiredness|romba tired)/.test(t)) return "tired";
        return "okay";
    }

    if (lang === "te") {
        // Telugu script as well as romanised, the way the Tamil branch does it.
        // Romanised-only meant a Telugu speaker writing Telugu got nothing.
        if (TE_SAD_REGEX.test(raw) || /(kashtam|baadha|bharam|chaala bhaaranga|edustunna|baadha ga undi)/.test(t)) return "sad";
        if (TE_STRESS_REGEX.test(raw) || /(pressure|stress|tension|bayam|bhayam|chaala pressure|manasu veganga)/.test(t)) return "anxious";
        if (TE_ANGER_REGEX.test(raw) || /(kopam|frustrating|annoyed|irritated|mad)/.test(t)) return "angry";
        if (/(tired|drained|burnt|alasata|chaala tired|aayasam)/.test(t)) return "tired";
        return "okay";
    }

    if (lang === "gu") {
        if (/(sad|down|depressed|hopeless|cry|dukh|udaas|man kharap|rovu|dard|haar|dukhi)/.test(t)) return "sad";
        if (/(anxious|worried|panic|overwhelm|stress|tension|dara|ghabra|chinta|anxiety)/.test(t)) return "anxious";
        if (/(angry|mad|furious|irritated|annoyed|gusse|krodh|chidha)/.test(t)) return "angry";
        if (/(tired|exhausted|drained|burnt|thakelo|thak|shakti nathi)/.test(t)) return "tired";
        return "okay";
    }

    if (lang === "pa") {
        if (/(sad|down|depressed|hopeless|cry|dukhi|udaas|man kharap|rona|bura lagg|toot)/.test(t)) return "sad";
        if (/(anxious|worried|panic|overwhelm|stress|tension|chinta|ghabra|pareshaan|dara lagg)/.test(t)) return "anxious";
        if (/(angry|mad|furious|irritated|annoyed|gussa|krodh|chidha)/.test(t)) return "angry";
        if (/(tired|exhausted|drained|burnt|thakka|thakke|shakti nahi)/.test(t)) return "tired";
        return "okay";
    }

    if (lang === "kn") {
        if (/(sad|down|depressed|hopeless|cry|dukha|badha|novu|alavotti|kanniru)/.test(t)) return "sad";
        if (/(anxious|worried|panic|overwhelm|stress|tension|bayabhiti|chinta|ghabra)/.test(t)) return "anxious";
        if (/(angry|mad|furious|irritated|annoyed|kopa|frustrating)/.test(t)) return "angry";
        if (/(tired|exhausted|drained|burnt|dakkavase|shakti illa|alasata)/.test(t)) return "tired";
        return "okay";
    }

    if (lang === "ml") {
        if (/(sad|down|depressed|hopeless|cry|dukham|vishamam|kashtam|kanneer)/.test(t)) return "sad";
        if (/(anxious|worried|panic|overwhelm|stress|tension|bhayam|verupu|anxiety)/.test(t)) return "anxious";
        if (/(angry|mad|furious|irritated|annoyed|kopam|frustrated)/.test(t)) return "angry";
        if (/(tired|exhausted|drained|burnt|thurannu|shakti illa)/.test(t)) return "tired";
        return "okay";
    }

    if (lang === "or") {
        if (/(sad|down|depressed|hopeless|cry|dukha|manakhana|kanna|udaas|dukhit)/.test(t)) return "sad";
        if (/(anxious|worried|panic|overwhelm|stress|tension|chinta|ghabara|bhaya)/.test(t)) return "anxious";
        if (/(angry|mad|furious|irritated|annoyed|raga|kopita|frustrated)/.test(t)) return "angry";
        if (/(tired|exhausted|drained|burnt|thaka|shakti nahi)/.test(t)) return "tired";
        return "okay";
    }

    if (lang === "zh") {
        if (/(难过|伤心|哭|悲伤|难受|心疼|失落|绝望|sad|cry|hopeless)/.test(t)) return "sad";
        if (/(焦虑|紧张|害怕|担心|恐惧|慌|anxious|worried|panic|stress)/.test(t)) return "anxious";
        if (/(愤怒|生气|烦|愤|恼|气死|mad|angry|frustrated)/.test(t)) return "angry";
        if (/(疲惫|累|没劲|精疲力|倦|sleepy|tired|exhausted|drained)/.test(t)) return "tired";
        return "okay";
    }

    if (lang === "ar") {
        // Native Arabic + Roman fallback
        if (/(حزين|حزينة|بكاء|أبكي|حزن|مؤلم|sad|cry|hazeen|mota'alam)/.test(t)) return "sad";
        if (/(قلق|قلقة|خائف|خائفة|يأس|اكتئاب|توتر|anxious|panic|qalaq|tawatar)/.test(t)) return "anxious";
        if (/(غاضب|غاضبة|غضب|متضايق|مستاء|mad|angry|frustrated|ghadib)/.test(t)) return "angry";
        if (/(متعب|متعبة|مرهق|مرهقة|إرهاق|tired|exhausted|drained|mut'ab)/.test(t)) return "tired";
        return "okay";
    }

    if (lang === "es") {
        if (/(triste|tristeza|llorar|llorando|deprimido|deprimida|desesperado|desesperada|sad|cry)/.test(t)) return "sad";
        if (/(ansioso|ansiosa|ansiedad|nervioso|nerviosa|angustia|pánico|panico|estresado|anxious|stressed)/.test(t)) return "anxious";
        if (/(enojado|enojada|enojo|furioso|furiosa|irritado|frustrado|frustrada|mad|angry)/.test(t)) return "angry";
        if (/(cansado|cansada|agotado|agotada|sin energía|exhausto|tired|drained)/.test(t)) return "tired";
        return "okay";
    }

    if (lang === "fr") {
        if (/(triste|tristesse|pleurer|pleurs|déprimé|déprimée|désespéré|désespérée|sad|cry)/.test(t)) return "sad";
        if (/(anxieux|anxieuse|angoissé|angoissée|stressé|stressée|panique|anxious|stressed)/.test(t)) return "anxious";
        if (/(en colère|énervé|énervée|frustré|frustrée|furieux|furieuse|mad|angry)/.test(t)) return "angry";
        if (/(fatigué|fatiguée|épuisé|épuisée|crevé|crevée|tired|exhausted)/.test(t)) return "tired";
        return "okay";
    }

    if (lang === "pt") {
        if (/(triste|tristeza|chorar|chorando|deprimido|deprimida|desesperado|desesperada|sad|cry)/.test(t)) return "sad";
        if (/(ansioso|ansiosa|ansiedade|nervoso|nervosa|angustiado|pânico|panico|estressado|anxious|stressed)/.test(t)) return "anxious";
        if (/(com raiva|irritado|irritada|furioso|furiosa|frustrado|frustrada|mad|angry)/.test(t)) return "angry";
        if (/(cansado|cansada|exausto|exausta|esgotado|esgotada|tired|exhausted)/.test(t)) return "tired";
        return "okay";
    }

    if (lang === "ru") {
        if (/(грустно|грустный|грустная|плачу|плакать|депрессия|безнадёжно|sad|cry|hopeless)/.test(t)) return "sad";
        if (/(тревога|тревожно|боюсь|страх|паника|стресс|anxious|panic|stressed)/.test(t)) return "anxious";
        if (/(злой|злая|злюсь|гнев|бесит|раздражён|раздражена|frustrated|angry|mad)/.test(t)) return "angry";
        if (/(устал|устала|уставший|измотан|измотана|нет сил|tired|exhausted|drained)/.test(t)) return "tired";
        return "okay";
    }

    if (lang === "id") {
        if (/(sedih|kesedihan|menangis|depresi|putus asa|sad|cry|hopeless)/.test(t)) return "sad";
        if (/(cemas|gelisah|takut|khawatir|panik|stres|anxious|panic|stressed)/.test(t)) return "anxious";
        if (/(marah|kesal|frustrasi|kecewa|jengkel|angry|frustrated|mad)/.test(t)) return "angry";
        if (/(lelah|capek|kelelahan|kecapean|kehabisan tenaga|tired|exhausted|drained)/.test(t)) return "tired";
        return "okay";
    }

    if (lang === "ur") {
        // Roman Urdu + Nastaliq (Arabic-script Urdu)
        if (/(udaas|dukhi|rona|ro raha|roti|toot|اداس|دکھ|رونا|ٹوٹ|غم|sad|hopeless|cry)/.test(t)) return "sad";
        if (/(pareshan|ghabrana|dara|khauf|tension|پریشان|گھبراہٹ|ڈر|خوف|anxious|panic)/.test(t)) return "anxious";
        if (/(gussa|naraaz|jhunj|chidh|غصہ|ناراض|برہم|angry|mad|frustrated)/.test(t)) return "angry";
        if (/(thaka|thake|thaki|thakaan|تھکا|تھکی|تھکاوٹ|tired|exhausted|drained)/.test(t)) return "tired";
        return "okay";
    }

    if (/(sad|down|depressed|hopeless|cry)/.test(t)) return "sad";
    if (/(anxious|worried|panic|overwhelm|stress|pressure)/.test(t)) return "anxious";
    if (/(angry|mad|furious|irritated|annoyed)/.test(t)) return "angry";
    if (/(tired|exhausted|drained|sleepy|burnt)/.test(t)) return "tired";
    return "okay";
}

// ── Gender-aware post-processing ─────────────────────────────────────────────
// These are applied AFTER template selection so the core banks stay simple.

/**
 * Adjust companion voice verb forms in Hindi for a female companion.
 * Only modifies clearly gendered first-person verb endings; neutral phrases are left intact.
 */
function applyHindiCompanionGender(text: string, gender?: string): string {
    if (gender !== "female") return text;
    return text
        // "Main sun raha hoon" → "Main sun rahi hoon"
        .replace(/\bsun raha hoon\b/gi, "sun rahi hoon")
        // "Samajh gaya" → "Samajh gayi" (standalone or mid-sentence)
        .replace(/\bSamajh gaya\b/g, "Samajh gayi")
        .replace(/\bsamajh gaya\b/g, "samajh gayi")
        // "Hmm, sun raha hoon" → "Hmm, sun rahi hoon"
        .replace(/\bsun raha hoon\b/g, "sun rahi hoon");
}

/**
 * Adjust second-person verb agreement in Hindi when the user is female.
 * Covers the age-closer for teens and select validation lines.
 */
function applyHindiUserGender(text: string, gender?: string): string {
    if (gender !== "female") return text;
    return text
        // "sambhal loge" → "sambhal logi" (you will manage — teen age closer)
        .replace(/\bsambhal loge\b/g, "sambhal logi")
        // "utha rahe ho" → "utha rahi ho"
        .replace(/\butha rahe ho\b/g, "utha rahi ho")
        // "kar rahe ho" → "kar rahi ho"
        .replace(/\bkar rahe ho\b/g, "kar rahi ho");
}

/**
 * Adjust companion voice verb forms in Gujarati for a female companion.
 * "Samajh gayo" (I understood, masc) → "Samajh gai" (fem).
 */
function applyGujaratiCompanionGender(text: string, gender?: string): string {
    if (gender !== "female") return text;
    return text
        .replace(/\bSamajh gayo\b/g, "Samajh gai")
        .replace(/\bsamajh gayo\b/g, "samajh gai");
}

/**
 * Adjust second-person verb agreement in Gujarati when the user is female.
 * "uthi rahyo chhe" (was carrying, masc) → "uthi rahi chhe" (fem).
 */
function applyGujaratiUserGender(text: string, gender?: string): string {
    if (gender !== "female") return text;
    return text
        .replace(/\buthi rahyo chhe\b/g, "uthi rahi chhe")
        .replace(/\bsahu uthi rahyo chhe\b/g, "sahu uthi rahi chhe");
}

/**
 * Adjust companion voice verb forms in Punjabi for a female companion.
 * Similar to Hindi: "sun raha haan" → "sun rahi haan", "Samajh gaya" → "Samajh gayi".
 */
function applyPunjabiCompanionGender(text: string, gender?: string): string {
    if (gender !== "female") return text;
    return text
        .replace(/\bsun raha haan\b/gi, "sun rahi haan")
        .replace(/\bSamajh gaya\b/g, "Samajh gayi")
        .replace(/\bsamajh gaya\b/g, "samajh gayi");
}

/**
 * Adjust second-person verb agreement in Punjabi when the user is female.
 * "chuk raha aa" (was carrying, masc) → "chuk rahi aa" (fem).
 */
function applyPunjabiUserGender(text: string, gender?: string): string {
    if (gender !== "female") return text;
    return text
        .replace(/\bchuk raha aa\b/g, "chuk rahi aa")
        .replace(/\bsambhal lavega\b/g, "sambhal lavegi");
}

function applyBengaliCompanionGender(text: string, gender?: string): string {
    if (gender !== "female") return text;
    return text
        .replace(/\bshunchhi\b/g, "shunchhi")   // already neutral in Bengali
        .replace(/\bbujhechhi\b/g, "bujhechi")
        .replace(/\bthakbo\b/g, "thakbo");       // gender-neutral in Bengali
}

function applyMarathiCompanionGender(text: string, gender?: string): string {
    if (gender !== "female") return text;
    return text
        .replace(/\baiktoyo\b/gi, "aikteyo")
        .replace(/\bgheto\b/gi, "ghete")
        .replace(/\bsamjun gheto\b/gi, "samjun ghete");
}

function applyMarathiUserGender(text: string, gender?: string): string {
    if (gender !== "female") return text;
    return text
        .replace(/\bkarsheel\b/g, "karashil")
        .replace(/\bsambhalishe\b/g, "sambhalishes");
}

// Tamil, Telugu, Kannada, Malayalam, Odia: 1st/2nd-person verbs are largely
// gender-neutral in these templates. Functions are wired in for consistency
// and can be extended if future templates introduce gendered forms.

function applyTamilCompanionGender(text: string, gender?: string): string {
    if (gender !== "female") return text;
    return text
        .replace(/\bpurinjutten\b/gi, "purinjutten")   // neutral in standard Tamil
        .replace(/\bkettirukken\b/gi, "kettirukken");   // neutral
}

function applyTeluguCompanionGender(text: string, gender?: string): string {
    if (gender !== "female") return text;
    return text
        .replace(/\bayyaadu\b/g, "ayyindi")
        .replace(/\bcesaadu\b/g, "cesindi");
}

function applyKannadaCompanionGender(text: string, gender?: string): string {
    if (gender !== "female") return text;
    return text
        .replace(/\bbandhanu\b/gi, "bandhalu")
        .replace(/\bidhanu\b/gi, "idhalu");
}

function applyMalayalamCompanionGender(text: string, gender?: string): string {
    if (gender !== "female") return text;
    return text
        .replace(/\bvannirunnu\b/gi, "vannirunnu")  // neutral in Malayalam
        .replace(/\bsahaayichchu\b/gi, "sahaayichchu");
}

function applyOdiaCompanionGender(text: string, gender?: string): string {
    if (gender !== "female") return text;
    return text
        .replace(/\bkaricha\b/gi, "karichi")
        .replace(/\bashichi\b/gi, "ashichi");
}

// ── P4: Situational person extractor ─────────────────────────────────────────

type PersonLabel = "boss" | "mom" | "dad" | "friend" | "partner" | "sibling" | "teacher";

function extractSituationalPerson(message: string, language: string): PersonLabel | null {
    const t = message.toLowerCase();

    // English
    if (/\bmy (boss|manager)\b/.test(t)) return "boss";
    if (/\bmy (mom|mother|maa|amma|ma)\b/.test(t)) return "mom";
    if (/\bmy (dad|father|papa|baba|abba)\b/.test(t)) return "dad";
    if (/\bmy (friend|buddy|bestie)\b/.test(t)) return "friend";
    if (/\bmy (boyfriend|girlfriend|partner|husband|wife)\b/.test(t)) return "partner";
    if (/\bmy (brother|sister|sibling|bhai|behen|dada|didi)\b/.test(t)) return "sibling";
    if (/\bmy (teacher|professor|guru|sir)\b/.test(t)) return "teacher";

    // Hindi / Marathi romanized
    if (/\b(mera boss|mere boss)\b/.test(t)) return "boss";
    if (/\b(meri maa|meri ma|meri amma|meri ammi)\b/.test(t)) return "mom";
    if (/\b(mere papa|mera papa|mere dad|mera baap)\b/.test(t)) return "dad";
    if (/\b(mera dost|mera yaar|meri saheli)\b/.test(t)) return "friend";
    if (/\b(meri girlfriend|mera boyfriend|mera partner)\b/.test(t)) return "partner";
    if (/\b(mera bhai|meri behen|meri didi)\b/.test(t)) return "sibling";

    // Bengali romanized
    if (/\b(amar boss|amar manager)\b/.test(t)) return "boss";
    if (/\b(amar ma|amar maa)\b/.test(t)) return "mom";
    if (/\b(amar baba|amar papa)\b/.test(t)) return "dad";
    if (/\b(amar bondhu|amar bhai)\b/.test(t)) return "friend";
    if (/\b(amar boyfriend|amar girlfriend|amar partner)\b/.test(t)) return "partner";
    if (/\b(amar dada|amar didi)\b/.test(t)) return "sibling";

    // Hindi Devanagari
    if (/मेरा बॉस|मेरे बॉस/.test(message)) return "boss";
    if (/मेरी माँ|मेरी मम्मी/.test(message)) return "mom";
    if (/मेरे पापा|मेरे डैड/.test(message)) return "dad";
    if (/मेरा दोस्त|मेरा यार/.test(message)) return "friend";
    if (/मेरी गर्लफ्रेंड|मेरा बॉयफ्रेंड/.test(message)) return "partner";
    if (/मेरा भाई|मेरी बहन/.test(message)) return "sibling";

    // Bengali script
    if (/আমার বস/.test(message)) return "boss";
    if (/আমার মা/.test(message)) return "mom";
    if (/আমার বাবা/.test(message)) return "dad";
    if (/আমার বন্ধু/.test(message)) return "friend";
    if (/আমার পার্টনার/.test(message)) return "partner";
    if (/আমার দাদা|আমার দিদি/.test(message)) return "sibling";

    // Tamil script
    if (/என் பாஸ்/.test(message)) return "boss";
    if (/என் அம்மா/.test(message)) return "mom";
    if (/என் அப்பா/.test(message)) return "dad";
    if (/என் நண்பன்|என் தோழி/.test(message)) return "friend";
    if (/என் காதலன்|என் காதலி/.test(message)) return "partner";
    if (/என் அண்ணன்|என் அக்கா/.test(message)) return "sibling";

    if (language === "ur") {
        if (/میرا بوس/.test(message)) return "boss";
        if (/میری ماں|میری امی/.test(message)) return "mom";
        if (/میرے ابو/.test(message)) return "dad";
        if (/میرا دوست/.test(message)) return "friend";
    }

    return null;
}

const PERSON_DISPLAY: Record<PersonLabel, Partial<Record<string, string>>> = {
    boss:    { en: "boss", hi: "boss", bn: "boss", mr: "boss", ta: "boss", te: "boss", gu: "boss", pa: "boss", kn: "boss", ml: "boss", or: "boss", ur: "boss", zh: "上司", es: "jefe", ar: "مديرك", fr: "votre chef", pt: "chefe", ru: "начальника", id: "atasan", de: "Chef" },
    mom:     { en: "mom", hi: "maa", bn: "ma", mr: "aai", ta: "amma", te: "amma", gu: "maa", pa: "maa", kn: "amma", ml: "amma", or: "maa", ur: "ammi", zh: "妈妈", es: "mamá", ar: "أمك", fr: "votre mère", pt: "mãe", ru: "маму", id: "ibu", de: "Mutter" },
    dad:     { en: "dad", hi: "papa", bn: "baba", mr: "baba", ta: "appa", te: "nanna", gu: "papa", pa: "papa", kn: "appa", ml: "achan", or: "baba", ur: "abbu", zh: "爸爸", es: "papá", ar: "أبوك", fr: "votre père", pt: "pai", ru: "папу", id: "ayah", de: "Vater" },
    friend:  { en: "friend", hi: "dost", bn: "bondhu", mr: "mitra", ta: "nanban", te: "sneham", gu: "dost", pa: "yaar", kn: "geleya", ml: "koottukar", or: "bhandhu", ur: "dost", zh: "朋友", es: "amigo", ar: "صديقك", fr: "votre ami", pt: "amigo", ru: "друга", id: "teman", de: "Freund" },
    partner: { en: "partner", hi: "saathi", bn: "saathi", mr: "saathi", ta: "kaadhalar", te: "partner", gu: "saathi", pa: "saathi", kn: "partner", ml: "partner", or: "saathi", ur: "saathi", zh: "伴侣", es: "pareja", ar: "شريكك", fr: "votre partenaire", pt: "parceiro", ru: "партнёра", id: "pasangan", de: "Partner" },
    sibling: { en: "sibling", hi: "bhai/behen", bn: "dada/didi", mr: "bhai/tai", ta: "anna/akka", te: "anna/akka", gu: "bhai/ben", pa: "veer/bhain", kn: "anna/akka", ml: "chettan/chechi", or: "bhai/didi", ur: "bhai/behen", zh: "兄弟/姐妹", es: "hermano", ar: "أخوك", fr: "votre frère/votre sœur", pt: "irmão", ru: "брата/сестру", id: "saudara", de: "Geschwister" },
    teacher: { en: "teacher", hi: "teacher", bn: "shikkhok", mr: "sir/madam", ta: "teacher", te: "teacher", gu: "teacher", pa: "teacher", kn: "teacher", ml: "teacher", or: "teacher", ur: "ustaad", zh: "老师", es: "maestro", ar: "معلمك", fr: "votre professeur", pt: "professor", ru: "учителя", id: "guru", de: "Lehrer" },
};

function buildSituationalBridge(label: PersonLabel, language: string): string {
    const p = PERSON_DISPLAY[label][language] ?? PERSON_DISPLAY[label]["en"] ?? label;
    const templates: Partial<Record<string, (p: string) => string>> = {
        en: (p) => `What's felt hardest about the situation with your ${p}?`,
        hi: (p) => `${p} ke saath jo chal raha hai — usme sabse mushkil kya laga?`,
        bn: (p) => `${p} er bishoy niye ki tomar shobcheye kothin lagchhe?`,
        mr: (p) => `${p} baddal jo challay tyaat kaayi jaast kashTaat gele?`,
        ta: (p) => `${p} patthi irukkira ee nilaimayil enna dhan kavinnamaa irundhadhu?`,
        te: (p) => `${p} vishayamlo ee sthitilo emi kashtamga anipistundi?`,
        gu: (p) => `${p} ni vaatmaa jo chaltu chhe temaa shu thamne vadhare bhaari lagyu?`,
        pa: (p) => `${p} de haal baare jo ho raha hai — usich sabton mushkil kya laga?`,
        kn: (p) => `${p} vishayada ee sthitiyalli yenu anisuttide nimige kashta?`,
        ml: (p) => `${p} ee vishayathil ennaa anubhavappedunnathu kaavinam?`,
        or: (p) => `${p} sambandhe je chal ri achhi temana ki tame sabse kashta anubhava karila?`,
        ur: (p) => `${p} ke maamelay mein jo chal raha hai — usme kya sabse bhaari laga?`,
        zh: (p) => `和${p}的情况中，什么让您觉得最难？`,
        es: (p) => `¿Qué ha sido lo más difícil de la situación con tu ${p}?`,
        ar: (p) => `ما الذي كان أصعب شيء في الموقف مع ${p}؟`,
        fr: (p) => `Qu'est-ce qui a été le plus difficile dans la situation avec ${p} ?`,
        pt: (p) => `O que foi mais difícil na situação com seu ${p}?`,
        ru: (p) => `Что оказалось самым тяжёлым в ситуации с ${p}?`,
        id: (p) => `Apa yang terasa paling berat dari situasi dengan ${p}mu?`,
        de: (p) => `Was war das Schwierigste an der Situation mit deinem ${p}?`,
    };
    const tpl = templates[language] ?? templates["en"]!;
    return tpl(p);
}

// Detects greeting / casual messages that are about the AI itself or are
// simple social openers — these don't belong in the emotional support flow.
function detectCasualGreeting(text: string, lang: LocalLanguage): boolean {
    const t = text.trim().toLowerCase();
    const len = t.length;
    if (len > 120) return false; // longer messages are almost certainly substantive

    // Pure greeting tokens (any language)
    if (/^(hello|hi|hey|yo|sup|hiya|howdy|hola|bonjour|ciao|namaste|namaskar|salut|oi|olá|hallo|merhaba|ahoj|salam|shalom|konnichiwa|konnichwah|nihao|ni hao|nǐ hǎo|привет|здравствуй|مرحبا|नमस्ते|হ্যালো|வணக்கம்|నమస్కారం|ਸਤ ਸ੍ਰੀ ਅਕਾਲ|ਹੈਲੋ|ನಮಸ್ಕಾರ|നമസ്‌കാരം|ଶୁଭ|السلام عليكم)[.!?]?$/i.test(t)) return true;

    // Questions directed at the AI about itself
    if (/\b(what are you doing|what do you do|who are you|what is imotara|what can you do|how do you work|what kind of ai|are you a bot|are you an ai|are you human|can you help me|what is your name|what('s| is) your name|tell me about yourself|introduce yourself|what do you know|how are you doing|how are you|you there|you okay|are you there|you awake)\b/.test(t)) return true;

    // Single-word or very short casual queries (≤3 words, no emotional keywords)
    if (len <= 20 && /^(ok|okay|fine|sure|alright|cool|nice|good|great|thanks|thank you|welcome|bye|goodbye|see you|later|lol|haha|hmm|oh|ah|wow|really|true|yep|nope|no|yes|yeah|nah)\??$/.test(t)) return true;

    // Language-specific casual greetings
    if (lang === "hi" && /^(kya haal hai|kaise ho|kaisa chal raha|sab theek|haan|nahi|acha|thik hai|kal milte hain|alvida|shukriya|shukriya bhai)[.?!]?$/i.test(t)) return true;
    if (lang === "bn" && /^(ki khobor|kemon acho|thik ache|haan|na|acha|dhanyabad|bye)[.?!]?$/i.test(t)) return true;
    if (lang === "ta" && /^(vanakkam|enna nadakuthu|epdi irukeenga|nandri|bye)[.?!]?$/i.test(t)) return true;
    if (lang === "te" && /^(ela unnaru|namaskaram|dhanyavaadalu|bye)[.?!]?$/i.test(t)) return true;
    if (lang === "mr" && /^(kasa ahe|kay chal ahe|theek|dhanyavad|bye)[.?!]?$/i.test(t)) return true;

    return false;
}

// Language-keyed casual redirect responses
const CASUAL_REPLIES: Partial<Record<LocalLanguage, string[]>> = {
    en: [
        "I'm here for you — feel free to share what's on your mind.",
        "Hey! I'm your Imotara companion — here to listen whenever you're ready.",
        "Hi there! I'm always here to listen. What would you like to talk about?",
        "Hello! Whenever something's weighing on you — big or small — I'm here.",
        "I'm Imotara, your calm space to think and feel. What's on your mind today?",
    ],
    hi: [
        "मैं यहाँ हूँ — जो भी मन में है, बेझिझक बताओ।",
        "हाय! मैं Imotara हूँ — जब भी कुछ share करना हो, बस बताओ।",
        "नमस्ते! जब भी कुछ मन में हो — बड़ा या छोटा — मैं यहीं हूँ।",
    ],
    bn: [
        "আমি এখানে আছি — যা মনে আসছে তা শেয়ার করতে পারো।",
        "হ্যালো! Imotara তোমার পাশে আছে — যখনই কথা বলতে চাও।",
    ],
    mr: [
        "मी इथे आहे — मनात जे असेल ते सांगा।",
        "हाय! मी Imotara आहे — कधीही मन मोकळं करा।",
    ],
    ta: [
        "நான் இங்கே இருக்கிறேன் — மனதில் உள்ளதை பகிர்ந்து கொள்ளுங்கள்.",
        "வணக்கம்! Imotara இங்கே — எப்போது வேண்டுமானாலும் பேசலாம்.",
    ],
    te: [
        "నేను ఇక్కడ ఉన్నాను — మనసులో ఉన్నది చెప్పండి.",
        "హలో! Imotara మీతో ఉంది — ఎప్పుడైనా మాట్లాడవచ్చు.",
    ],
    gu: [
        "હું અહીં છું — મનમાં જે છે તે કહો.",
        "નમસ્તે! Imotara તમારી સાથે — ગમે ત્યારે વાત કરો.",
    ],
    pa: [
        "ਮੈਂ ਇੱਥੇ ਹਾਂ — ਜੋ ਮਨ ਵਿੱਚ ਹੈ ਉਹ ਦੱਸੋ।",
        "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! Imotara ਤੁਹਾਡੇ ਨਾਲ ਹੈ।",
    ],
    kn: [
        "ನಾನು ಇಲ್ಲಿದ್ದೇನೆ — ಮನಸ್ಸಿನಲ್ಲಿ ಏನಿದೆ ಅದನ್ನು ಹೇಳಿ.",
        "ನಮಸ್ಕಾರ! Imotara ನಿಮ್ಮ ಜೊತೆ ಇದೆ।",
    ],
    ml: [
        "ഞാൻ ഇവിടെ ഉണ്ട് — മനസ്സിലുള്ളത് പറയൂ.",
        "നമസ്‌കാരം! Imotara നിങ്ങളോടൊപ്പം ഉണ്ട്।",
    ],
    or: [
        "ମୁଁ ଏଠାରେ ଅଛି — ମନରେ ଯାହା ଅଛି ତାହା କୁହ।",
        "ନମସ୍କାର! Imotara ତୁମ ସାଥୀ।",
    ],
    ur: [
        "میں یہاں ہوں — جو دل میں ہے وہ شیئر کرو۔",
        "ہیلو! Imotara تمہارے ساتھ ہے — جب چاہو بات کرو۔",
    ],
    zh: [
        "我在这里 — 随时可以分享心里的事。",
        "您好！Imotara 陪伴着您 — 有什么想聊的都可以说。",
    ],
    es: [
        "Aquí estoy — cuéntame lo que tengas en mente.",
        "¡Hola! Soy Imotara, tu espacio tranquilo. ¿Qué quieres compartir hoy?",
    ],
    ar: [
        "أنا هنا — شارك ما يدور في ذهنك.",
        "مرحباً! أنا Imotara — متاح دائماً للاستماع.",
    ],
    fr: [
        "Je suis là — parlez-moi de ce qui vous pèse.",
        "Bonjour ! Je suis Imotara — prêt à vous écouter quand vous voulez.",
    ],
    pt: [
        "Estou aqui — compartilha o que está na tua mente.",
        "Olá! Sou o Imotara — sempre disponível para te ouvir.",
    ],
    ru: [
        "Я здесь — расскажите, что у вас на душе.",
        "Привет! Я Imotara — всегда готов выслушать.",
    ],
    id: [
        "Aku di sini — ceritakan apa yang ada di pikiranmu.",
        "Halo! Aku Imotara — siap mendengarkan kapanpun kamu mau.",
    ],
    de: [
        "Ich bin hier — erzähl mir, was dich beschäftigt.",
        "Hallo! Ich bin Imotara — immer bereit zuzuhören.",
    ],
    he: [
        "אני כאן — שתף אותי במה שעובר עליך.",
        "שלום! אני Imotara — תמיד כאן להקשיב.",
    ],
    ja: [
        "ここにいるよ — 何でも話しかけてね。",
        "こんにちは！Imotaraです。いつでも聞くよ。",
    ],
};

export function buildLocalReply(
    message: string,
    toneContext?: ToneContext,
    recentContext?: LocalRecentContext
): LocalReplyResult {
    // ── Adult content safety gate ─────────────────────────────────────────
    if (detectAdultContent(message)) {
        const lang = toneContext?.userAge
            ? (recentContext?.lastDetectedLanguage ?? "en")
            : (recentContext?.lastDetectedLanguage ?? "en");
        return {
            message: buildAdultSafetyRefusal(lang, toneContext?.userAge),
        };
    }
    // ─────────────────────────────────────────────────────────────────────

    const companionName = toneContext?.companion?.name ?? "Imotara";
    const language = detectLanguage(message, recentContext);

    // ── Casual greeting / AI-directed question gate ────────────────────────
    // Fires before emotional signal detection so "what are you doing?" and
    // simple greetings don't bleed into the emotional support reply pool.
    if (detectCasualGreeting(message, language)) {
        const pool = CASUAL_REPLIES[language] ?? CASUAL_REPLIES.en!;
        const idx = hash32(`${message}::${language}::${toneContext?.sessionTurn ?? 0}`) % pool.length;
        return { message: pool[idx] };
    }
    // ──────────────────────────────────────────────────────────────────────

    const recentSignature = buildRecentSignature(recentContext);

    // #9: Include sessionTurn in seed so repeated messages produce different replies
    const seed = hash32(
        `${message}::${language}::${recentSignature}::${toneContext?.companion?.relationship ?? ""}::${toneContext?.companion?.tone ?? ""}::${toneContext?.sessionTurn ?? 0}`
    );

    // P8 — Session style anchor: bias Phase 3 intent toward a consistent personality
    // for this user+companion pair. Deterministic across all sessions (no storage needed).
    const _companionNameForAnchor = toneContext?.companion?.name ?? "Imotara";
    const sessionAnchor = hash32(`${toneContext?.userName ?? ""}::${_companionNameForAnchor}::${toneContext?.companion?.relationship ?? ""}`);
    const SESSION_INTENTS = ["reflect", "clarify", "reframe"] as const;
    const preferredIntent = SESSION_INTENTS[sessionAnchor % 3] ?? "reflect";

    // #5: Catch indirect/hedging signals that bypass keyword detection
    let signal = detectSignal(message, language);
    if (signal === "okay") {
        const indirect = detectIndirectSignal(message);
        if (indirect) signal = indirect;
    }

    // #6: Detect intent — push toward supportive tone for pure venting
    const userIntent = detectIntent(message);

    // #8: Detect correction cues — use a repair opener
    const isCorrection = detectCorrection(message);

    // #10: Detect broad topic for contextual replies
    const topic = detectTopic(message, recentContext?.recentUserTexts ?? []);

    // #7: Extract key topic from recent messages for follow-up reference
    const keyTopic = extractKeyTopic(recentContext?.recentUserTexts ?? []);
    const isVagueReply = /^(yes|yeah|yep|no|nope|same|still|exactly|right|kind of|i guess|maybe|sure|ok|okay|mm|hmm|idk|dunno)\.?$/i.test(message.trim());

    // Resolve tone: venting always gets supportive; advice-seeking prefers practical/coach
    let companionTone: LocalResponseTone = toneContext?.companion?.tone ?? "supportive";
    const prefStyle = toneContext?.preferredResponseStyle;
    if (prefStyle === "motivate") companionTone = "coach";
    else if (prefStyle === "advise") companionTone = "practical";
    else if (prefStyle === "comfort") companionTone = "supportive";
    else if (prefStyle === "reflect") companionTone = "calm";
    // Intent override: pure venting → supportive regardless of companion setting
    if (userIntent === "venting" && companionTone !== "supportive" && companionTone !== "calm") {
        companionTone = "supportive";
    }

    // Suppress extras for advice-seeking so we don't drown action signals in presence language
    const suppressExtras = userIntent === "advice-seeking";

    // #2: Read emotionMemory to decide whether to deepen empathy
    // If history summary mentions "high" intensity or repeated heavy emotions, boost toward supportive
    const emotionMemory = recentContext?.emotionMemory ?? "";
    const memoryShowsHighIntensity = /high|intensity.*high|overall intensity.*high/i.test(emotionMemory);
    const memoryHeavyEmotions = /(sad|anxious|stress|fear|anger|lonely).*×[2-9]|×[2-9].*(sad|anxious|stress|fear|anger|lonely)/i.test(emotionMemory);
    if ((memoryShowsHighIntensity || memoryHeavyEmotions) && companionTone === "calm") {
        // Nudge calm → supportive when history shows sustained heavy emotions
        companionTone = "supportive";
    }

    // ── Long-conversation context bridge (English) ───────────────────────────
    // Fires in specific conditions to make replies feel aware of the conversation arc.
    // Applied as an additional sentence inserted before the normal extra.
    const sessionTurn = toneContext?.sessionTurn ?? 0;
    const recentTexts = recentContext?.recentUserTexts ?? [];
    const prevSignal = detectDominantSignalInHistory(recentTexts);
    const topicRecurrence = keyTopic ? countTopicRecurrence(keyTopic, recentTexts) : 0;

    // Conditions for each bridge type (mutually exclusive, checked in priority order)
    const isDeepConversation = sessionTurn >= 6;
    const isEmotionPersisting = prevSignal !== null && prevSignal === signal && isDeepConversation;
    const isEmotionShifted = prevSignal !== null && prevSignal !== signal && sessionTurn >= 3 && signal !== "okay";
    const isTopicRecurring = topicRecurrence >= 3 && keyTopic !== null;

    // LR-3: Conditional wit layer — gentle-humor is appropriate for sibling/buddy relationships
    // when the mood is light, but must yield to warmth when the user is in genuine distress.
    // Gate: suppress only when signal is heavy AND there is corroborating weight (history or depth).
    // "tired" and "okay" are intentionally left unrestricted — a sibling being lightly playful
    // about tiredness is natural and welcome.
    if (companionTone === "gentle-humor") {
        const isHeavySignal = signal === "sad" || signal === "anxious" || signal === "angry";
        const isHeavyHistory = memoryShowsHighIntensity || memoryHeavyEmotions;
        if (isHeavySignal && (isHeavyHistory || isDeepConversation)) {
            companionTone = "supportive";
        }
    }

    const contextBridgeEn: string | null = (() => {
        if (language !== "en") return null; // other languages handled by their own pools below
        if (isCorrection || isVagueReply) return null; // don't interrupt repair/vague paths
        if (isTopicRecurring && keyTopic) {
            return pick([
                `The ${keyTopic} situation keeps coming back up — that tells me it really matters to you.`,
                `We keep returning to ${keyTopic}. That's worth paying attention to.`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} has come up a few times now — it's clearly carrying some weight.`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `This has been with you across our whole conversation — it's not just a passing feeling.`,
                `We've been sitting with this together for a while. That itself tells me something.`,
                `I notice this hasn't shifted much — that kind of thing deserves more than a quick answer.`,
                `You've been carrying this through our whole conversation. That's real.`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDesc: Partial<Record<typeof signal, string>> = {
                sad: "sadder",
                anxious: "more anxious",
                angry: "angrier",
                tired: "more drained",
            };
            const desc = shiftDesc[signal] ?? "different";
            return pick([
                `Something shifted just now — you sound ${desc} than a moment ago.`,
                `That moved somewhere ${desc}. I want to make sure I'm with you on that.`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `You've shared a lot today — I haven't taken that lightly.`,
                `We've covered a lot of ground together. I'm still here, fully.`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeHi: string | null = (() => {
        if (language !== "hi") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `${keyTopic} की बात बार-बार सामने आ रही है — यह बता रहा है कि यह तुम्हारे लिए सच में मायने रखता है।`,
                `हम ${keyTopic} पे बार-बार लौट रहे हैं। इसको थोड़ा ध्यान देना चाहिए।`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} काफी बार आया है आज — यह clearly कुछ weight लेके चल रहा है।`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `यह हमारी पूरी बात में तुम्हारे साथ रहा है — यह सिर्फ गुज़रने वाली feeling नहीं है।`,
                `हम काफी देर से इसके साथ बैठे हैं। यह अपने आप में कुछ कहता है।`,
                `मैं देख रहा हूँ यह ज़्यादा shift नहीं हुआ — ऐसा कुछ जल्दी जवाब का हकदार नहीं होता।`,
                `तुम यह पूरी बात में यह लेके चले। यह असली है।`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescHi: Partial<Record<typeof signal, string>> = {
                sad: "ज़्यादा दुखी",
                anxious: "ज़्यादा परेशान",
                angry: "ज़्यादा गुस्से में",
                tired: "ज़्यादा थके हुए",
            };
            const desc = shiftDescHi[signal] ?? "अलग";
            return pick([
                `कुछ अभी shift हुआ — तुम पहले से ${desc} लग रहे हो।`,
                `वो ${desc} की तरफ गया। मैं यह समझना चाहता हूँ।`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `तुमने आज बहुत कुछ share किया — मैं इसे हल्के से नहीं ले रहा।`,
                `हम काफी कुछ साथ में गुज़र चुके हैं। मैं अभी भी पूरा यहीं हूँ।`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeBn: string | null = (() => {
        if (language !== "bn") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `${keyTopic} এর কথা বার-বার ফিরে আসছে — এটা বলছে এই বিষয়টা তোমার কাছে সত্যিই মানে রাখে।`,
                `আমরা বার-বার ${keyTopic} এ ফিরে আসছি। এটা ধ্যান দেওয়ার মতো।`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} কয়েকবার এসে গেছে — এটা স্পষ্ট কিছু বোঝা দিচ্ছে।`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `এটা আমার পুরো কথাতে তোমার সাথে ছিল — এটা শুধু চলে যাওয়া feel নয়।`,
                `আমরা অনেকক্ষণ ধরে এই সাথে বসে আছি। এটার নিজেই কিছু মানে আছে।`,
                `আমি দেখছি এটা বেশি shift হয়নি — এই রকম কিছু তাড়াতাড়ি উত্তর পাওয়ার হকদার নয়।`,
                `তুমি পুরো বার্তায় এই নিয়ে চলেছো। সেটা আসল।`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescBn: Partial<Record<typeof signal, string>> = {
                sad: "বেশি দুখী",
                anxious: "বেশি চিন্তিত",
                angry: "বেশি রাগে",
                tired: "বেশি ক্লান্ত",
            };
            const desc = shiftDescBn[signal] ?? "আলাদা";
            return pick([
                `কিছু এখন shift হয়েছে — তুমি আগের চেয়ে ${desc} লাগছে।`,
                `সেটা ${desc} র দিকে গেছে। আমি সেটা বুঝতে চাই।`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `তুমি আজ অনেক কিছু share করেছো — আমি সেটা হালকা ভাবে নিচ্ছি না।`,
                `আমরা অনেক কিছু একসাথে খাটিয়েছি। আমি এখনো পুরো এখানে আছি।`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeMr: string | null = (() => {
        if (language !== "mr") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `${keyTopic} ची गोष्ट वारंवार येत आहे — हे सांगतं की ती तुमच्यासाठी खूप महत्त्वाची आहे.`,
                `आपण ${keyTopic} कडे वारंवार परत येतो. यावर थोडं लक्ष द्यायला हवं.`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} आज अनेक वेळा आलं — हे स्पष्ट काहीतरी सांगतं.`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `हे आपल्या संपूर्ण बोलण्यात तुमच्यासोबत होतं — हे फक्त जाताजाता येणारी भावना नाही.`,
                `आपण बराच वेळ याच्यासोबत बसलो आहोत. हे स्वतःच काहीतरी सांगतं.`,
                `मला दिसतं हे फारसं shift झालं नाही — अशा गोष्टीला घाईचं उत्तर नसतं.`,
                `तुम्ही हे संपूर्ण बोलण्यात सोबत घेऊन चाललात. हे खरं आहे.`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescMr: Partial<Record<typeof signal, string>> = {
                sad: "जास्त दुखावलेले",
                anxious: "जास्त काळजीत",
                angry: "जास्त रागात",
                tired: "जास्त थकलेले",
            };
            const desc = shiftDescMr[signal] ?? "वेगळे";
            return pick([
                `आत्ता काहीतरी shift झालं — तुम्ही आधीपेक्षा ${desc} वाटत आहात.`,
                `ते ${desc} कडे गेलं. मला ते समजून घ्यायचं आहे.`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `तुम्ही आज खूप काही share केलं — मी ते हलकं घेत नाही.`,
                `आपण बरंच काही एकत्र कापलं. मी अजूनही पूर्णपणे इथे आहे.`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeTa: string | null = (() => {
        if (language !== "ta") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `${keyTopic} பத்தி திரும்பத் திரும்ப வருது — அது உங்களுக்கு மிகவும் முக்கியம்னு தெரியுது.`,
                `நாம ${keyTopic} கிட்ட திரும்பி வர்றோம். அதை கொஞ்சம் கவனிக்கணும்.`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} இப்போ பல தடவை வந்துச்சு — அது clearly ஏதோ சொல்றது.`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `இது நம்ம முழு பேச்சிலயும் உங்களோட இருந்துச்சு — இது கடந்துபோற உணர்வு இல்லை.`,
                `நாம் இதனோட நீண்ட நேரம் உட்கார்ந்திருக்கோம். அதுவே ஏதோ சொல்றது.`,
                `இது அவ்வளவா மாறல்னு பாக்கிறேன் — இப்படிப்பட்ட விஷயத்துக்கு வேகமா பதில் சொல்ல முடியாது.`,
                `நீங்க இதை முழு பேச்சிலயும் சுமந்து வந்தீங்க. அது உண்மை.`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescTa: Partial<Record<typeof signal, string>> = {
                sad: "இன்னும் வருத்தமா",
                anxious: "இன்னும் கவலையா",
                angry: "இன்னும் கோபமா",
                tired: "இன்னும் களைப்பா",
            };
            const desc = shiftDescTa[signal] ?? "வேற மாதிரி";
            return pick([
                `இப்போ ஏதோ மாறுச்சு — நீங்க கொஞ்ச நேரத்துக்கு முன்னாடி இருந்ததை விட ${desc} தெரியுது.`,
                `அது ${desc} கிட்ட போச்சு. நான் அதை புரிஞ்சுக்க விரும்றேன்.`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `நீங்க இன்னைக்கு ரொம்ப விஷயங்களை share பண்ணீங்க — நான் அதை லேசா எடுக்கல.`,
                `நாம் நிறைய விஷயங்களை ஒன்னா கடந்தோம். நான் இன்னும் முழுமையா இங்க இருக்கேன்.`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeTe: string | null = (() => {
        if (language !== "te") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `${keyTopic} విషయం మళ్ళీ మళ్ళీ వస్తోంది — అది మీకు నిజంగా ముఖ్యమని తెలుస్తోంది.`,
                `మనం ${keyTopic} దగ్గరికి మళ్ళీ మళ్ళీ వస్తున్నాం. దానిపై కొంచెం దృష్టి పెట్టాలి.`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} ఇప్పటికే చాలాసార్లు వచ్చింది — అది clearly ఏదో చెప్తోంది.`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `ఇది మన మొత్తం మాటల్లో మీతో ఉంది — ఇది కేవలం గడిచిపోయే feeling కాదు.`,
                `మనం చాలాసేపు దీనితో పాటు కూర్చున్నాం. అది తనే ఏదో చెప్తోంది.`,
                `ఇది పెద్దగా shift కాలేదని చూస్తున్నాను — ఇలాంటి విషయానికి తొందర సమాధానం సరికాదు.`,
                `మీరు ఇది మొత్తం సంభాషణలో భరిస్తున్నారు. అది నిజం.`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescTe: Partial<Record<typeof signal, string>> = {
                sad: "ఇంకా దుఃఖంగా",
                anxious: "ఇంకా ఆందోళనగా",
                angry: "ఇంకా కోపంగా",
                tired: "ఇంకా అలసటగా",
            };
            const desc = shiftDescTe[signal] ?? "వేరేగా";
            return pick([
                `ఇప్పుడు ఏదో మారింది — మీరు కొంత సమయం క్రితం కంటే ${desc} అనిపిస్తున్నారు.`,
                `అది ${desc} వైపు వెళ్ళింది. నేను అది అర్థం చేసుకోవాలనుకుంటున్నాను.`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `మీరు ఈరోజు చాలా share చేశారు — నేను దానిని తేలికగా తీసుకోవడం లేదు.`,
                `మనం చాలా విషయాలు కలిసి కవర్ చేశాం. నేను ఇంకా పూర్తిగా ఇక్కడ ఉన్నాను.`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeGu: string | null = (() => {
        if (language !== "gu") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `${keyTopic} ની વાત વારંવાર આવે છે — આ જણાવે છે કે એ તમારા માટે ખૂબ મહત્ત્વની છે.`,
                `આપણે ${keyTopic} ઉપર વારંવાર પાછા ફરીએ છીએ. એ ધ્યાન આપવા જેવી વાત છે.`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} આજ ઘણી વાર આવ્યું — એ clearly કંઇક કહી રહ્યું છે.`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `આ આપણી આખી વાતચીતમાં તમારી સાથે રહ્યું — આ ફક્ત વીતતી feeling નથી.`,
                `આપણે ઘણો સમય આ સાથે બેઠા. એ પોતે જ કંઇક કહે છે.`,
                `મને દેખાય છે આ ઝાઝું shift નથી થયું — આવી ચીજ ઝટ જવાબ ની હકદાર નથી.`,
                `તમે આ આખી વાતચીતમાં સાથે ઊઠાવ્યું. એ સાચું છે.`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescGu: Partial<Record<typeof signal, string>> = {
                sad: "વધુ ઉદાસ",
                anxious: "વધુ ચિંતિત",
                angry: "વધુ ગુસ્સામાં",
                tired: "વધુ થાકેલા",
            };
            const desc = shiftDescGu[signal] ?? "જુદા";
            return pick([
                `હમણાં કંઇક shift થઈ ગઈ — તમે પહેલા કરતા ${desc} લાગો છો.`,
                `એ ${desc} તરફ ગઈ. મારે એ સમજવું છે.`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `તમે આજ ઘણું share કર્યું — હું એ હળવું નહીં લઉં.`,
                `આપણે ઘણું સાથે ઓળંઘ્યું. હું હજી પૂર્ણ અહીં છું.`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgePa: string | null = (() => {
        if (language !== "pa") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `${keyTopic} ਦੀ ਗੱਲ ਵਾਰ ਵਾਰ ਆ ਰਹੀ ਹੈ — ਇਹ ਦੱਸਦਾ ਹੈ ਕਿ ਇਹ ਤੁਹਾਡੇ ਲਈ ਸੱਚ ਵਿੱਚ ਮਾਇਨੇ ਰੱਖਦਾ ਹੈ।`,
                `ਅਸੀਂ ${keyTopic} 'ਤੇ ਵਾਰ ਵਾਰ ਵਾਪਸ ਆ ਰਹੇ ਹਾਂ। ਇਸ 'ਤੇ ਥੋੜਾ ਧਿਆਨ ਦੇਣਾ ਚਾਹੀਦਾ ਹੈ।`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} ਅੱਜ ਕਈ ਵਾਰ ਆਇਆ ਹੈ — ਇਹ clearly ਕੁਝ ਕਹਿ ਰਿਹਾ ਹੈ।`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `ਇਹ ਸਾਡੀ ਪੂਰੀ ਗੱਲਬਾਤ ਵਿੱਚ ਤੁਹਾਡੇ ਨਾਲ ਰਿਹਾ — ਇਹ ਸਿਰਫ਼ ਲੰਘਣ ਵਾਲੀ ਭਾਵਨਾ ਨਹੀਂ ਹੈ।`,
                `ਅਸੀਂ ਕਾਫੀ ਸਮਾਂ ਇਸ ਦੇ ਨਾਲ ਬੈਠੇ ਹਾਂ। ਇਹ ਆਪ ਹੀ ਕੁਝ ਕਹਿੰਦਾ ਹੈ।`,
                `ਮੈਂ ਦੇਖ ਰਿਹਾ ਹਾਂ ਇਹ ਜ਼ਿਆਦਾ shift ਨਹੀਂ ਹੋਇਆ — ਅਜਿਹੀ ਚੀਜ਼ ਨੂੰ ਜਲਦੀ ਜਵਾਬ ਨਹੀਂ ਮਿਲਦਾ।`,
                `ਤੁਸੀਂ ਇਹ ਪੂਰੀ ਗੱਲਬਾਤ ਵਿੱਚ ਚੁੱਕ ਕੇ ਚੱਲੇ ਹੋ। ਇਹ ਸੱਚ ਹੈ।`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescPa: Partial<Record<typeof signal, string>> = {
                sad: "ਜ਼ਿਆਦਾ ਦੁਖੀ",
                anxious: "ਜ਼ਿਆਦਾ ਪਰੇਸ਼ਾਨ",
                angry: "ਜ਼ਿਆਦਾ ਗੁੱਸੇ ਵਿੱਚ",
                tired: "ਜ਼ਿਆਦਾ ਥੱਕੇ ਹੋਏ",
            };
            const desc = shiftDescPa[signal] ?? "ਵੱਖਰੇ";
            return pick([
                `ਹੁਣੇ ਕੁਝ shift ਹੋਇਆ — ਤੁਸੀਂ ਪਹਿਲਾਂ ਨਾਲੋਂ ${desc} ਲੱਗ ਰਹੇ ਹੋ।`,
                `ਉਹ ${desc} ਵੱਲ ਗਿਆ। ਮੈਂ ਇਹ ਸਮਝਣਾ ਚਾਹੁੰਦਾ ਹਾਂ।`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `ਤੁਸੀਂ ਅੱਜ ਬਹੁਤ ਕੁਝ share ਕੀਤਾ — ਮੈਂ ਇਸਨੂੰ ਹਲਕਾ ਨਹੀਂ ਲੈ ਰਿਹਾ।`,
                `ਅਸੀਂ ਬਹੁਤ ਕੁਝ ਮਿਲ ਕੇ ਲੰਘਿਆ ਹੈ। ਮੈਂ ਅਜੇ ਵੀ ਪੂਰੀ ਤਰ੍ਹਾਂ ਇੱਥੇ ਹਾਂ।`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeKn: string | null = (() => {
        if (language !== "kn") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `${keyTopic} ವಿಷಯ ಮತ್ತೆ ಮತ್ತೆ ಬರುತ್ತಿದೆ — ಇದು ನಿಮಗೆ ಆ ವಿಷಯ ತುಂಬಾ ಮಹತ್ವದ್ದೆಂದು ಸೂಚಿಸುತ್ತದೆ.`,
                `ನಾವು ${keyTopic} ಕಡೆ ಮತ್ತೆ ಮತ್ತೆ ಮರಳುತ್ತಿದ್ದೇವೆ. ಅದರ ಬಗ್ಗೆ ಗಮನ ಕೊಡಬೇಕು.`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} ಇಂದು ಹಲವಾರು ಬಾರಿ ಬಂದಿದೆ — ಇದು clearly ಏನನ್ನೋ ಹೇಳುತ್ತಿದೆ.`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `ಇದು ನಮ್ಮ ಇಡೀ ಸಂಭಾಷಣೆಯಲ್ಲಿ ನಿಮ್ಮ ಜೊತೆ ಇತ್ತು — ಇದು ಕೇವಲ ಕಳೆದುಹೋಗುವ ಭಾವನೆ ಅಲ್ಲ.`,
                `ನಾವು ಬಹಳ ಹೊತ್ತು ಇದರ ಜೊತೆ ಕೂತಿದ್ದೇವೆ. ಅದೇ ಏನನ್ನೋ ಹೇಳುತ್ತದೆ.`,
                `ಇದು ಹೆಚ್ಚು shift ಆಗಿಲ್ಲ ಎಂದು ನೋಡುತ್ತೇನೆ — ಇಂಥ ವಿಷಯಕ್ಕೆ ಅವಸರದ ಉತ್ತರ ಸರಿಯಲ್ಲ.`,
                `ನೀವು ಇದನ್ನು ಇಡೀ ಸಂಭಾಷಣೆಯಲ್ಲಿ ಹೊತ್ತುಕೊಂಡಿದ್ದೀರಿ. ಅದು ನಿಜ.`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescKn: Partial<Record<typeof signal, string>> = {
                sad: "ಇನ್ನಷ್ಟು ದುಃಖದಲ್ಲಿ",
                anxious: "ಇನ್ನಷ್ಟು ಆತಂಕದಲ್ಲಿ",
                angry: "ಇನ್ನಷ್ಟು ಕೋಪದಲ್ಲಿ",
                tired: "ಇನ್ನಷ್ಟು ಸುಸ್ತಾಗಿ",
            };
            const desc = shiftDescKn[signal] ?? "ಭಿನ್ನವಾಗಿ";
            return pick([
                `ಈಗ ಏನೋ ಬದಲಾಯಿತು — ನೀವು ಸ್ವಲ್ಪ ಹಿಂದಿನ ತುಲನೆಯಲ್ಲಿ ${desc} ಕಾಣಿಸುತ್ತಿದ್ದೀರಿ.`,
                `ಅದು ${desc} ಕಡೆ ಹೋಯಿತು. ನಾನು ಅದನ್ನು ಅರ್ಥ ಮಾಡಿಕೊಳ್ಳಲು ಬಯಸುತ್ತೇನೆ.`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `ನೀವು ಇಂದು ತುಂಬಾ ಹಂಚಿಕೊಂಡಿದ್ದೀರಿ — ನಾನು ಅದನ್ನು ಹಗುರವಾಗಿ ತೆಗೆದುಕೊಂಡಿಲ್ಲ.`,
                `ನಾವು ಬಹಳಷ್ಟು ಒಟ್ಟಿಗೆ ದಾಟಿದ್ದೇವೆ. ನಾನು ಇನ್ನೂ ಸಂಪೂರ್ಣವಾಗಿ ಇಲ್ಲಿದ್ದೇನೆ.`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeMl: string | null = (() => {
        if (language !== "ml") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `${keyTopic} യ്ക്കുറിച്ചുള്ള കാര്യം വീണ്ടും വീണ്ടും വരുന്നു — ഇത് നിങ്ങൾക്ക് അത് ഒത്തിരി പ്രധാനമാണ് എന്ന് കാണിക്കുന്നു.`,
                `നാം ${keyTopic} ലേക്ക് വീണ്ടും വീണ്ടും മടങ്ങുകയാണ്. ഇത് ശ്രദ്ധ കൊടുക്കേണ്ട ഒരു കാര്യമാണ്.`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} ഇന്ന് പലതവണ വന്നു — ഇത് clearly എന്തോ പറയുന്നു.`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `ഇത് നമ്മുടെ മുഴുവൻ സംഭാഷണത്തിലും നിങ്ങളുടെ കൂടെ ഉണ്ടായിരുന്നു — ഇത് കടന്നുപോകുന്ന ഒരു തോന്നൽ മാത്രമല്ല.`,
                `നാം ഒരുപാട് നേരം ഇതിന്റെ കൂടെ ഇരുന്നു. അതു തന്നെ എന്തോ പറയുന്നു.`,
                `ഇത് കൂടുതൽ shift ആകാത്തത് ഞാൻ ശ്രദ്ധിക്കുന്നു — ഇത്തരം കാര്യങ്ങൾക്ക് ധൃതി ഉത്തരം ശരിയല്ല.`,
                `നിങ്ങൾ ഇത് മുഴുവൻ സംഭാഷണത്തിലും കൊണ്ടുനടന്നു. അത് സത്യം.`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescMl: Partial<Record<typeof signal, string>> = {
                sad: "കൂടുതൽ ദുഃഖത്തോടെ",
                anxious: "കൂടുതൽ ആശങ്കയോടെ",
                angry: "കൂടുതൽ ദേഷ്യത്തോടെ",
                tired: "കൂടുതൽ ക്ഷീണത്തോടെ",
            };
            const desc = shiftDescMl[signal] ?? "വ്യത്യസ്തമായി";
            return pick([
                `ഇപ്പോൾ എന്തോ മാറി — നിങ്ങൾ കുറച്ചുമുൻപ് ഉണ്ടായിരുന്നതിനേക്കാൾ ${desc} ആണ് തോന്നുന്നത്.`,
                `അത് ${desc} ആയി. ഞാൻ അത് മനസ്സിലാക്കാൻ ആഗ്രഹിക്കുന്നു.`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `നിങ്ങൾ ഇന്ന് ഒരുപാട് share ചെയ്തു — ഞാൻ അത് ലഘുവായി കാണുന്നില്ല.`,
                `നാം ഒരുപാട് കാര്യങ്ങൾ ഒന്നിച്ച് കടന്നു. ഞാൻ ഇന്നും പൂർണ്ണമായി ഇവിടെ ഉണ്ട്.`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeOr: string | null = (() => {
        if (language !== "or") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `${keyTopic} ବିଷୟ ବାରବାର ଆସୁଛି — ଏହା ଦର୍ଶାଉଛି ଯେ ଏହା ତୁମ ପାଇଁ ସତ୍ୟ ଅର୍ଥ ରଖୁଛି।`,
                `ଆମେ ${keyTopic} ଆଡ଼କୁ ବାରବାର ଫେରୁଛୁ। ଏ ଉପରେ ଟିକେ ଧ୍ୟାନ ଦେବା ଦରକାର।`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} ଆଜି ଅନେକ ଥର ଆସିଛି — ଏହା clearly କିଛି କହୁଛି।`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `ଏହା ଆମ ସମ୍ପୂର୍ଣ୍ଣ ବାର୍ତ୍ତାଳାପରେ ତୁମ ସହ ଥିଲା — ଏହା କେବଳ କ୍ଷଣିକ ଭାବ ନୁହେଁ।`,
                `ଆମେ ଏ ସହ ଅନେକ ସମୟ ବସିଛୁ। ଏହା ନିଜେ କିଛି କହୁଛି।`,
                `ଏହା ଅଧିକ shift ହୋଇ ନାହିଁ ବୋଲି ଦେଖୁଛି — ଏ ପ୍ରକାର ବିଷୟ ତ୍ୱରିତ ଉତ୍ତର ପ୍ରାପ୍ୟ ନୁହେଁ।`,
                `ତୁମେ ଏ ସମ୍ପୂର୍ଣ୍ଣ ଆଲୋଚନାରେ ଏହା ଧରି ଚାଲିଛ। ଏହା ସତ।`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescOr: Partial<Record<typeof signal, string>> = {
                sad: "ଅଧିକ ଦୁଃଖୀ",
                anxious: "ଅଧିକ ଚିନ୍ତିତ",
                angry: "ଅଧିକ ରାଗୀ",
                tired: "ଅଧିକ କ୍ଲାନ୍ତ",
            };
            const desc = shiftDescOr[signal] ?? "ଅଲଗା";
            return pick([
                `ଏବେ କିଛି ବଦଳି ଗଲା — ତୁମେ ଆଗ ତୁଳନାରେ ${desc} ଲାଗୁଛ।`,
                `ଏହା ${desc} ଆଡ଼କୁ ଗଲା। ମୁଁ ତାହା ବୁଝିବାକୁ ଚାହୁଁଛି।`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `ଆଜି ତୁମେ ଅନେକ କିଛି share କଲ — ମୁଁ ତାହାକୁ ହାଲ୍କାରେ ନେଉ ନାହିଁ।`,
                `ଆମେ ଅନେକ ବିଷୟ ଏକାସାଙ୍ଗରେ ଅତିକ୍ରମ କଲୁ। ମୁଁ ଏବେ ମଧ୍ୟ ସମ୍ପୂର୍ଣ୍ଣ ଭାବରେ ଏଠି ଅଛି।`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeUr: string | null = (() => {
        if (language !== "ur") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `${keyTopic} کی بات بار بار آ رہی ہے — یہ بتاتا ہے کہ یہ تمہارے لیے واقعی مایہ رکھتا ہے۔`,
                `ہم ${keyTopic} پر بار بار لوٹ رہے ہیں۔ اس پر توجہ دینی چاہیے۔`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} آج کئی بار آیا — یہ clearly کچھ کہہ رہا ہے۔`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `یہ ہماری پوری گفتگو میں تمہارے ساتھ رہا — یہ محض گزرنے والا احساس نہیں ہے۔`,
                `ہم کافی وقت سے اس کے ساتھ بیٹھے ہیں۔ یہ خود کچھ کہتا ہے۔`,
                `مجھے لگ رہا ہے یہ زیادہ shift نہیں ہوا — ایسی چیز کو جلدی جواب نہیں ملتا۔`,
                `تم نے یہ پوری بات چیت میں اٹھائے رکھا۔ یہ سچ ہے۔`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescUr: Partial<Record<typeof signal, string>> = {
                sad: "زیادہ دکھی",
                anxious: "زیادہ پریشان",
                angry: "زیادہ غصے میں",
                tired: "زیادہ تھکے ہوئے",
            };
            const desc = shiftDescUr[signal] ?? "مختلف";
            return pick([
                `ابھی کچھ shift ہوا — تم پہلے سے ${desc} لگ رہے ہو۔`,
                `وہ ${desc} کی طرف گیا۔ میں یہ سمجھنا چاہتا ہوں۔`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `تم نے آج بہت کچھ share کیا — میں اسے ہلکے سے نہیں لے رہا۔`,
                `ہم نے بہت کچھ مل کر گزرا ہے۔ میں ابھی بھی پوری طرح یہاں ہوں۔`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeZh: string | null = (() => {
        if (language !== "zh") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `${keyTopic}这个话题一直反复出现——这说明它对您来说真的很重要。`,
                `我们不断回到${keyTopic}这个话题上。这值得多注意一下。`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)}今天已经提到好几次了——这显然在说明什么。`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `这个情绪贯穿了我们整个对话——这不只是一时的感受。`,
                `我们已经在这里一起待了很久了。这本身就说明了一些事情。`,
                `我注意到这个情绪没怎么变化——这样的事需要的不只是一个快速的答案。`,
                `您整个对话都带着这份感受。这是真实的。`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescZh: Partial<Record<typeof signal, string>> = {
                sad: "更难过",
                anxious: "更焦虑",
                angry: "更生气",
                tired: "更疲惫",
            };
            const desc = shiftDescZh[signal] ?? "不一样";
            return pick([
                `现在有些什么变了——您听起来比刚才${desc}。`,
                `那个情绪变${desc}了。我想确认我跟上您了。`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `您今天分享了很多——我没有轻视这些。`,
                `我们一起走过了很多。我还在，完全在场。`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeAr: string | null = (() => {
        if (language !== "ar") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `موضوع ${keyTopic} يعود مراراً — هذا يدل على أنه مهم جداً بالنسبة لك.`,
                `نعود باستمرار إلى ${keyTopic}. هذا يستحق التأمل.`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} جاء عدة مرات اليوم — هذا بوضوح يقول شيئاً.`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `هذا كان معك طوال محادثتنا — ليس مجرد شعور عابر.`,
                `نحن نجلس مع هذا معاً منذ فترة. هذا بحد ذاته يقول شيئاً.`,
                `ألاحظ أن هذا لم يتغير كثيراً — هذا النوع من الشعور يحتاج أكثر من مجرد إجابة سريعة.`,
                `أنت تحمل هذا طوال محادثتنا. هذا حقيقي.`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescAr: Partial<Record<typeof signal, string>> = {
                sad: "أكثر حزناً",
                anxious: "أكثر قلقاً",
                angry: "أكثر غضباً",
                tired: "أكثر إرهاقاً",
            };
            const desc = shiftDescAr[signal] ?? "مختلفاً";
            return pick([
                `شيء ما تغيّر الآن — تبدو ${desc} مما كنت عليه منذ قليل.`,
                `ذلك تحوّل نحو ${desc}. أريد أن أتأكد من أنني معك في هذا.`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `لقد شاركت الكثير اليوم — ولم آخذ ذلك بخفة.`,
                `لقد قطعنا الكثير معاً. ما زلت هنا، بالكامل.`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeEs: string | null = (() => {
        if (language !== "es") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `El tema de ${keyTopic} sigue volviendo — eso me dice que es muy importante para ti.`,
                `Seguimos volviendo a ${keyTopic}. Vale la pena prestarle atención.`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} ha salido varias veces hoy — claramente está diciendo algo.`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `Esto ha estado contigo a lo largo de toda nuestra conversación — no es solo un sentimiento pasajero.`,
                `Llevamos un tiempo sentados con esto juntos. Eso en sí mismo dice algo.`,
                `Noto que esto no ha cambiado mucho — este tipo de cosa merece más que una respuesta rápida.`,
                `Has llevado esto durante toda nuestra conversación. Eso es real.`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescEs: Partial<Record<typeof signal, string>> = {
                sad: "más triste",
                anxious: "más ansioso",
                angry: "más enojado",
                tired: "más agotado",
            };
            const desc = shiftDescEs[signal] ?? "diferente";
            return pick([
                `Algo cambió ahora — suenas ${desc} que hace un momento.`,
                `Eso se movió hacia algo ${desc}. Quiero asegurarme de estar contigo en eso.`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `Has compartido mucho hoy — no me lo tomo a la ligera.`,
                `Hemos recorrido mucho juntos. Todavía estoy aquí, del todo.`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeFr: string | null = (() => {
        if (language !== "fr") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `Le sujet de ${keyTopic} revient sans cesse — cela me dit que c'est vraiment important pour vous.`,
                `On revient continuellement à ${keyTopic}. C'est quelque chose qui mérite attention.`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} est revenu plusieurs fois aujourd'hui — c'est clairement en train de dire quelque chose.`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `Cela vous a accompagné tout au long de notre conversation — ce n'est pas juste un sentiment passager.`,
                `Nous sommes assis avec ça ensemble depuis un moment. Ça dit quelque chose en soi.`,
                `Je remarque que ça n'a pas beaucoup changé — ce genre de chose mérite plus qu'une réponse rapide.`,
                `Vous portez ça depuis tout le début de notre conversation. C'est réel.`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescFr: Partial<Record<typeof signal, string>> = {
                sad: "plus triste",
                anxious: "plus anxieux",
                angry: "plus en colère",
                tired: "plus épuisé",
            };
            const desc = shiftDescFr[signal] ?? "différent";
            return pick([
                `Quelque chose a changé là — vous semblez ${desc} qu'il y a un instant.`,
                `Ça a bougé vers quelque chose de ${desc}. Je veux m'assurer d'être avec vous là-dedans.`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `Vous avez beaucoup partagé aujourd'hui — je ne le prends pas à la légère.`,
                `Nous avons parcouru beaucoup de chemin ensemble. Je suis encore là, entièrement.`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgePt: string | null = (() => {
        if (language !== "pt") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `O tema de ${keyTopic} continua aparecendo — isso me diz que é muito importante pra você.`,
                `Continuamos voltando a ${keyTopic}. Vale a pena prestar atenção nisso.`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} apareceu várias vezes hoje — claramente está dizendo algo.`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `Isso esteve com você ao longo de toda a nossa conversa — não é só um sentimento passageiro.`,
                `Estamos sentados com isso juntos há um tempo. Isso por si só já diz algo.`,
                `Noto que isso não mudou muito — esse tipo de coisa merece mais do que uma resposta rápida.`,
                `Você carregou isso durante toda a nossa conversa. Isso é real.`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescPt: Partial<Record<typeof signal, string>> = {
                sad: "mais triste",
                anxious: "mais ansioso",
                angry: "mais irritado",
                tired: "mais esgotado",
            };
            const desc = shiftDescPt[signal] ?? "diferente";
            return pick([
                `Algo mudou agora — você parece ${desc} do que estava há pouco.`,
                `Isso foi para algo ${desc}. Quero ter certeza de que estou com você nisso.`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `Você compartilhou muito hoje — não estou tomando isso de forma leviana.`,
                `Percorremos muito caminho juntos. Ainda estou aqui, completamente.`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeRu: string | null = (() => {
        if (language !== "ru") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `Тема ${keyTopic} снова и снова возвращается — это говорит о том, что она действительно важна для вас.`,
                `Мы постоянно возвращаемся к ${keyTopic}. Стоит обратить на это внимание.`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} сегодня уже несколько раз всплыло — очевидно, это что-то означает.`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `Это было с вами на протяжении всего нашего разговора — это не просто мимолётное чувство.`,
                `Мы уже некоторое время сидим с этим вместе. Само по себе это о чём-то говорит.`,
                `Я замечаю, что это почти не изменилось — такие вещи заслуживают большего, чем быстрый ответ.`,
                `Вы несли это через весь наш разговор. Это настоящее.`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescRu: Partial<Record<typeof signal, string>> = {
                sad: "грустнее",
                anxious: "тревожнее",
                angry: "злее",
                tired: "более опустошённым",
            };
            const desc = shiftDescRu[signal] ?? "иначе";
            return pick([
                `Сейчас что-то изменилось — вы звучите ${desc}, чем только что.`,
                `Это ушло в сторону чего-то ${desc}. Я хочу убедиться, что иду рядом с вами.`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `Вы поделились многим сегодня — я не воспринимаю это легкомысленно.`,
                `Мы прошли вместе немало. Я всё ещё здесь, полностью.`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeId: string | null = (() => {
        if (language !== "id") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `Topik ${keyTopic} terus muncul — ini menunjukkan bahwa itu sangat berarti bagimu.`,
                `Kita terus kembali ke ${keyTopic}. Ini layak untuk diperhatikan.`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} sudah muncul beberapa kali hari ini — ini jelas sedang mengatakan sesuatu.`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `Ini sudah bersamamu sepanjang percakapan kita — ini bukan sekedar perasaan yang berlalu.`,
                `Kita sudah duduk bersama dengan ini cukup lama. Itu sendiri mengatakan sesuatu.`,
                `Aku perhatikan ini belum banyak berubah — hal seperti ini butuh lebih dari sekadar jawaban cepat.`,
                `Kamu sudah membawa ini sepanjang percakapan kita. Itu nyata.`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescId: Partial<Record<typeof signal, string>> = {
                sad: "lebih sedih",
                anxious: "lebih cemas",
                angry: "lebih marah",
                tired: "lebih lelah",
            };
            const desc = shiftDescId[signal] ?? "berbeda";
            return pick([
                `Sesuatu berubah sekarang — kamu terdengar ${desc} dari tadi.`,
                `Itu bergerak ke arah yang ${desc}. Aku ingin memastikan aku bersamamu dalam itu.`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `Kamu sudah berbagi banyak hari ini — aku tidak menganggapnya enteng.`,
                `Kita sudah melewati banyak hal bersama. Aku masih di sini, sepenuhnya.`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeDe: string | null = (() => {
        if (language !== "de") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `Das Thema ${keyTopic} taucht immer wieder auf — das zeigt mir, dass es dir wirklich wichtig ist.`,
                `Wir kehren immer wieder zu ${keyTopic} zurück. Das ist es wert, beachtet zu werden.`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} ist heute schon mehrmals aufgetaucht — das sagt offensichtlich etwas.`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `Das war die ganze Zeit bei dir — kein flüchtiges Gefühl.`,
                `Wir sitzen schon eine Weile gemeinsam damit. Das sagt an sich schon etwas.`,
                `Ich bemerke, dass sich das kaum verändert hat — so etwas verdient mehr als eine schnelle Antwort.`,
                `Du trägst das durch unser ganzes Gespräch. Das ist real.`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescDe: Partial<Record<typeof signal, string>> = {
                sad: "trauriger",
                anxious: "ängstlicher",
                angry: "wütender",
                tired: "erschöpfter",
            };
            const desc = shiftDescDe[signal] ?? "anders";
            return pick([
                `Gerade hat sich etwas verändert — du klingst ${desc} als vorhin.`,
                `Das hat sich zu etwas ${desc}em verschoben. Ich möchte sichergehen, dass ich bei dir bin.`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `Du hast heute viel geteilt — das nehme ich nicht auf die leichte Schulter.`,
                `Wir haben viel gemeinsam durchgemacht. Ich bin noch hier, vollständig.`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeHe: string | null = (() => {
        if (language !== "he") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `הנושא של ${keyTopic} חוזר שוב ושוב — זה אומר לי שזה מאוד חשוב לך.`,
                `אנחנו ממשיכים לחזור אל ${keyTopic}. זה שווה לשים לב.`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)} עלה כבר כמה פעמים היום — זה ברור שאומר משהו.`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `זה היה איתך לאורך כל השיחה שלנו — לא סתם תחושה חולפת.`,
                `אנחנו יושבים עם זה ביחד כבר זמן מה. זה כבר בפני עצמו אומר משהו.`,
                `אני מבחין שזה לא ממש השתנה — דבר כזה ראוי ליותר מתשובה מהירה.`,
                `אתה נושא את זה לאורך כל השיחה שלנו. זה אמיתי.`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescHe: Partial<Record<typeof signal, string>> = {
                sad: "עצוב יותר",
                anxious: "חרד יותר",
                angry: "כועס יותר",
                tired: "מותש יותר",
            };
            const desc = shiftDescHe[signal] ?? "שונה";
            return pick([
                `משהו השתנה עכשיו — אתה נשמע ${desc} ממה שהיית לפני רגע.`,
                `זה עבר למשהו ${desc}. אני רוצה לוודא שאני איתך בזה.`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `שיתפת הרבה היום — אני לא לוקח את זה בקלות.`,
                `עברנו הרבה ביחד. אני עדיין כאן, לחלוטין.`,
            ], seed >>> 14);
        }
        return null;
    })();

    const contextBridgeJa: string | null = (() => {
        if (language !== "ja") return null;
        if (isCorrection || isVagueReply) return null;
        if (isTopicRecurring && keyTopic) {
            return pick([
                `${keyTopic}のことが何度も出てくる — それがあなたにとって本当に大切だということが伝わってくる。`,
                `私たちは${keyTopic}に何度も戻ってきている。それは注目する価値がある。`,
                `${keyTopic.charAt(0).toUpperCase() + keyTopic.slice(1)}は今日何度か出てきた — 明らかに何かを伝えている。`,
            ], seed >>> 14);
        }
        if (isEmotionPersisting) {
            return pick([
                `これはずっと会話を通じてあなたと一緒にあった — ただの一時的な気持ちじゃない。`,
                `私たちはしばらくの間、一緒にこれと向き合ってきた。それ自体が何かを語っている。`,
                `これがあまり変わっていないのに気づいている — こういうことは素早い答え以上のものを求めている。`,
                `あなたはこれを会話全体を通じて抱えてきた。それは本物だ。`,
            ], seed >>> 14);
        }
        if (isEmotionShifted) {
            const shiftDescJa: Partial<Record<typeof signal, string>> = {
                sad: "より悲しそう",
                anxious: "より不安そう",
                angry: "より怒っているよう",
                tired: "より疲れているよう",
            };
            const desc = shiftDescJa[signal] ?? "違う様子";
            return pick([
                `今、何かが変わった — さっきよりも${desc}に感じる。`,
                `それは${desc}な方向に動いた。私はあなたについていきたい。`,
            ], seed >>> 14);
        }
        if (isDeepConversation && (seed >>> 14) % 4 === 0) {
            return pick([
                `今日はたくさんのことを話してくれた — 私はそれを軽く受け取っていない。`,
                `一緒にたくさんのことを乗り越えてきた。私はまだここにいる、完全に。`,
            ], seed >>> 14);
        }
        return null;
    })();

    // ─────────────────────────────────────────────────────────────────────────

    const openersByToneEn: Record<LocalResponseTone, string[]> = {
        calm: [
            `That sounds like a lot to hold.`,
            `Let's slow this down together.`,
            `Okay. We can take this gently.`,
            `I'm with you. Let's take one piece at a time.`,
            `That makes sense to feel that way.`,
            `Take your time. I'm not going anywhere.`,
            `Yeah. I hear that.`,
            `Okay — I'm right here.`,
            `That's a lot to sit with.`,
            `I'm not going anywhere. Let's just breathe for a moment.`,
            `Of course. Take it at your own pace.`,
            `That much is already clear — and it's okay.`,
            `Mm. I'm with you in this.`,
        ],
        supportive: [
            `I hear you.`,
            `Thank you for telling me that.`,
            `That took courage to say.`,
            `I'm glad you reached out.`,
            `I'm listening, fully.`,
            `That sounds really difficult.`,
            `Oh. That's a heavy thing to carry.`,
            `Yeah. I'm here — say whatever you need to.`,
            `I'm so glad you said something.`,
            `That must have been hard to even put into words.`,
            `Hmm. Tell me more — I want to understand.`,
            `I'm not just listening. I'm really here with you.`,
            `That landed. I felt that.`,
        ],
        practical: [
            `Okay. Let's look at this clearly.`,
            `Got it. Let's take this one piece at a time.`,
            `Alright — let's figure out what matters most right now.`,
            `Let's think through this together.`,
            `That's a real situation. Let's work through it.`,
            `Right. Let's not make this bigger than it needs to be.`,
            `Okay, I'm with you — let's see what we're actually dealing with.`,
            `Got it. What's the first thing that feels most stuck?`,
        ],
        coach: [
            `Okay — let's work through this together.`,
            `Got it. We can take this step by step.`,
            `That's real. Let's get our footing and start from here.`,
            `I hear you. Let's figure out where to begin.`,
            `You've got more in you than you think right now.`,
            `Yeah. Let's not get ahead of ourselves — one thing at a time.`,
            `I hear you. And I think you can move through this.`,
            `Okay. Let's find the part that we can actually touch first.`,
        ],
        "gentle-humor": [
            `Okay, I'm with you.`,
            `Noted — and I mean that genuinely.`,
            `That's a lot. You don't have to carry it alone.`,
            `Fair enough. Let's make this a little more manageable.`,
            `Alright, I got you.`,
            `Yeah, that sounds like a lot — let's take it down a notch.`,
            `Okay. Heavy situation, lighter approach — ready?`,
        ],
        direct: [
            `Got it. Let's be honest with each other.`,
            `Okay. Let's look at this straight.`,
            `Understood. Let's keep this clear and real.`,
            `I hear you. Let's get to the heart of it.`,
            `Alright — no fluff. What's actually going on?`,
            `Yeah. Let's just say the real thing here.`,
            `Okay. I'm listening. What's the core of it?`,
        ],
    };

    const openersByToneHi: Record<LocalResponseTone, string[]> = {
        calm: [
            `मैं यहीं हूँ।`,
            `चलो इसे धीरे से देखते हैं।`,
            `ठीक है। हम इसे आराम से लेते हैं।`,
            `मैं तुम्हारे साथ हूँ। एक-एक हिस्सा देखते हैं।`,
            `कोई जल्दी नहीं — मैं सुन रहा हूँ।`,
            `रुको, एकदम से नहीं — साथ में चलते हैं।`,
            `तुम्हारे साथ हूँ, हर कदम पर।`,
            `सब कुछ एक साथ नहीं — पहले थोड़ा साँस लेते हैं।`,
            `ठीक है — कोई अचानक नहीं। मैं यहीं हूँ।`,
            `आओ, एक-एक चीज़ देखते हैं।`,
            `साँस लो थोड़ी। मैं कहीं नहीं जा रहा।`,
            `कोई बात नहीं — मैं यहीं हूँ। कुछ बोलो।`,
        ],
        supportive: [
            `मैं तुम्हारे साथ हूँ।`,
            `मैं सुन रहा हूँ।`,
            `ठीक है — मैं यहीं हूँ।`,
            `अच्छा हुआ तुमने बताया।`,
            `समझ गया। मैं सुन रहा हूँ।`,
            `यह बात तुमने शेयर की, यह ज़रूरी था।`,
            `दिल से सुन रहा हूँ।`,
            `तुमने सही किया बात करते हुए।`,
            `मैं यहाँ हूँ — और कहीं नहीं।`,
            `बोलो — मैं पूरी तरह सुन रहा हूँ।`,
            `यह कहना आसान नहीं था। शुक्रिया।`,
            `तुम सही जगह आए।`,
            `मैं सिर्फ सुन रहा हूँ — कोई जज नहीं।`,
        ],
        practical: [
            `ठीक है। चलो इसे साफ नज़र से देखते हैं।`,
            `समझ गया। इसे एक-एक स्टेप में लेते हैं।`,
            `चलो इसे संभालते हैं और देखते हैं क्या सबसे ज़रूरी है।`,
            `मैं साथ हूँ। इसे सिंपल रखते हैं।`,
            `ठीक है। पहले एक कदम लेते हैं।`,
            `चलो एक-एक चीज़ करते हैं — शुरू करते हैं।`,
            `एक उपयोगी हिस्सा पकड़ कर चलते हैं।`,
            `सिंपल रखते हैं — पहले क्या है, वो देखते हैं।`,
        ],
        coach: [
            `ठीक है — मैं साथ हूँ। पहले इसे संभालते हैं।`,
            `समझ गया। हम इसे स्टेप बाय स्टेप निकालेंगे।`,
            `चलो थोड़ा धीरे होते हैं और फुटिंग पकड़ते हैं।`,
            `मैं सुन रहा हूँ। इसे एक-एक हिस्सा देखते हैं।`,
            `चलो एक फुटिंग पकड़ कर शुरू करते हैं।`,
            `एक स्थिर जगह ढूँढते हैं पहले।`,
            `मैं साथ हूँ। चलो अगला काम ढूँढते हैं।`,
            `हाँ। पहले स्थिर होते हैं, फिर आगे।`,
        ],
        "gentle-humor": [
            `ठीक है — मैं यहीं हूँ।`,
            `हम्म, सुन रहा हूँ।`,
            `समझ गया। मैं साथ हूँ।`,
            `चलो, इसे थोड़ा हल्का बनाते हैं — एक छोटा स्टेप करके।`,
            `ठीक है यार — एक-एक चीज़।`,
            `चलो थोड़ा हल्का करते हैं, बिना घबराए।`,
            `हाँ यार — बोल दो खुल के।`,
            `मैं यहीं हूँ, कोई जल्दी नहीं।`,
        ],
        direct: [
            `ठीक है। मैं साथ हूँ।`,
            `चलो इसे सीधे देखते हैं।`,
            `समझ गया। इसे स्थिर रखते हैं।`,
            `मैं सुन रहा हूँ। सीधे मुद्दे पर आते हैं।`,
            `अच्छा। सच में बात करते हैं।`,
            `मैं सीधे काम पे आता हूँ।`,
            `बोल दो — मैं यहीं हूँ।`,
            `चलो साफ बात करते हैं।`,
        ],
    };

    const openersByToneBn: Record<LocalResponseTone, string[]> = {
        calm: [
            `আমি আছি তোমার সাথে।`,
            `চলো এটা আস্তে আস্তে দেখি।`,
            `ঠিক আছে। এটা নরম ভাবে নিই।`,
            `আমি তোমার সাথে আছি। এক এক করে দেখি।`,
            `কোনো তাড়াতাড়ি নেই — আমি শুনছি।`,
            `ধীরে ধীরে — একটা একটা করে।`,
            `তুমি বলতে থাকো, আমি শুনছি।`,
            `আমার কাছে থাকো, কোনো রাশ নেই।`,
            `ঠিক আছে — কোনো আচমকা নয়। আমি এখানে আছি।`,
            `চলো, এক এক করে দেখি।`,
            `একটু শ্বাস নাও। আমি কোথাও যাচ্ছি না।`,
            `কোনো ব্যাপার নয় — আমি এখানে আছি। কিছু বলো।`,
        ],
        supportive: [
            `আমি তোমার সাথে আছি।`,
            `আমি শুনছি।`,
            `ঠিক আছে — আমি এখানেই আছি।`,
            `ভালো করেছো যে বলেছো।`,
            `বুঝতে পারছি।`,
            `এই কথাটা শেয়ার করার জন্য ধন্যবাদ।`,
            `মনের কথাটা বললে ভালোই হয়।`,
            `আমি এখানেই আছি — কোথাও যাচ্ছি না।`,
            `তুমি ঠিকই করেছো বলতে এসে।`,
            `বলো — আমি পুরো মনে শুনছি।`,
            `এটা বলা সহজ ছিল না। ধন্যবাদ।`,
            `তুমি ঠিক জায়গায় এসেছো।`,
            `আমি শুধু শুনছি — কোনো বিচার নেই।`,
        ],
        practical: [
            `ঠিক আছে। চলো এটা পরিষ্কার ভাবে দেখি।`,
            `বুঝলাম। এটা এক এক স্টেপে নেবো।`,
            `চলো এটা সামলাই আর দেখি কী বেশি জরুরি।`,
            `আমি আছি। এটা সিম্পল রাখি।`,
            `ঠিক আছে। আগে একটা কদম নিই।`,
            `চলো এক এক করে করি — শুরু করি।`,
            `একটা উপযোগী অংশ ধরে চলবো।`,
            `সিম্পল রাখি — আগে কী, সেটা দেখি।`,
        ],
        coach: [
            `ঠিক আছে — আমি আছি। আগে এটা স্টেডি করি।`,
            `বুঝলাম। এটা স্টেপ বাই স্টেপ নিয়ে যাবো।`,
            `চলো একটু আস্তে হয়ে ফুটিং টা ধরি।`,
            `আমি শুনছি। এটা এক এক করে দেখি।`,
            `চলো একটা ফুটিং ধরে শুরু করি।`,
            `আগে একটা স্থিতিশীল জায়গা খুঁজবো।`,
            `আমি আছি। চলো পরের কাজ খুঁজবো।`,
            `হ্যাঁ। আগে স্টেডি হই, তারপর এগাই।`,
        ],
        "gentle-humor": [
            `ঠিক আছে — আমি আছি।`,
            `হুম, আমি শুনছি।`,
            `বুঝলাম। আমি এখানেই আছি।`,
            `চলো এটা একটু হালকা করে নিই — একটা ছোটো স্টেপ দিয়ে।`,
            `ঠিক আছে — এক এক করে।`,
            `চলো একটু হালকা করি, না ঘাবড়ে।`,
            `হ্যাঁ — খুলে বলো।`,
            `আমি এখানে আছি, কোনো তাড়াতাড়ি নেই।`,
        ],
        direct: [
            `ঠিক আছে। আমি আছি।`,
            `চলো এটা সোজা ভাবে দেখি।`,
            `বুঝলাম। এটা স্টেডি রাখি।`,
            `আমি শুনছি। সোজা কথায় আসি।`,
            `আচ্ছা। সোজা কথা বলি।`,
            `সোজা কাজে আসছি।`,
            `বলো — আমি এখানে আছি।`,
            `চলো পরিষ্কার কথা বলি।`,
        ],
    };

    const openersByToneTa: Record<LocalResponseTone, string[]> = {
        calm: [
            `Naan unga kooda irukken.`,
            `Idha konjam nidhana ma paakalam.`,
            `Sari. Idha mellaga eduthukalam.`,
            `Naan unga kooda irukken. Oru oru paguthiya paakalam.`,
        ],
        supportive: [
            `Naan unga kooda irukken.`,
            `Naan ketkaren.`,
            `Sari — naan inga irukken.`,
            `Neenga sonnadhu nalladhu.`,
            `Purinjidhu.`,
        ],
        practical: [
            `Sari. Idha clear aa paakalam.`,
            `Purinjidhu. Idha step by step eduthukalam.`,
            `Idha konjam steady pannitu mukkiyama irukkaradhu paakalam.`,
            `Naan kooda irukken. Idha simple aa vaikkalam.`,
        ],
        coach: [
            `Sari — naan kooda irukken. Mothalla idha steady pannalam.`,
            `Purinjidhu. Idha step by step paathukalam.`,
            `Konjam nidhana ma poi footing pidikkalam.`,
            `Naan ketkaren. Oru oru paguthiya paakalam.`,
        ],
        "gentle-humor": [
            `Sari — naan inga irukken.`,
            `Hmm, naan ketkaren.`,
            `Purinjidhu. Naan kooda irukken.`,
            `Idha konjam light aa eduthukalam — oru chinna step la.`,
        ],
        direct: [
            `Sari. Naan kooda irukken.`,
            `Idha straight aa paakalam.`,
            `Purinjidhu. Idha steady aa vaikkalam.`,
            `Naan ketkaren. Neraya sutti podaama point ku varalam.`,
        ],
    };

    const openersByToneTe: Record<LocalResponseTone, string[]> = {
        calm: [
            `Nenu mee tho unnaanu.`,
            `Idi konchem mellaga chuddam.`,
            `Sare. Idi mellaga teesukundam.`,
            `Nenu mee tho unnaanu. Oka oka bhaagam ga chuddam.`,
        ],
        supportive: [
            `Nenu mee tho unnaanu.`,
            `Nenu vintunnaanu.`,
            `Sare — nenu ikkade unnaanu.`,
            `Meeru cheppadam manchidi.`,
            `Ardham ayyindi.`,
        ],
        practical: [
            `Sare. Idi clear ga chuddam.`,
            `Ardham ayyindi. Idi step by step teesukundam.`,
            `Idi konchem steady chesi mukhyamaina vishayam chuddam.`,
            `Nenu mee tho unnaanu. Idi simple ga unchukundam.`,
        ],
        coach: [
            `Sare — nenu mee tho unnaanu. Mundu idi steady cheddam.`,
            `Ardham ayyindi. Idi step by step chuddam.`,
            `Konchem nidhana ga veldaam, footing pattukundam.`,
            `Nenu vintunnaanu. Oka oka bhaagam ga chuddam.`,
        ],
        "gentle-humor": [
            `Sare — nenu ikkade unnaanu.`,
            `Hmm, nenu vintunnaanu.`,
            `Ardham ayyindi. Nenu mee tho unnaanu.`,
            `Idi konchem light ga teesukundam — oka chinna step tho.`,
        ],
        direct: [
            `Sare. Nenu mee tho unnaanu.`,
            `Idi direct ga chuddam.`,
            `Ardham ayyindi. Idi steady ga unchukundam.`,
            `Nenu vintunnaanu. Sutralu lekunda point ki veddam.`,
        ],
    };

    const validationsEn: Record<typeof signal, string[]> = {
        sad: [
            `That sounds really painful.`,
            `That kind of hurt doesn't just go away on its own.`,
            `I'm sorry you're going through this.`,
            `That's genuinely hard — not just a little hard.`,
            `What you're feeling makes complete sense.`,
            `You didn't deserve that.`,
            `That's not a small thing — that's real weight.`,
            `I can hear how much this is sitting on you.`,
            `Pain like this doesn't stay neat — it spills into everything.`,
            `Something this heavy deserves to be taken seriously, not pushed aside.`,
            `Of course that hurts. That would hurt anyone.`,
            `It makes sense that this is still with you.`,
        ],
        anxious: [
            `That sounds like your mind is running at full speed.`,
            `That kind of pressure is exhausting to live inside.`,
            `It makes complete sense you'd feel on edge with that.`,
            `That's a lot of uncertainty to hold at once.`,
            `Anxiety about this is a very human response.`,
            `Your nervous system is reacting to something real.`,
            `When everything feels uncertain, the mind doesn't know where to land — and that's exhausting.`,
            `That low-grade hum of dread takes more out of you than people realize.`,
            `Of course your mind keeps circling it. That's what anxiety does — it won't let things rest.`,
            `That kind of pressure lives in the body too, not just the mind.`,
            `You're not overthinking — something real is happening and your system knows it.`,
        ],
        angry: [
            `That anger makes a lot of sense.`,
            `Something real happened here — that frustration is valid.`,
            `I'd feel that way too.`,
            `Yeah — that's genuinely unfair.`,
            `That kind of thing gets under anyone's skin.`,
            `It's okay to be angry about this.`,
            `That anger is pointing at something real — it's not just noise.`,
            `Of course you're frustrated. Anyone would be.`,
            `Sometimes anger is the clearest signal that something mattered and got broken.`,
            `You're not overreacting. This was worth being upset about.`,
            `Yeah. That crossed a line — it makes sense you're feeling this way.`,
        ],
        tired: [
            `That kind of exhaustion goes deeper than sleep can fix.`,
            `You've been holding a lot for a long time.`,
            `No wonder your energy is low — this is a lot.`,
            `That kind of tired builds up quietly and then hits all at once.`,
            `You're allowed to be worn out by this.`,
            `That's a real kind of depletion, not just tiredness.`,
            `That bone-level tired — when even rest doesn't feel like enough.`,
            `It sounds like you've been running on empty for a while.`,
            `Sometimes the body just says "I've been carrying this too long."`,
            `That kind of tiredness isn't weakness — it's what happens when you give too much for too long.`,
            `It makes sense your system is slowing down. It's asking you to listen.`,
        ],
        okay: [
            `I'm here — what would you like to talk about?`,
            `Tell me a little more.`,
            `What's been on your mind lately?`,
            `I'm listening — take whatever direction feels right.`,
            `What's the main thing you want to explore today?`,
            `I'm in no rush. What's on your mind?`,
            `Feel free to share whatever's there — big or small.`,
            `What would feel good to talk through today?`,
        ],
    };

    const carryValidationsEn = [
        `This is still with you — I can feel that.`,
        `It sounds like this hasn't settled yet, and that makes sense.`,
        `You're still in the middle of this, aren't you.`,
        `This hasn't left you. Let's stay with it a little longer.`,
        `Something about this keeps coming back up for you.`,
    ];

    const validationsHi: Record<typeof signal, string[]> = {
        sad: [
            `यह सच में बहुत दर्द देता है।`,
            `यह ऐसा दर्द नहीं होता जो अपने आप ठीक हो जाए।`,
            `मुझे अफ़सोस है कि तुम इससे गुज़र रहे हो।`,
            `यह सच में मुश्किल है — सिर्फ थोड़ी नहीं, बहुत ज़्यादा।`,
            `जो तुम फ़ील कर रहे हो, वो बिल्कुल समझ में आता है।`,
            `तुम इसके हकदार नहीं थे।`,
            `तुम अकेले नहीं हो इस दर्द में।`,
            `यह टूटा हुआ फ़ील करना बिल्कुल समझ में आता है।`,
            `इस दर्द को अंदर रखना बहुत मुश्किल होता है।`,
            `ऐसा कुछ होना सच में गलत था।`,
            `यह अंदर तक जाता है — मैं समझता हूँ।`,
        ],
        anxious: [
            `लगता है दिमाग पूरी स्पीड में चल रहा है।`,
            `इस तरह का प्रेशर अंदर से बहुत थका देता है।`,
            `यह सब होते हुए एज पर रहना बिल्कुल समझ में आता है।`,
            `एक साथ इतनी सारी अनिश्चितता संभालना बहुत भारी होता है।`,
            `इस पर एंग्ज़ियस रहना एक बिल्कुल इंसानी प्रतिक्रिया है।`,
            `तुम्हारा नर्वस सिस्टम किसी असली चीज़ पर रिएक्ट कर रहा है।`,
            `दिमाग जब ऐसे चक्कर में पड़ जाता है, तब चैन नहीं मिलता।`,
            `यह जो अंदर से डर सा लगता है, वो बिल्कुल असली होता है।`,
            `अनिश्चितता में रहना बहुत थका देता है — शरीर भी महसूस करता है।`,
            `तुम ओवरथिंक नहीं कर रहे — तुम्हारा सिस्टम कुछ असली पे रिएक्ट कर रहा है।`,
            `यह प्रेशर सिर्फ दिमाग में नहीं — शरीर में भी रहता है।`,
        ],
        angry: [
            `यह गुस्सा बिल्कुल समझ में आता है।`,
            `कुछ असल में हुआ है — यह फ्रस्ट्रेशन बिल्कुल सही है।`,
            `मैं भी ऐसा ही फ़ील करता।`,
            `हाँ — यह सच में गलत है।`,
            `इस तरह की बात किसी को भी अंदर तक जलाती है।`,
            `इस पर गुस्सा होना बिल्कुल ठीक है।`,
            `यह गुस्सा किसी असली चीज़ की तरफ इशारा कर रहा है।`,
            `तुम ओवररिएक्ट नहीं कर रहे — यह होना ही था।`,
            `कभी-कभी गुस्सा सबसे सीधा सिग्नल होता है कि कुछ टूट गया।`,
            `हाँ — यह लाइन क्रॉस हो गई। यह महसूस करना सही है।`,
        ],
        tired: [
            `यह थकान सिर्फ नींद से ठीक नहीं होती।`,
            `तुम बहुत लंबे वक्त से बहुत कुछ संभाल रहे हो।`,
            `इस सब में एनर्जी कम होना तो बनता ही है।`,
            `यह थकान धीरे-धीरे जमा होती है, फिर एक साथ हिट करती है।`,
            `तुम्हें इससे थके रहने का पूरा हक है।`,
            `यह सच में खत्म हो जाने की फ़ीलिंग है, सिर्फ थकान नहीं।`,
            `ऐसी थकान तब होती है जब बहुत ज़्यादा देते हो बहुत देर तक।`,
            `लगता है शरीर बोल रहा है कि मैं यह बहुत देर से उठा रहा हूँ।`,
            `ऐसी थकान कमज़ोरी नहीं — यह तब होता है जब बहुत ज़्यादा संभाला हो।`,
            `कभी-कभी रेस्ट भी काफी नहीं लगता — और वो बिल्कुल असली फ़ीलिंग है।`,
        ],
        okay: [
            `थोड़ा और बताओ।`,
            `मैं साथ हूँ — क्या चल रहा है?`,
            `मैं सुन रहा हूँ। अभी तुम्हारे अंदर सबसे ज़्यादा क्या बैठा है?`,
            `ठीक है। अभी दिमाग में सबसे बड़ी बात क्या है?`,
            `क्या चल रहा है — कुछ बोलो ना।`,
            `मैं यहीं हूँ — जो भी मन में आए बोलो।`,
            `आज का सबसे भारी क्या है?`,
            `क्या है जो अंदर घूम रहा है अभी?`,
        ],
    };

    const carryValidationsHi = [
        `यह अभी भी तुम्हारे साथ है — यह मैं महसूस कर सकता हूँ।`,
        `लगता है यह बात अभी भी सेटल नहीं हुई है, और यह समझ में आता है।`,
        `तुम अभी भी इसके बीच में हो, नहीं?`,
        `यह तुम्हें छोड़ने नहीं दे रहा। थोड़ी देर और इसके साथ रहते हैं।`,
        `कुछ इस बारे में बार-बार सामने आ जाता है तुम्हारे लिए।`,
    ];

    const validationsBn: Record<typeof signal, string[]> = {
        sad: [
            `এটা সত্যি খুব ব্যথা দিচ্ছে।`,
            `এই রকম কষ্ট নিজে নিজে ঠিক হয়ে যায় না।`,
            `খারাপ লাগছে যে তুমি এটা দিয়ে যাচ্ছো।`,
            `এটা সত্যি কষ্টকর — একটু নয়, অনেক বেশি।`,
            `তুমি যে ফিল করছো সেটা খুব স্বাভাবিক।`,
            `তুমি এটা পাওয়ার যোগ্য ছিলে না।`,
            `তুমি এই দুখে একলা নও।`,
            `এই ভেঙে পড়া ফিল টা খুব স্বাভাবিক।`,
            `এই কষ্ট ভেতরে রাখা খুব কষ্টকর।`,
            `এই রকম কিছু হওয়া সত্যি অন্যায় ছিল।`,
            `এটা ভেতর অবধি যায় — আমি বুঝতে পারছি।`,
        ],
        anxious: [
            `মনে হচ্ছে মাথাটা পুরো স্পিডে চলছে।`,
            `এই ধরনের প্রেশার ভেতর থেকে খুব ক্লান্ত করে।`,
            `এটা নিয়ে এজ ফিল করা মোটেই খুব স্বাভাবিক।`,
            `এক সাথে এতো অনিশ্চয়তা সামলানো খুব কষ্টকর।`,
            `এটা নিয়ে উদ্বিগ্ন থাকা একটা মানবিক প্রতিক্রিয়া।`,
            `তোমার নার্ভাস সিস্টেম কোনো আসল বিষয় থেকে রিয়েক্ট করছে।`,
            `মাথা যখন এই চক্রে পড়ে যায়, তখন বিশ্রাম পাওয়া যায় না।`,
            `এই যে ভেতর থেকে ভয় ভয় লাগে, সেটা পুরো আসল।`,
            `অনিশ্চিতায় থাকা খুব ক্লান্ত করে — শরীরও অনুভব করে।`,
            `তুমি অতিরিক্ত চিন্তা করছো না — তোমার সিস্টেম কোনো আসল বিষয়ে রিয়েক্ট করছে।`,
            `এই প্রেশার শুধু মাথায় নয় — শরীরেও থাকে।`,
        ],
        angry: [
            `এই রাগটা মোটেই খুব বোঝা যায়।`,
            `আসল কিছু ঘটেছে — এই ফ্রাস্ট্রেশনটা সঠিক।`,
            `আমিও ওই রকম ফিল করতাম।`,
            `হ্যাঁ — এটা সত্যি অন্যায়।`,
            `এই রকম ব্যাপার কারো না কারো গা জ্বালিয়ে দিতে পারে।`,
            `এটা নিয়ে রেগে থাকা বিলকুল ঠিক।`,
            `এই রাগটা কোনো আসল বিষয়ের দিকে ইশারা করছে।`,
            `তুমি ওভাররিয়েক্ট করছো না — এটা হওয়ার কথা ছিলই।`,
            `কখনো কখনো রাগটা সবার চেয়ে সোজা সিগনাল হয় যে কিছু ভেঙে গেছে।`,
            `হ্যাঁ — এটা লাইন ক্রস করেছে। এই ফিল টা সঠিক।`,
        ],
        tired: [
            `এই ক্লান্তি শুধু ঘুম থেকে ঠিক হয় না।`,
            `তুমি অনেক দিন ধরে অনেক কিছু সামলাচ্ছো।`,
            `এতো সব নিয়ে এনার্জি কম হবে এটা তো বোঝা যায়।`,
            `এই রকম ক্লান্তি আস্তে আস্তে জমা হয়, তারপর একদিনে লাগে।`,
            `তুমি এটা নিয়ে ক্লান্ত থাকতে পারো — সেটা ঠিক।`,
            `এটা আসল রকম নিঃশেষ হয়ে যাওয়া, শুধু ক্লান্তি নয়।`,
            `এই রকম ক্লান্তি তখন হয় যখন অনেক দিন ধরে অনেক বেশি দিয়ে থাকো।`,
            `মনে হচ্ছে শরীর বলছে আমি অনেক দিন ধরে এটা বয়ে আসছি।`,
            `এই রকম ক্লান্তি দুর্বলতা নয় — এটা তখন হয় যখন অনেক সামলেছো।`,
            `কখনো কখনো বিশ্রামও যথেষ্ট লাগে না — আর সেটা পুরো আসল ফিল।`,
        ],
        okay: [
            `আরো একটু বলো।`,
            `কী হচ্ছে একটু বলবে?`,
            `এখন তোমার মধ্যে সবচেয়ে বেশি কী বসে আছে?`,
            `এখন মাথায় সবচেয়ে বড়ো কথাটা কী?`,
            `কী হচ্ছে — একটু বলো না।`,
            `আমি এখানে আছি — যেটা মন চায় বলো।`,
            `আজকের সবচেয়ে ভারীটা কী?`,
            `কী আছে যে এখন ভেতরে ঘুরছে?`,
        ],
    };

    const carryValidationsBn = [
        `এটা এখনো তোমার সাথে আছে — আমি সেটা অনুভব করতে পারছি।`,
        `মনে হচ্ছে এটা এখনো সেটল হয়নি, আর সেটা বোঝা যায়।`,
        `তুমি এখনো এটার মাঝখানে আছো, তাই না?`,
        `এটা তোমাকে ছাড়তে দিচ্ছে না। আরো একটু এর সাথে থাকি।`,
        `এটা নিয়ে কিছু বার বার ফিরে আসে তোমার কাছে।`,
    ];

    const validationsTa: Record<typeof signal, string[]> = {
        sad: [
            `Idhu romba vedanayaa irukku.`,
            `Indha maadhiri vali thane thane thedhi kidaikkaadhu.`,
            `Neenga idha vedutthukittu irukkeengalaa, enna dukham.`,
            `Idhu nijamaa kashtam — konjam illai, romba.`,
            `Neenga feel panradhu romba natural.`,
            `Neenga idha deserve pannala.`,
        ],
        anxious: [
            `Unga manas romba vegama paravikalamma irukku.`,
            `Indha maadhiri pressure orey kashtam.`,
            `Ippadi irundha edge aa feel panna romba saadharanam.`,
            `Orey nerathula indha uncertainty teesukovadam kashtam.`,
            `Idhai pathi anxious aa irukka romba manidhana prathikiriyai.`,
            `Unga nervous system ondhira nijama nadhakkara visayathai pathi react pannudhu.`,
        ],
        angry: [
            `Indha koabam romba puriyudhu.`,
            `Idhu nija visayam — indha frustration theveeyam.`,
            `Naanum adhey maari feel pannirupen.`,
            `Aama — idhu nijamaa anjaabu.`,
            `Indha maadhiri vishayam yaarkum kovam varum.`,
            `Idhai pathi kovam padadhu okay.`,
        ],
        tired: [
            `Indha thezippu thookkathaal maatrum sari aagaadhu.`,
            `Neenga nalla kaalam dhara edhayum vaithu vandheenga.`,
            `Itho daiyaa energy kumayudhe — enna panna poreenga.`,
            `Indha maadhiri thalivam mella jama aagi oru saariley varudhu.`,
            `Indha visayatthal thezittu irukkam okay.`,
            `Idhu asala reethi thadaipattadhu, vaazhkaiyil thezippu maatrum illai.`,
        ],
        okay: [
            `Konjam innum sollunga.`,
            `Enna nadakkudhu konjam solreengalaa?`,
            `Ippo ungalukku ullae romba weight aa irukkiradhu enna?`,
            `Ippo unga manasula mukkiyama irukkira vishayam enna?`,
        ],
    };

    const carryValidationsTa = [
        `Idhu ekhanum ungaloduye irukku — enakku theriyudhu.`,
        `Idhu innam settle aagala pola theriyudhu, adhu saradhaan.`,
        `Neenga innam indha naduvile irukkeenga, illaiya.`,
        `Idhu ungalai vidalai. Konjam nera idhuoduve irundiduvom.`,
        `Indha vishayathal oru vidam baar baar thirumbi varudhu.`,
    ];

    const validationsTe: Record<typeof signal, string[]> = {
        sad: [
            `Idi nijamga chaala noppiga undi.`,
            `Ee rakamaina noppi tananukune thaggadu.`,
            `Meeru idi vedutunnanduku naaku dukkhanga undi.`,
            `Idi nijamga kashtam — konjam kaadu, chaala.`,
            `Meeru feel avutunnattu nijamgane artham avutondi.`,
            `Meeru dee deserve cheyyaledu.`,
        ],
        anxious: [
            `Manas chaala veganga parigettunnattu anipistundi.`,
            `Ee rakamaina tension inside nundi chaala ashaantiga untundi.`,
            `Ee saaye edge ga feel aavadaniki reason undi.`,
            `Okasaari inta uncertainty teesukovadam chaala kashtam.`,
            `Deenikosam anxious ga undadam chaala manavadam.`,
            `Mee nervous system nijamayna vishayaaniki respond avutundi.`,
        ],
        angry: [
            `Ee kopam nijamga artham avutondi.`,
            `Ikkade nijamayna vishayam jarigindi — ee frustration valid.`,
            `Nenu kuda ala feel ayye vaadini.`,
            `Avunu — idi nijamga anyaayam.`,
            `Ee rakamaina vishayam evarikaina kashtam ga anipistundi.`,
            `Deekosam kopanga undadam okay.`,
        ],
        tired: [
            `Ee ayaasam nidra tho maatrame poledhu.`,
            `Meeru chaala kaalam nundi chaala moostunnaaru.`,
            `Inta load undaga energy thaggadanikee artham undi.`,
            `Ee tiredness mellaga perugutundi, apudu okkaasaari gelustundi.`,
            `Idani vaalla ayyipoyindu — adhi okay.`,
            `Idi nijamaina depletion, kevaalam nidra raakapovadam kaadu.`,
        ],
        okay: [
            `Konchem inka cheppandi.`,
            `Em jarugutundo konchem chepthaaraa?`,
            `Ippudu meelo ekkuvaga bharam ga anipistondi enti?`,
            `Ippudu mee manasulo mukhyamaina vishayam enti?`,
        ],
    };

    const carryValidationsTe = [
        `Idi ippudu kuda mee tho undi — naaku ardham avutondi.`,
        `Idi ippudu settle kaaledu ani anipistundi, adhi sahajanme.`,
        `Meeru ippudu kuda idhi madhyalo unnaru, kaadu aa?`,
        `Idi mimmalni vadaladu. Inkaa konjam sepu deenitho uundama.`,
        `Oka vidhanga idi mee daggara marchikochheenu.`,
    ];

    const reflectLinesEn = [
        keyTopic ? `You mentioned ${keyTopic} — what part of that feels the most pressing right now?` : `What part of this is sitting with you most right now?`,
        `What's the piece of this that feels hardest to let go of?`,
        `If you had to pick just one thing that's bothering you most — what would it be?`,
        `What do you wish felt different about this situation?`,
        `What's the part of this that's been hardest to say out loud?`,
        signal === "sad"
            ? `What's hurting the most right now — is it the situation itself, or something underneath it?`
            : signal === "anxious"
                ? `What's the one thing that feels most out of your control right now?`
                : signal === "angry"
                    ? `What would need to change for this to feel even a little more bearable?`
                    : signal === "tired"
                        ? `When did you last feel like you could genuinely rest — even for a moment?`
                        : `What's the thing you haven't quite been able to say yet?`,
        `What does this feel like in your body right now — where do you feel it most?`,
        keyTopic
            ? `The ${keyTopic} piece — is that the part that's been with you the longest?`
            : `Has this been building up for a while, or did something specific trigger it?`,
        `If you could change just one thing about this right now, what would it be?`,
        `What's the part of this you're least sure how to handle?`,
    ];

    const reflectLinesHi = [
        keyTopic ? `तुमने ${keyTopic} की बात की — अभी उसमें सबसे ज़्यादा क्या दबा रहा है?` : `इसमें अभी सबसे ज़्यादा क्या महसूस हो रहा है?`,
        `इसमें सबसे ज़्यादा uncomfortable क्या लग रहा है?`,
        `अगर एक ही चीज़ चुननी हो जो सबसे ज़्यादा परेशान कर रही हो — वो क्या होगी?`,
        `तुम चाहते हो इस situation में क्या अलग होता?`,
        signal === "sad"
            ? `अभी सबसे ज़्यादा क्या दर्द दे रहा है — situation खुद, या कुछ उसके नीचे?`
            : signal === "anxious"
                ? `एक चीज़ जो बिल्कुल control से बाहर लग रही है — वो क्या है?`
                : signal === "angry"
                    ? `क्या बदलेगा तो यह थोड़ा और सहने लायक लगेगा?`
                    : signal === "tired"
                        ? `आखिरी बार कब genuinely आराम महसूस हुआ था — एक पल के लिए भी?`
                        : `कुछ जो अभी तक पूरी तरह कह नहीं पाए — वो क्या है?`,
        `यह अंदर कब से build up हो रहा था?`,
        `अगर सिर्फ एक चीज़ बदल सकती — वो क्या होती?`,
        `क्या है जो अभी सबसे मुश्किल बोल पाना लग रहा है?`,
        `तुम्हारा body अभी क्या कह रहा है — कहाँ feel हो रहा है यह सब?`,
        keyTopic
            ? `${keyTopic} वाला हिस्सा — वो सबसे ज़्यादा कितने देर से है?`
            : `क्या यह धीरे-धीरे बढ़ा, या कुछ specific हुआ?`,
    ];

    const reflectLinesBn = [
        keyTopic ? `তুমি ${keyTopic} এর কথা বললেছ — সেটার মধ্যে এখন সবচেয়ে কী লাগছে?` : `এই বিষয়টার মধ্যে এখন সবচেয়ে বেশি কী মনে হচ্ছে?`,
        `এইটার মধ্যে সবচেয়ে বেশি uncomfortable কী লাগছে?`,
        `যদি একটা জিনিস চলতে হয় যেটা সবচেয়ে বেশি ভাসছে — সেটা কী?`,
        `তুমি চাইতে এই অবস্থাটা কীভাবে আলাদা হতো?`,
        signal === "sad"
            ? `এখন সবচেয়ে বেশি কী ব্যথা দিচ্ছে — অবস্থানটা, নাকি তার নীচে কিছু?`
            : signal === "anxious"
                ? `একটা বিষয় যেটা পুরো control এর বাইরে লাগছে — সেটা কী?`
                : signal === "angry"
                    ? `কী বদলালে এটা একটু সহনীয় হতো?`
                    : signal === "tired"
                        ? `শেষ কখন genuinely বিশ্রাম পেয়েছিলে — একটু হলেও?`
                        : `কী আছে যেটা এখনো পুরো বলা হয়নি?`,
        `এই অবস্থানটা কতো দিন ধরে জমা হচ্ছিল?`,
        `যদি শুধু একটা জিনিস বদলাতে পারতাম — সেটা কী হতো?`,
        `কী আছে যেটা এখন সবচেয়ে কষ্টকর বলতে লাগছে?`,
        `তোমার শরীর এখন কী বলছে — কোথায় অনুভব হচ্ছে সব?`,
        keyTopic
            ? `${keyTopic} টা — সেটা কি সবচেয়ে বেশি কতদিন ধরে আছে?`
            : `এটা কি আস্তে আস্তে বেড়েছে, না কোনো নির্দিষ্ট কিছু ঘটেছে?`,
    ];

    const nextStepLinesEn = [
        `We can keep talking through this, or find one small thing to try — whichever feels right.`,
        `Some people need to say it all out loud first. Others want a plan. Where are you at?`,
        `We can keep unpacking this, or find one small move. What feels more useful right now?`,
        `I'm with you on this — whether that's talking it through or finding something concrete to do next.`,
        `Do you want to keep going deeper into this, or would it help to think about what's next?`,
        `What would feel like relief right now — talking more, or finding one small thing to do?`,
        `We don't have to solve it all. What's the one thing that would make today a little lighter?`,
        `Is there something specific you need from me right now — just to listen, or to think through options?`,
    ];

    // Listening-only extras — used when the user is venting.
    // Statements only, no questions, no binary choices.
    const listeningOnlyExtrasEn = [
        `You don't have to figure this out right now.`,
        `I'm not going anywhere. Say as much or as little as you need.`,
        `You're allowed to feel all of this.`,
        `There's no right way to process this — just keep going.`,
        `You don't have to wrap this up neatly.`,
    ];

    const listeningOnlyExtrasHi = [
        `अभी इसे figure out करने की ज़रूरत नहीं।`,
        `मैं यहीं हूँ। जितना चाहते हो, उतना बोलो — ज़्यादा या कम।`,
        `तुम यह सब feel कर सकते हो — कोई बात नहीं।`,
        `इसे neatly wrap up करने की कोई ज़रूरत नहीं।`,
        `जो भी feel हो रहा है — सब सही है।`,
        `जब तक चाहते हो — मैं यहीं हूँ।`,
    ];

    const listeningOnlyExtrasBn = [
        `এখন এটা figure out করতে হবে না।`,
        `আমি এখানে আছি। যতোটা ইচ্ছা হয় বলো — বেশি না কম।`,
        `তুমি সব কিছু feel করতে পারো — কোনো problem নেই।`,
        `এটা neat করে wrap up করতে হবে না।`,
        `যে কিছু feel করছো — সব ঠিক আছে।`,
        `যতক্ষণ চাও — আমি এখানে আছি।`,
    ];

    const listeningOnlyExtrasTa = [
        `Ippovum idha figure out panna vendam.`,
        `Naan engum poga matten. Venum pothu pesunga — zyada illai kammiya.`,
        `Neenga feel panra yellam feel pannalam — paravaillai.`,
        `Idha neatly wrap up panna vendam illai.`,
    ];

    const listeningOnlyExtrasTe = [
        `Ippudu dhinni figure out cheyaalsina avasaram ledu.`,
        `Nenu ikkade unnaanu. Yekkuva alleda kammu alleda cheppukondi.`,
        `Meeru anni feel avvadam okay — tappu ledu.`,
        `Idi neat ga wrap up cheyyaalsina avasaram ledu.`,
    ];

    const nextStepLinesHi = [
        `तुम्हें अभी comfort चाहिए, clarity, या next step?`,
        `तुम इससे बात करके हल्का करना चाहते हो, या कुछ practical next करना है?`,
        `क्या इसे खोल कर देखना मदद करेगा, या एक छोटा action चुनना?`,
        `हम तुम्हारी feeling पर ध्यान दें, या अगला क्या कर सकते हो उस पर?`,
        `तुम अभी relief कैसा चाहते हो — ज़्यादा बात करना, या एक छोटा step?`,
        `क्या तुम चाहते हो मैं बस सुनूँ, या options भी सोचें?`,
        `हम इसे खोल सकते हैं, या एक छोटा काम ढूँढ सकते हैं। क्या better लगेगा?`,
        `पूरी चीज़ solve नहीं करनी। आज कौनसी एक चीज़ थोड़ी हल्की करेगा?`,
    ];

    const nextStepLinesBn = [
        `এখন তোমার comfort দরকার, clarity, না একটা next step?`,
        `তুমি এটা বলে হালকা করতে চাও, না পরের practical কিছু করতে চাও?`,
        `এটা একটু খুলে দেখলে ভালো হবে, না একটা ছোট action নেওয়া ভালো?`,
        `আমরা তোমার feeling এ focus করবো, না পরে কী করতে পারো সেটায়?`,
        `তুমি এখন কী রকম relief চাও — আরো কথা বলা, না একটা ছোট step?`,
        `তুমি কি চাও আমি শুধু শুনি, না options ও ভাবি?`,
        `আমরা এটা খুলতে পারি, বা একটা ছোট কাজ খুঁজতে পারি। কোটা ভালো লাগবে?`,
        `সব সমাধান করতে হবে না। আজ একটা জিনিস কী একটু হালকা করবে?`,
    ];

    const extrasByToneEn: Record<LocalResponseTone, string[]> = {
        calm: [
            ``,
            `We can stay with one part for now.`,
            `No need to rush the whole thing.`,
            `We can keep this steady without forcing it.`,
        ],
        supportive: [
            ``,
            `You do not have to carry the whole weight at once.`,
            `We can stay with what feels heaviest first.`,
            `It is okay if this still feels messy.`,
        ],
        practical: [
            ``,
            `Let's only look at what matters first.`,
            `We can keep this workable.`,
            `One useful piece is enough for now.`,
        ],
        coach: [
            ``,
            `Let's find the most workable part first.`,
            `We only need one steady move right now.`,
            `You do not need to untangle everything at once.`,
        ],
        "gentle-humor": [
            ``,
            `We can keep this a little lighter without ignoring it.`,
            `One small shift is enough for now.`,
            `I'm still right here with you.`,
        ],
        direct: [
            ``,
            `Let's keep this clear.`,
            `We can deal with one real part at a time.`,
            `Only the next useful piece matters right now.`,
        ],
    };

    const carryExtrasEn: Record<LocalResponseTone, string[]> = {
        calm: [`We do not have to force this anywhere yet.`, `We can just stay with it for a moment.`],
        supportive: [`You do not have to explain it perfectly right now.`, `I'm still here with you in it.`],
        practical: [`We can keep this simple for now.`, `We only need the next clear piece, not the whole answer.`],
        coach: [`We can steady this before doing anything else.`, `One grounded step later is enough.`],
        "gentle-humor": [`We can keep this soft without making it heavy-er.`, `No need to wrestle the whole thing right now.`],
        direct: [`Let's not overcomplicate it right now.`, `We can stay with the real part first.`],
    };

    const extrasByToneHi: Record<LocalResponseTone, string[]> = {
        calm: [
            ``,
            `अभी सिर्फ एक हिस्सा पकड़ कर चल सकते हैं।`,
            `पूरी बात को एक साथ सँभालने की जल्दी नहीं है।`,
            `इसे बिना force किए steady रखा जा सकता है।`,
        ],
        supportive: [
            ``,
            `तुम्हें सब कुछ एक साथ उठाना नहीं है।`,
            `जो सबसे भारी लग रहा है, पहले उसी के साथ रह सकते हैं।`,
            `अगर सब कुछ अभी भी उलझा लग रहा है, तब भी ठीक है।`,
        ],
        practical: [
            ``,
            `चलो पहले वही देखते हैं जो सबसे ज़रूरी है।`,
            `इसे manageable रख सकते हैं।`,
            `अभी एक काम की चीज़ देखना काफी है।`,
        ],
        coach: [
            ``,
            `चलो पहले सबसे workable हिस्सा ढूँढते हैं।`,
            `अभी सिर्फ एक steady move काफी है।`,
            `तुम्हें सब कुछ एक साथ सुलझाना नहीं है।`,
        ],
        "gentle-humor": [
            ``,
            `इसे हल्का रख सकते हैं बिना ignore किए।`,
            `अभी एक छोटा shift काफी है।`,
            `मैं यहीं हूँ तुम्हारे साथ।`,
        ],
        direct: [
            ``,
            `चलो इसे साफ रखते हैं।`,
            `हम एक real हिस्सा एक बार में देख सकते हैं।`,
            `अभी बस अगला useful हिस्सा काफी है।`,
        ],
    };

    const carryExtrasHi: Record<LocalResponseTone, string[]> = {
        calm: [`अभी इसे कहीं धकेलने की ज़रूरत नहीं है।`, `हम बस थोड़ी देर इसके साथ रह सकते हैं।`],
        supportive: [`तुम्हें इसे perfectly समझाना अभी ज़रूरी नहीं है।`, `मैं अभी भी तुम्हारे साथ हूँ इसमें।`],
        practical: [`अभी इसे simple रखते हैं।`, `हमें पूरा जवाब नहीं, बस अगला साफ हिस्सा देखना है।`],
        coach: [`कुछ करने से पहले इसे steady कर लेते हैं।`, `बाद में एक grounded step काफी होगा।`],
        "gentle-humor": [`इसे हल्का रख सकते हैं बिना उलझाए।`, `अभी पूरी कुश्ती लड़ने की ज़रूरत नहीं है।`],
        direct: [`अभी इसे overcomplicate नहीं करते।`, `पहले real हिस्सा पकड़ते हैं।`],
    };

    const extrasByToneBn: Record<LocalResponseTone, string[]> = {
        calm: [
            ``,
            `এখন শুধু একটা অংশ ধরে থাকলেই হবে।`,
            `সবকিছু একসাথে সামলানোর তাড়া নেই।`,
            `এটাকে জোর না করে steady রাখা যায়।`,
        ],
        supportive: [
            ``,
            `তোমাকে সবটা একসাথে বয়ে নিতে হবে না।`,
            `যেটা সবচেয়ে ভারী লাগছে, আগে সেটার সঙ্গেই থাকি।`,
            `সবকিছু এখনও এলোমেলো লাগলে তাতেও সমস্যা নেই।`,
        ],
        practical: [
            ``,
            `চলো আগে সবচেয়ে দরকারি অংশটাই দেখি।`,
            `এটাকে manageable রাখা যাবে।`,
            `এখন একটা কাজের জিনিস ধরলেই যথেষ্ট।`,
        ],
        coach: [
            ``,
            `চলো আগে সবচেয়ে workable অংশটা খুঁজি।`,
            `এখন শুধু একটা steady move হলেই হবে।`,
            `সবটা একসাথে মেলাতে হবে না।`,
        ],
        "gentle-humor": [
            ``,
            `এটাকে হালকা রাখা যায়, তবু সিরিয়াস থাকাও যাবে।`,
            `এখন একটা ছোট shift হলেই যথেষ্ট।`,
            `আমি এখানেই আছি তোমার সাথে।`,
        ],
        direct: [
            ``,
            `চলো এটাকে পরিষ্কার রাখি।`,
            `একবারে একটা বাস্তব অংশ ধরা যায়।`,
            `এখন শুধু পরের useful অংশটাই যথেষ্ট।`,
        ],
    };

    const carryExtrasBn: Record<LocalResponseTone, string[]> = {
        calm: [`এটাকে এখনই কোথাও ঠেলে নিতে হবে না।`, `আমরা একটু সময় শুধু এটার সাথেই থাকতে পারি।`],
        supportive: [`এখনই একদম ঠিক করে বোঝাতে হবে না।`, `আমি এখনও তোমার সাথেই আছি এতে।`],
        practical: [`এখন এটাকে simple রাখি।`, `পুরো উত্তর না, শুধু পরের পরিষ্কার অংশটাই যথেষ্ট।`],
        coach: [`কিছু করার আগে এটাকে steady করি।`, `পরে একটা grounded step হলেই চলবে।`],
        "gentle-humor": [`এটাকে হালকা রাখা যায়, বেশি জট না বাড়িয়ে।`, `এখন পুরো কুস্তি লড়ার দরকার নেই।`],
        direct: [`এখন এটাকে overcomplicate না করি।`, `আগে বাস্তব অংশটাই ধরি।`],
    };

    const extrasByToneTa: Record<LocalResponseTone, string[]> = {
        calm: [
            ``,
            `Idha mellaga eduthukalam.`,
            `Avasaara padama polaam.`,
            `Idha soft aa steady aa vaikkalam.`,
        ],
        supportive: [
            ``,
            `Neenga idhula thaniya illa.`,
            `Naan pakkathula irukken.`,
            `Idha mellaga eduthukalam.`,
        ],
        practical: [
            ``,
            `Idha step by step paathukalam.`,
            `Idha manageable aa vaikkalam.`,
            `Next chinna piece mattum paathaa pothum.`,
        ],
        coach: [
            ``,
            `Idha step by step paathukalam.`,
            `Next steady move ah kandupidikkalam.`,
            `Neenga ellathayum ore nerathula solve panna vendiyadhu illa.`,
        ],
        "gentle-humor": [
            ``,
            `Idha konjam light aa gentle aa vechukkalam.`,
            `Avasaara illai — oru chinna step pothum.`,
            `Naan inge unga kooda irukken.`,
        ],
        direct: [
            ``,
            `Idha simple aa vaikkalam.`,
            `Oru oru part aa handle pannalam.`,
            `Next clear step dhan ippo thevai.`,
        ],
    };

    const extrasByToneTe: Record<LocalResponseTone, string[]> = {
        calm: [
            ``,
            `Idi mellaga teesukovachu.`,
            `Avasaara padakunda veldaam.`,
            `Idi soft ga steady ga unchukundam.`,
        ],
        supportive: [
            ``,
            `Meeru indulo okkare kaadu.`,
            `Nenu pakkane unnaanu.`,
            `Idi mellaga teesukovachu.`,
        ],
        practical: [
            ``,
            `Idi step by step chuddam.`,
            `Idi manageable ga unchukundam.`,
            `Next chinna piece meeda matrame chuddam.`,
        ],
        coach: [
            ``,
            `Idi step by step chuddam.`,
            `Next steady move kanukundam.`,
            `Meeru anni okesari solve cheyalsina avasaram ledu.`,
        ],
        "gentle-humor": [
            ``,
            `Idi konchem light ga gentle ga teesukovachu.`,
            `Avasaara ledu — oka chinna step chaalu.`,
            `Nenu ikkade mee tho unnaanu.`,
        ],
        direct: [
            ``,
            `Idi simple ga unchukundam.`,
            `Oka oka part ni handle cheddam.`,
            `Ippudu next clear step chaalu.`,
        ],
    };

    const carryExtrasTa: Record<LocalResponseTone, string[]> = {
        calm: [`Idhai ippovum ethuvum thakka venandam.`, `Oru nimisham inge irukalaam.`, `Aadudu illai  -  mella mella munnaadi pogalaam.`],
        supportive: [`Idhai perfectly purinjukka venandam ippovum.`, `Naan inga irukken  -  unga kooda.`, `Neenga thooguvadhai  -  adhil neenga thaniya illai.`],
        practical: [`Ippovum idhai simple aa vachhukolalaam.`, `Poora answer venandam  -  next clear part mattum.`, `Ippovum oru adippidi podhum.`],
        coach: [`Innoru enna panna munaadi idhai steady pannalaam.`, `Aparam oru grounded step podhum.`, `Munnala inge nillungal  -  apuram munnaadi pogalaam.`],
        "gentle-humor": [`Idhai halka aa veikkalaam, gumbal panna venandam.`, `Ippovum ellaa vishayathai kushti panna venandam.`, `Oru sinna vettri kuda vettri thaan.`],
        direct: [`Ippovum idhai overcomplicate panna venandam.`, `Mun real part edukalaam.`, `Matter aaguradhula  -  adha munnala paakkalaam.`],
    };

    const carryExtrasTe: Record<LocalResponseTone, string[]> = {
        calm: [`Idi ippudu ekkadiki thoyyadam avasaram ledu.`, `Oka nimisham ikkade vundadam.`, `Adupu ledu  -  mellaga munduki vellam.`],
        supportive: [`Idi ippudu perfectly artham chesukodaniki avasaram ledu.`, `Nenu inka mee tho unnaanu.`, `Meeru moostunnadi  -  dantlo meeru okkare kaadu.`],
        practical: [`Ippudu deeniki simple ga vunchukovalaam.`, `Poora jawabu kaadu  -  tarvata clear bhaagam mattum.`, `Ippudu oka adugu chaalu.`],
        coach: [`Inkaemi cheyyalanukune mundu idi steady cheddam.`, `Tarvata oka grounded adugu chaaludu.`, `Mundu ikkade nillondi  -  tarvata munduku vellam.`],
        "gentle-humor": [`Idi easy ga vunchukovalaam, pamu kudipettakunda.`, `Ippudu anni ee kushti avasaram ledu.`, `Oka chinna vijayam kuda vijayame.`],
        direct: [`Ippudu deeniki overcomplicate cheyyadam ledu.`, `Mundu real bhaagam pattukovalaam.`, `Matter ayinadhantlo  -  adhi mundu chusukondaam.`],
    };

    // ─── Gujarati (gu) ─────────────────────────────────────────────────────────
    const openersByToneGu: Record<LocalResponseTone, string[]> = {
        calm: [
            `Hu tamari sathe chhu.`,
            `Chalo ane aaramthi joi aiye.`,
            `Saru chhe. Hum ek sathe laishu.`,
            `Hu tamari sathe chhu. Ek ek vastu joi aiye.`,
        ],
        supportive: [
            `Hu tamari sathe chhu.`,
            `Hu sanju chhu.`,
            `Saru — hu ahiya chhu.`,
            `Saru thayun ke tame kahyu.`,
            `Samajh gayo.`,
        ],
        practical: [
            `Saru chhe. Chalo saf nazar e joi aiye.`,
            `Samajh gayo. Ek ek step e laiye.`,
            `Chalo joi aiye shu shu important chhe.`,
            `Hu sathe chhu. Sadu rakhi aiye.`,
        ],
        coach: [
            `Saru — hu sathe chhu. Pehla ane steady kariye.`,
            `Samajh gayo. Ase ek ek step e karshu.`,
            `Chalo thoda dhima thai ane footing pakdi aiye.`,
            `Hu sanju chhu. Ek ek bhag joi aiye.`,
        ],
        "gentle-humor": [
            `Saru — hu ahiya chhu.`,
            `Hmm, hu sanju chhu.`,
            `Samajh gayo. Hu sathe chhu.`,
            `Chalo, ane thoda halku banavi aiye — ek chhoto step karine.`,
        ],
        direct: [
            `Saru. Hu sathe chhu.`,
            `Chalo seedhu joi aiye.`,
            `Samajh gayo. Stable rakhi aiye.`,
            `Hu sanju chhu. Mudda par aaviye.`,
        ],
    };

    const validationsGu: Record<typeof signal, string[]> = {
        sad: [
            `Aa sach mein khub dard aape chhe.`,
            `Aa tarah no dard pote pote thik nathi thaato.`,
            `Mane dukh chhe ke tame aana maanthi pasaar thai rahya chho.`,
            `Aa sach mein kashthu chhe — thodu nahi, bahut.`,
            `Tame je feel karo chho, tenu pooru karan chhe.`,
            `Tame aa deserve nahi karta.`,
        ],
        anxious: [
            `Lage chhe dimaag puri speed mae chale chhe.`,
            `Aa tarah nu pressure andarathi khub thakavnaru chhe.`,
            `Aa sab mae edge feel karavun bilkul samjhay chhe.`,
            `Ek saate etni badhi uncertainty sambhalvun khub aakhrun chhe.`,
            `Aa baraama anxious rehvun mananviy pratikriya chhe.`,
            `Taro nervous system koi asali baat prati react kare chhe.`,
        ],
        angry: [
            `Aa gusse bilkul samjhay chhe.`,
            `Koi asali cheez thai chhe — aa frustration yogya chhe.`,
            `Hoon pann evi feel kart.`,
            `Haa — aa sach mein anyaay chhe.`,
            `Aa tarah ni vaat koneyne bhi andar tak lagti chhe.`,
            `Aa maTe gusse thavun bilkul theek chhe.`,
        ],
        tired: [
            `Aa thakan sirf nindathi thik nathi thavati.`,
            `Tame ghana samay thi ghanu badhu sambhali rahya chho.`,
            `Aa badha sathe energy ghatti hoy tenu karan samjhay chhe.`,
            `Aa thakan aaste aaste jami jaay chhe, pachhi ek saath laage chhe.`,
            `Tame aathi thaki jao tenu pooru haq chhe.`,
            `Aa sach mein ni shaktinu khaali thavun chhe, sirf thakan nahi.`,
        ],
        okay: [
            `Vadhare kaho.`,
            `Shu thayi rahyun chhe?`,
            `Abhi tamne andar shu vadhu vaagtu chhe?`,
            `Abhi dimag ma moti vaat shu chhe?`,
        ],
    };

    const carryValidationsGu = [
        `Aa hua tamari sathe chhe — hoon mahesus kari shakun chhu.`,
        `Lage chhe aa hun ye settle nathi thayun, ane aa samjhay chhe.`,
        `Tame hun pann aa ni vaach mein chho, nahi?`,
        `Aa tamne chhodtu nathi. Thodi var ane sathe rahiye.`,
        `Aam kaik aa tamara mate baar baar pachi aave chhe.`,
    ];

    const extrasByToneGu: Record<LocalResponseTone, string[]> = {
        calm: [
            ``,
            `Haji sirf ek bhag pakadhine chal shakiye.`,
            `Badhi vat ek sathe sambhalvani jaldi nathi.`,
            `Ane bina force karya steady rakhay chhe.`,
        ],
        supportive: [
            ``,
            `Tumari bhari vaatne thodi vaar baaju rakhi shakay.`,
            `Jo shu kaafi bhari laage chhe, pehla tenaa sathe rehiye.`,
            `Je abhi pann uljhelu laage, toh pann saru chhe.`,
        ],
        practical: [
            ``,
            `Pehla jo shu zaroori chhe te joi aiye.`,
            `Ane manageable rakhay chhe.`,
            `Abhi ek kaam ni vaat jo puri chhe.`,
        ],
        coach: [
            ``,
            `Chalo pehla shu workable chhe te dhundhi aiye.`,
            `Abhi faqt ek steady move kaafi chhe.`,
            `Bhadhu ek sathe suljhavanu nathi.`,
        ],
        "gentle-humor": [
            ``,
            `Ane halku rakhi aiye ignore karyaa vina.`,
            `Abhi ek chhoto shift kaafi chhe.`,
            `Hu hun ahiya j chhu tamari sathe.`,
        ],
        direct: [
            ``,
            `Chalo saafu rakhi aiye.`,
            `Ek vaaste ek real bhag joi shakiye.`,
            `Abhi faqt aglu useful bhag kaafi chhe.`,
        ],
    };

    const carryExtrasGu: Record<LocalResponseTone, string[]> = {
        calm: [`Abhi ise kahin dhakelne ni zarur nathi.`, `Hum bas thodi var eni sathe rahi shakiye.`],
        supportive: [`Tamne ine perfectly samjhavanu abhi zaruri nathi.`, `Hu hun abhi pann tamari sathe chhu.`],
        practical: [`Abhi ine simple rakhiye.`, `Pooru jawab nahi, bas aglu saafu bhag joie.`],
        coach: [`Kuch karva thi pehla ine steady kariye.`, `Baad ma ek grounded step kaafi thashe.`],
        "gentle-humor": [`Ine halka rakhi shakiye bina uljhavyaa.`, `Abhi bhadhi kushti ladva ni zarur nathi.`],
        direct: [`Abhi ine overcomplicate nathi karva.`, `Pehla real bhag pakadiye.`],
    };

    const reflectLinesGu = [
        keyTopic ? `Tame ${keyTopic} ni vaat kari — aa maa shu sabse zyada tadke chhe?` : `Aa maa shu shu sabse zyada bhari laage chhe abhi?`,
        `Aamath shu sabse zyada uncomfortable chhe?`,
        `Jau toh ek j vastu chunni hoy jo tamne vadhu pareshaani kare — shu hase?`,
        `Tame shun chaho chho aa situation ma alag hotu?`,
    ];

    const nextStepLinesGu = [
        `Aage vaatoo karti rehiye, ke ek chhoti vastu try kariye — jo tamne sahi laage te.`,
        `Koi pehla badhu bol de chhe, koi plan joie chhe. Tame kyaa chho abhi?`,
        `Ane kholta rehiye, ke ek chhoto kadam. Shu vadhu useful laage abhi?`,
        `Hu tamari sathe chhu — bolti rehiye ke kainchuk concrete kariye.`,
    ];

    const listeningOnlyExtrasGu = [
        `Aa figure out karvani abhi koi jaldhi nathi.`,
        `Tame badhu j feel kari shako chho — koi vaa nathi.`,
        `Hu ithey chhu. Je joiye te bolo — vadhu ke ochhun.`,
        `Tene neatly wrap up karvani zaroor nathi.`,
    ];

    // ─── Punjabi (pa) ─────────────────────────────────────────────────────────
    const openersByTonePa: Record<LocalResponseTone, string[]> = {
        calm: [
            `Main tuhade naal haan.`,
            `Chalo ise dheeray naal vekhiye.`,
            `Theek aa. Ise araam naal laiye.`,
            `Main tuhade naal haan. Ik ik hissa vekhiye.`,
        ],
        supportive: [
            `Main tuhade naal haan.`,
            `Main sun raha haan.`,
            `Theek aa — main ithey haan.`,
            `Changa kita ke dassia.`,
            `Samajh gaya.`,
        ],
        practical: [
            `Theek aa. Chalo ise saaf nazar naal vekhiye.`,
            `Samajh gaya. Ise ik ik step wich laiye.`,
            `Chalo sambhaalie te vekhiye ki sabton zaruri aa.`,
            `Main saath haan. Ise simple rakhiye.`,
        ],
        coach: [
            `Theek aa — main saath haan. Pehlan ise steady kariye.`,
            `Samajh gaya. Ase ise step by step kaddhange.`,
            `Chalo thoda dhimi ho ke footing pakdiye.`,
            `Main sun raha haan. Ik ik hissa vekhiye.`,
        ],
        "gentle-humor": [
            `Theek aa — main ithey haan.`,
            `Hmm, main sun raha haan.`,
            `Samajh gaya. Main saath haan.`,
            `Chalo, ise thoda halka karie — ik chhoti step karke.`,
        ],
        direct: [
            `Theek aa. Main saath haan.`,
            `Chalo ise seedha vekhiye.`,
            `Samajh gaya. Ise stable rakhiye.`,
            `Main sun raha haan. Seedha mudde te aaiye.`,
        ],
    };

    const validationsPa: Record<typeof signal, string[]> = {
        sad: [
            `Eh sach mein bahut takleef denda aa.`,
            `Iss tarah di takleef apne aap theek nahi hundi.`,
            `Afsos aa ke tusi iss chon lang rahe ho.`,
            `Eh sach mein kaafar kadd hai — thoda nahi, bahut zyada.`,
            `Jo tusi feel kar rahe ho, oh bilkul samajh aunda aa.`,
            `Tusi ee deserve nahi karde si.`,
        ],
        anxious: [
            `Laggda aa dimaag poori speed wich chal raha aa.`,
            `Iss tarah da pressure andarun khub thaka denda aa.`,
            `Iss sab wich edge feel karna bilkul sadharan aa.`,
            `Ikko saath itni uncertainty sambhalna bahut aakhda aa.`,
            `Is baaray anxious rehna manikhee pratikriya aa.`,
            `Tuhada nervous system kisi asli cheez nu respond kar raha aa.`,
        ],
        angry: [
            `Eh gussa bilkul samajh aunda aa.`,
            `Koi asli gall hoi aa — eh frustration sahih aa.`,
            `Mainu vi ohi feel hunda.`,
            `Haan — eh sach mein nainsaafi aa.`,
            `Iss tarah di gall kisi di vi skin de neeche jaa sakdi aa.`,
            `Is te gusse hona bilkul theek aa.`,
        ],
        tired: [
            `Eh thakaan sirf neend naal theek nahi hundi.`,
            `Tusi kaafi chirsay ton bahut kuch sambhaal rahe ho.`,
            `Ete sab nachche energy ghatt hona samajh aunda aa.`,
            `Eh thakan dhirey dhirey jama hundi aa, phir ik saath laggdi aa.`,
            `Tuhanu isse thakeyan da haq aa.`,
            `Eh sach mein ni shakti khatam hona aa, sirf thakaan nahi.`,
        ],
        okay: [
            `Thoda hor dasso.`,
            `Ki ho raha aa?`,
            `Abhi tuhade andar sabton bhari ki gall aa?`,
            `Abhi dimag wich sabton vaddi gall ki aa?`,
        ],
    };

    const carryValidationsPa = [
        `Eh hali vi tuhade naal aa — main mehsoos kar sakda haan.`,
        `Laggda aa eh hali settle nahi hoi, te eh samajh aunda aa.`,
        `Tusi hali vi iss de vich ho, nahi?`,
        `Eh tuhanu chhadda nahi. Thodi der hor ede naal rahiye.`,
        `Iss baaray kuch baar baar piche aaunda aa tuhade layi.`,
    ];

    const extrasByTonePa: Record<LocalResponseTone, string[]> = {
        calm: [
            ``,
            `Abhi sirf ik hissa pakad ke chal sakde haan.`,
            `Sab kuch ik saath sambhalan di jaldi nahi.`,
            `Ise bina force kite steady rakhaya ja sakda aa.`,
        ],
        supportive: [
            ``,
            `Tuhanu sab kuch ik saath chukna nahi.`,
            `Jo sabton bhaari lagda aa, pehlan usi naal rehiye.`,
            `Je sab kuch abhi vi uljhya lagda aa, tuhanu vi theek aa.`,
        ],
        practical: [
            ``,
            `Chalo pehlan jo sabton zaruri aa uh vekhiye.`,
            `Ise manageable rakhya ja sakda aa.`,
            `Abhi ik kaam di gall kaafi aa.`,
        ],
        coach: [
            ``,
            `Chalo pehlan sabton workable hissa dhundhiye.`,
            `Abhi sirf ik steady move kaafi aa.`,
            `Tuhanu sab kuch ik saath suljhana nahi.`,
        ],
        "gentle-humor": [
            ``,
            `Ise halka rakh sakde haan bina ignore kite.`,
            `Abhi ik chhoti shift kaafi aa.`,
            `Main ithey haan tuhade naal.`,
        ],
        direct: [
            ``,
            `Chalo ise saaf rakhiye.`,
            `Hum ik real hissa ik vaar dekh sakde haan.`,
            `Abhi sirf agla useful hissa kaafi aa.`,
        ],
    };

    const carryExtrasPa: Record<LocalResponseTone, string[]> = {
        calm: [`Abhi ise kahin dhakelne di lodd nahi.`, `Assi bas thodi der edi naal reh sakde haan.`],
        supportive: [`Tuhanu ise perfectly samjhana abhi zaruri nahi.`, `Main abhi vi tuhade naal haan eis wich.`,],
        practical: [`Abhi ise simple rakhiye.`, `Poora jawab nahi, bas agla saaf hissa vekhna aa.`],
        coach: [`Kuch karan ton pehlan ise steady kar laiye.`, `Baad wich ik grounded step kaafi hoga.`],
        "gentle-humor": [`Ise halka rakh sakde haan bina uljhaye.`, `Abhi poori kushti ladne di lodd nahi.`],
        direct: [`Abhi ise overcomplicate nahi kariye.`, `Pehlan real hissa pakdiye.`],
    };

    const reflectLinesPa = [
        keyTopic ? `Tusi ${keyTopic} di gall kiti — us wich sab ton zyada ki dab raha aa?` : `Eis wich sab ton zyada ki mehsoos ho raha aa abhi?`,
        `Eis wich sabton beshi uncomfortable ki lagda aa?`,
        `Jou ik hi cheez chunnde jo sabton zyada pareshaan kare — oh ki hundi?`,
        `Tusi chaahunde ho is situation wich ki different hunda?`,
    ];

    const nextStepLinesPa = [
        `Aage gall kardi rehiye, ya ik chhoti cheez try kariye — jo tuhanu sahi laage.`,
        `Koi pehlan sab bol denda aa, koi nu plan chahida. Tusi kithe ho abhi?`,
        `Ise kholta rehiye, ya ik chhota kadam. Shu vadhu useful laage abhi?`,
        `Main tuhade naal haan — bolde raho ya kuch concrete kariye.`,
    ];

    const listeningOnlyExtrasPa = [
        `Hune ise figure out karne di koi zaroorat nahi.`,
        `Tusi sab kuch feel kar sakde ho — koi galat nahi.`,
        `Main ithey haan. Je marzi bolo — zyada ya thoda.`,
        `Ise neatly wrap up karne di koi gall nahi.`,
    ];

    // ─── Kannada (kn) ─────────────────────────────────────────────────────────
    const openersByToneKn: Record<LocalResponseTone, string[]> = {
        calm: [
            `Naanu nimma jote iddene.`,
            `Idannu mellage nodona.`,
            `Sari. Idannu aaramaagi teedukonona.`,
            `Naanu nimma jote iddene. Ondondu bhagavagi nodona.`,
        ],
        supportive: [
            `Naanu nimma jote iddene.`,
            `Naanu kelutiddene.`,
            `Sari — naanu illi iddene.`,
            `Neevu heltiru, adhu olledhu.`,
            `Artha aagide.`,
        ],
        practical: [
            `Sari. Idannu sparshtavaagi nodona.`,
            `Artha aagide. Idannu step by step teedukonona.`,
            `Idannu steady maadi mukhyavaada vishaya nodona.`,
            `Naanu nimma jote iddene. Idannu sarala maadona.`,
        ],
        coach: [
            `Sari — naanu nimma jote iddene. Munche idannu steady maadona.`,
            `Artha aagide. Idannu step by step nodona.`,
            `Konjam mellage hogi footing hidukona.`,
            `Naanu kelutiddene. Ondondu bhagavagi nodona.`,
        ],
        "gentle-humor": [
            `Sari — naanu illi iddene.`,
            `Hmm, naanu kelutiddene.`,
            `Artha aagide. Naanu nimma jote iddene.`,
            `Idannu konjam light aagi teedukonona — ondu chikka step allige.`,
        ],
        direct: [
            `Sari. Naanu nimma jote iddene.`,
            `Idannu nera nodona.`,
            `Artha aagide. Idannu steady aagi irisi.`,
            `Naanu kelutiddene. Suttamuttinu hogade point ge barona.`,
        ],
    };

    const validationsKn: Record<typeof signal, string[]> = {
        sad: [
            `Idu nijavaagiyoo novu kodutte.`,
            `Ee tarahad novu thanage thanage hogi hoguvadiilla.`,
            `Neevu iddannu hegediruvudakku naakku dukha aagide.`,
            `Idu nijavaadanu kashta — swalee alla, tumba.`,
            `Neevu feel aagattiruvadudu sahajavendra.`,
            `Neevu iddannu deserve maadiraliilla.`,
        ],
        anxious: [
            `Manas tumba vegaadi parigeduttide anisutte.`,
            `Ee tarahad pressure olagininda tumba ashaantiga maaduttade.`,
            `Ella nodu edde meele feel aaguvadudu tumba sahajavendra.`,
            `Ondu saarigu ivvali uncertainty hididiruvadudu kashtavaagide.`,
            `Iddakkaagi anxious aaguvadudu manujara pratikriye.`,
            `Nina nervous system yaavude nijavaada vishayakke respond aaguttide.`,
        ],
        angry: [
            `Ee kopa nijavaagi arthagoopatte.`,
            `Illi nijavaada vishaya nadittu — ee frustration sari.`,
            `Naanuoo haagehii feel aaguttiidde.`,
            `Haudu — idu nijavaagi anyaaya.`,
            `Ee tarahad vishaya yaarigaadaru maidina keliyannu jaggutte.`,
            `Iddakkaagi kopagouvudadu okay.`,
        ],
        tired: [
            `Ee doni kevalavagiu nidreynda saraaguvudilla.`,
            `Neevu kaafi kaaladinda tumba yeladannu hidididhiri.`,
            `Iddella iruvaaga energy kumiduvadudu sahajavendra.`,
            `Ee thara doni melliga serkutte, naantara ondu saarigu adiresite.`,
            `Iddannu dhakkaagi iruvudakku nimage hakkide.`,
            `Idu nijavaagi bala kumiduvadudu, keval omme barada novu alla.`,
        ],
        okay: [
            `Konjam innu heli.`,
            `Enu aaguttide konjam helutteeraa?`,
            `Ippudu nimma olage tumba bhaaraagi iruvudu yenu?`,
            `Ippudu nimma manassalliruva mukhya vishaya yenu?`,
        ],
    };

    const carryValidationsKn = [
        `Idu ippudu nimma jote ide — naanu adu mahisuttiddene.`,
        `Idu ippudu settle aagillavaada eniste, aduu sahajavendre.`,
        `Neevu ippudu kuda iddara madhyeyalli idiraa.`,
        `Idu nimmannu bidaladilla. Konjam ine yella idara jote irona.`,
        `Iddara bagge yaavudo ondu baraabar baruttiruttade.`,
    ];

    const extrasByToneKn: Record<LocalResponseTone, string[]> = {
        calm: [
            ``,
            `Ippudu ondu bhagavannu maatrana hididi irona.`,
            `Ellavaannu ondu saarigu sambalisuvudakke avasaravilla.`,
            `Idannu olage thosikolaade steady aagi irisi.`,
        ],
        supportive: [
            ``,
            `Neevu iddannu ellava ondu saarigu hotti hoguva avasaravilla.`,
            `Tumba bharavaagide anta anisuvudannu munche nodona.`,
            `Ippudu ella ella ulalaadittu hogi iddare, adu sari.`,
        ],
        practical: [
            ``,
            `Munche yenu mukhya adu nodona.`,
            `Idannu manageable aagi irisi.`,
            `Ippudu ondu useful bhaga saalade.`,
        ],
        coach: [
            ``,
            `Munche yenu kelsaadade ide adu kudukona.`,
            `Ippudu ondu steady move maatrana saalade.`,
            `Neevu ellava ondu saarigu helabeku anta illa.`,
        ],
        "gentle-humor": [
            ``,
            `Idannu ignore maadade konjam light aagi teedukonona.`,
            `Ippudu ondu chikka shift saalade.`,
            `Naanu illi nimma jote iddene.`,
        ],
        direct: [
            ``,
            `Idannu sparshta aagi irisi.`,
            `Ondu ondu real bhagavannu nodabahudu.`,
            `Ippudu munde useful bhaga maatrana beku.`,
        ],
    };

    const carryExtrasKn: Record<LocalResponseTone, string[]> = {
        calm: [`Ippudu idannu yaarigoo thosikolaada aasaravilla.`, `Naavuu koney koney idara jote irati irona.`],
        supportive: [`Neevu idannu perfectly samjhisabeku anta illa ippudu.`, `Naanu abhi nimma jote iddene.`],
        practical: [`Ippudu idannu simple aagi irisi.`, `Sampoorna uttara beda, munde sparshtavaada bhagavannu nodona.`],
        coach: [`Enu maaduvudakku munche idannu steady maadona.`, `Naantara ondu grounded step saalade.`],
        "gentle-humor": [`Idannu halka aagi irisi, tumba uljhi maadade.`, `Ippudu ellavannu oru saarigu helabeku anta illa.`],
        direct: [`Ippudu idannu overcomplicate maadabedi.`, `Munche real bhagavannu hidukona.`],
    };

    const reflectLinesKn = [
        keyTopic ? `Neevu ${keyTopic} bagge heldiru — adharalli ippudu yarenu koodu odaayittu?` : `Idrallu ippudu yarenu koodu bhaara aagi anisuttide?`,
        `Idrallu yaarvannu tumba uncomfortable aagi anisuttide?`,
        `Ondu maatrannu aayike maadidare yarenu koodu kashtapadisuttide — adhu yenu?`,
        `Ee sthithiyalli yarenu bere aagirali anta neevu baayalattu?`,
    ];

    const nextStepLinesKn = [
        `Maatanaadutta iri, illa ondu chikka kaelasa try maadona — yaarenu sariyaagide adannu.`,
        `Kelevarige modalige heli mugisabekaaguttade, kelevarige plan beku. Neevu elli iddira ippudu?`,
        `Idu belesi noduvudu, illa ondu chikka kadam. Yaarenu koodu upayogavaaguttade ippudu?`,
        `Naanu nimma jote iddene — helutta iri illava kainchuk concrete maadona.`,
    ];

    const listeningOnlyExtrasKn = [
        `Idu ippudu figure out maadabekaagilla.`,
        `Neevu ellavaanu feel aagabahudu — adhu sari.`,
        `Naanu illi iddene. Yaarenu heli — koodu illa kammi.`,
        `Idannu neat aagi wrap up maadabekaagilla.`,
    ];

    // ─── Malayalam (ml) ─────────────────────────────────────────────────────────
    const openersByToneMl: Record<LocalResponseTone, string[]> = {
        calm: [
            `Njaan ningalodoppam undu.`,
            `Idi mellage nokkaam.`,
            `Sari. Idi mellage eettukollaam.`,
            `Njaan ningalodoppam undu. Ore ore bhagamayi nokkaam.`,
        ],
        supportive: [
            `Njaan ningalodoppam undu.`,
            `Njaan kekkunnundu.`,
            `Sari — njaan ippol unda.`,
            `Ningal paranjathu nallathayi.`,
            `Manahsilaayi.`,
        ],
        practical: [
            `Sari. Idi vyakthamayi nokkaam.`,
            `Manahsilaayi. Idi step by step eettukollaam.`,
            `Idi steady aakki muhyamaya vishayam nokkaam.`,
            `Njaan koode undu. Idi saralamaakkaam.`,
        ],
        coach: [
            `Sari — njaan ningalodoppam undu. Munpe idi steady aakkaam.`,
            `Manahsilaayi. Idi step by step nokkaam.`,
            `Konjam mellage poyittu footing kittaam.`,
            `Njaan kekkunnundu. Ore ore bhagamayi nokkaam.`,
        ],
        "gentle-humor": [
            `Sari — njaan ippol unda.`,
            `Hmm, njaan kekkunnundu.`,
            `Manahsilaayi. Njaan ningalodoppam undu.`,
            `Idi konjam light aakki eettukollaam — oru chinna step aayi.`,
        ],
        direct: [
            `Sari. Njaan ningalodoppam undu.`,
            `Idi nerey nokkaam.`,
            `Manahsilaayi. Idi steady aakki vekkunna.`,
            `Njaan kekkunnundu. Neri karyathilekku varaam.`,
        ],
    };

    const validationsMl: Record<typeof signal, string[]> = {
        sad: [
            `Idi nijamaayi valare veedhanadaaniyaanu.`,
            `Ee maadhiri novu thanaaye thane maaru milla.`,
            `Ningal idi vedutthikkondirukkunnathu ennikku dukhamundu.`,
            `Idi nijamaayi kashtamaanu — konjam alla, valare.`,
            `Ningal feel aakunnath saadharanamaaanu.`,
            `Ningal idi deserve cheytha illa.`,
        ],
        anxious: [
            `Manassu valare vegathil paayunnathu pola.`,
            `Ee maadhiri tension ollilninnu valare ashaanthi undaakkunnu.`,
            `Ithallelam edge feel aavunnathu sahajamaaanu.`,
            `Onnu kondoru uncertainty pidichhuvekkunnath kashtamaanu.`,
            `Idi kurichu anxious aakunnath manushyate prathikriya.`,
            `Ningalude nervous system entho nijamayullathinu respond aakkunnu.`,
        ],
        angry: [
            `Ee koppam nijamaayi artham varunnu.`,
            `Ithil nijamaayi oru visayam nannayi — ee frustration sari.`,
            `Njaaanum athupole feel aakumayirunnu.`,
            `Athe — idi nijamaayi anyaayam.`,
            `Ee maadhiri karyam aarkku aanu ullilekk kidakkaathe?`,
            `Iddathinu kooppadunnathu okay.`,
        ],
        tired: [
            `Ee madi nidra kondamatram maaru milla.`,
            `Ningal nalla kaalam dhara orupaadu vechi nadinnittu.`,
            `Ithrallelam ondu energy thazhathil anubhavikkunnathu sahajam.`,
            `Ee maadhiri thallal padi padi koriyum, pinne okkaasaarattu adikkunnu.`,
            `Ithinal maribikkunathu ningalkku avakashamundu.`,
            `Idi nijamaayi shakthi theerunnathu, kevalavum urakkam varaathe alla.`,
        ],
        okay: [
            `Konjam koodi parayoo.`,
            `Enthu nadakkunnu?`,
            `Ippol ningalil koodu bhaaram aayi thoannunnnathu enthanu?`,
            `Ippol ningalude manassilulla muhyamaya vishayam enthanu?`,
        ],
    };

    const carryValidationsMl = [
        `Idi ippoluthe ningalodu unde — njaan anubhavikkunnu.`,
        `Idi ippol settle aayilla ennaniisunnunu, adhu sahajamaanu.`,
        `Ningal ippol kuda eedathu naduvillee, alla?`,
        `Idi ningale vittu pokunn illa. Oru nimisham koodi eedathu koode irikkaam.`,
        `Iddathi kurachu oru karyam baar baar ningalkku thiriche varunnu.`,
    ];

    const extrasByToneMl: Record<LocalResponseTone, string[]> = {
        calm: [
            ``,
            `Ippol ore bhagam maathram nookunna.`,
            `Ella kaaryavum onnu kondu kazhikkanam enna avasaryamilla.`,
            `Idine mellage steady aakki vekkunna.`,
        ],
        supportive: [
            ``,
            `Ningal yellaatum onnu kondu vekkenda.`,
            `Athi bhaaram aayi thoannunnath, ath aadhyam nokkaam.`,
            `Ippol yellaatum kuttippidikkunnathupole thoannal, athu sari.`,
        ],
        practical: [
            ``,
            `Aadhyam enthu muhyamanu ath nokkaam.`,
            `Idine manageable aakki vekkunna.`,
            `Ippol oru useful bhagam maathram mathiyaakum.`,
        ],
        coach: [
            ``,
            `Aadhyam enthu pradhaanam ath nokkaam.`,
            `Ippol ore steady move maathram mathiyaakum.`,
            `Yellaatum onnu kondu solve cheyyaanam enna avasaryamilla.`,
        ],
        "gentle-humor": [
            ``,
            `Idine ignore cheyyaathe konjam light aakki nookaam.`,
            `Ippol oru chinna shift maathram mathiyaakum.`,
            `Njaan ippol ningalodoppam unda.`,
        ],
        direct: [
            ``,
            `Idine vyakthamayi vekkunna.`,
            `Ore ore real bhagam nokkaam.`,
            `Ippol munnilulla useful bhagam maathram mathiyaakum.`,
        ],
    };

    const carryExtrasMl: Record<LocalResponseTone, string[]> = {
        calm: [`Ippol idine evidekkum thosikaanum avasaryamilla.`, `Njaan ningalodum koodeyuntaakum.`],
        supportive: [`Ningal idine ippol perfectly paryanum enna avasaryamilla.`, `Njaan ippol ningalodum koode undu.`],
        practical: [`Ippol idine simple aakki vekkunna.`, `Sariyaaya uttharam venda, munnilulla vyakthamaaya bhagam maathram nokkaam.`],
        coach: [`Enthenkilum cheyyunnadhin munpe idine steady aakkaam.`, `Pinnaale oru grounded step mathiyaakum.`],
        "gentle-humor": [`Idine halka aakki vekkunna, koottappeduthathe.`, `Ippol ella kaaryavum oru saari cheyyanam enna ille.`],
        direct: [`Ippol idine overcomplicate aakkathe.`, `Munpe real bhagam hidukkunna.`],
    };

    const reflectLinesMl = [
        keyTopic ? `Ningal ${keyTopic} kurichu paranju — adil ippol enthanu koodu dukham tharunnath?` : `Ithil ippol enthanu koodu thoannunnath?`,
        `Ithil enthu aanu valare uncomfortable ayi thoanunnath?`,
        `Oru karyam mathram aaykedukkukaayaayirunnengil koodu kashtappeduttunathu enthu?`,
        `Ee sthithiyil entha aakkanam enna ningal aagrahikkunnath?`,
    ];

    const nextStepLinesMl = [
        `Parayathe iriyu, allengil oru chinna kaaryam try cheyyaam — ningalkku sheriyennu thoannunnath.`,
        `Chelarum munpe paranju thiirkkum, chelarum plan venam. Ningal ippol evideyaanu?`,
        `Ith vivarichaal sahaayam aakumo, allengil oru chinna kadam. Enthu koodu upakaaramaakum ippol?`,
        `Njaan ningalodoppam undu — parayukaanu allengil enthengilum concrete cheyyaam.`,
    ];

    const listeningOnlyExtrasMl = [
        `Ippol idi figure out cheyyaanulla avasaram illa.`,
        `Ningalkku ellaam feel aakaam — adhu kashtamilla.`,
        `Njaan ippol unda. Parayaan thoannunnath parayoo — koodu illa kammi.`,
        `Idi neat aakki wrap up cheyyaanulla avasaram illa.`,
    ];

    // ─── Odia (or) ─────────────────────────────────────────────────────────────
    const openersByToneOr: Record<LocalResponseTone, string[]> = {
        calm: [
            `Mu tumara saathire achi.`,
            `Aau dheere dheere eitaaku bhabhibu.`,
            `Thik achi. Aau sthire lubu.`,
            `Mu tumara saathire achi. Ek ek hissa dekhibu.`,
        ],
        supportive: [
            `Mu tumara saathire achi.`,
            `Mu shunuchi.`,
            `Thik achi — mu eithire achi.`,
            `Bhala hela je tume kaile.`,
            `Bujhiparichhi.`,
        ],
        practical: [
            `Thik achi. Aau spashta bhavare dekhibu.`,
            `Bujhiparichhi. Eitaaku ek ek step re neibaa.`,
            `Aau eitaaku steady kariba o kichi muhya jinisha dekhibu.`,
            `Mu saathire achi. Eitaaku sahaja rakhiba.`,
        ],
        coach: [
            `Thik achi — mu saathire achi. Agau eitaaku steady kariba.`,
            `Bujhiparichhi. Aase eitaaku step by step nibu.`,
            `Aau dheere hoi footing dhibu.`,
            `Mu shunuchi. Ek ek hissa dekhibu.`,
        ],
        "gentle-humor": [
            `Thik achi — mu eithire achi.`,
            `Hmm, mu shunuchi.`,
            `Bujhiparichhi. Mu saathire achi.`,
            `Aau, eitaaku thoda halka kariba — ek chota step boli.`,
        ],
        direct: [
            `Thik achi. Mu saathire achi.`,
            `Aau seedha dekhibu.`,
            `Bujhiparichhi. Eitaaku stable rakhiba.`,
            `Mu shunuchi. Seedha mudra kuu aasibu.`,
        ],
    };

    const validationsOr: Record<typeof signal, string[]> = {
        sad: [
            `Aitaa sachchi onek vedanaa dichhe.`,
            `Ee prakara kosto nijey nijey theek hue paaré naa.`,
            `Duhkha laguchhi je tume aitaa diey jauchha.`,
            `Aitaa sachchi kashtakar — thoda noy, onek.`,
            `Tume je feel karuchha seta khub sahaja.`,
            `Tume ei ta deserve kareni.`,
        ],
        anxious: [
            `Laaguchhi mathaa poori speed e chali achhi.`,
            `Ee prakara tension bhitaruthaa onek thakaa dey.`,
            `Ei samaye edge feel karibaa khub sahaja.`,
            `Ek saathere eta uncertainty sambhalibaa kashtaker.`,
            `Ei bisayare anxious thaaibaa manabik pratikriyaa.`,
            `Tumara nervous system kono asali bisayare respond karuchhi.`,
        ],
        angry: [
            `Ei raaga sachchi arthaparna.`,
            `Ithey asali kichha ghatichhi — ei frustration theek.`,
            `Mun bhi osei feel karibi.`,
            `Haan — aitaa sachchi aanjayapurna.`,
            `Ee prakara bisayara kona na kona lokan kehi bhi galat laagibaa.`,
            `Eitaa baabade raagibaa theek aahe.`,
        ],
        tired: [
            `Ee thaakaa kebal nindara karan theek hue naa.`,
            `Tume onek dinru onek kichhu sambhaaluchi aas.`,
            `Ete sab thilaa energy kame hoibaa bujhaa jaay.`,
            `Ee thaakaaa aaste aaste jaama hue jaay, pachhe ek saathere laage.`,
            `Eitaa niye thaakii thaaibaa tumara adhikar.`,
            `Aitaa sachchi nik hue jaabaa, kebal thakaan noy.`,
        ],
        okay: [
            `Aaru thoda kuha.`,
            `Ki heuuchhi?`,
            `Ebe tumara bhitare sab cheye beshi ki bujhi laaguchhi?`,
            `Ebe mathare sab cheye bada kotha ta ki?`,
        ],
    };

    const carryValidationsOr = [
        `Aitaa ebe bhi tum aara sathe achi — mu shunugalaa.`,
        `Aitaa ebe bhi settle hue naahi lagen aahe, seta bujhaa jaay.`,
        `Tume ebe bhi eitaar madhyare aacha, naa?`,
        `Aitaa tum ku chadei naahi. Thoda samay eitaa sathe rahihibu.`,
        `Ei bisayare kichu baar baar tumara kachhe phiri aasuchhi.`,
    ];

    const extrasByToneOr: Record<LocalResponseTone, string[]> = {
        calm: [
            ``,
            `Ebe kewal ek hissa dhari rahiparibaa.`,
            `Sab kichhu ek saathare sambhaalibara jaldi nahi.`,
            `Eitaaku bina force kara steady rakhibaaku heba.`,
        ],
        supportive: [
            ``,
            `Tume saba kichu ek saathare bahi jibaa nahii.`,
            `Jo sab cheye bhari laaguchhi, taa saathire pehle rahiba.`,
            `Je sab kichhu ekhana bhi uljhaa laage, taa bhi thik.`,
        ],
        practical: [
            ``,
            `Pehle jo sab cheye dorkari, taa dekhibaa.`,
            `Eitaaku manageable rakhiba.`,
            `Ebe ek kaama jinisha mattare sare.`,
        ],
        coach: [
            ``,
            `Pehle sab cheye workable ta khoji dekhibaa.`,
            `Ebe kewal ek steady move sare.`,
            `Tume saba ek saathare suljhibaa nahii.`,
        ],
        "gentle-humor": [
            ``,
            `Eitaaku ignore na kari thoda halka rakhiba.`,
            `Ebe ek chota shift sare.`,
            `Mu eithire achi tumara saathire.`,
        ],
        direct: [
            ``,
            `Aau eitaaku spashta rakhiba.`,
            `Ek ek real hissa dekhihaaba.`,
            `Ebe kewal agla useful hissa sare.`,
        ],
    };

    const carryExtrasOr: Record<LocalResponseTone, string[]> = {
        calm: [`Ebe eitaaku kahinkuu thelibaa darkaara nahi.`, `Aame ektu samayara saathire rahi paribaa.`],
        supportive: [`Tume eitaaku ekhani perfectly bujhhaibaa darkaara nahi.`, `Mu ekhana bhi tumara saathire achi.`],
        practical: [`Ebe eitaaku simple rakhiba.`, `Sampurna uttar nahi, parer spashta hissa maatra.`],
        coach: [`Kichu kariba agau eitaaku steady kariba.`, `Paare ek grounded step sare.`],
        "gentle-humor": [`Eitaaku halka rakhiba, jyaada uljhana na kariba.`, `Ebe sab kichu ek saathare ladibar dorkar nahi.`],
        direct: [`Ebe eitaaku overcomplicate na kariba.`, `Agau real hissa dhabiba.`],
    };

    const reflectLinesOr = [
        keyTopic ? `Tume ${keyTopic} bisayare kaile — sei re ebe ki sab cheye beshi dabauchhi?` : `Ei re ebe ki sab cheye beshi feel laaguchhi?`,
        `Ehitaa madhye ki sab cheye uncomfortable laaguchhi?`,
        `Jadi ekta jinisha chunibaa je sab cheye beshi kashtadei — sei ta ki?`,
        `Tume chahanthile ei obostha re ki alag thanda?`,
    ];

    const nextStepLinesOr = [
        `Aau tike kathaa heba, naa gotie chhota jinisha try kariba — jaha thik laage sei ta.`,
        `Keu aagau sab bol dei, keu plan dorkar pade. Tume ebe kauthi?`,
        `Eitaaku kholite thaa, naa ek chota kadam. Ki beshi sahayya hebe ebe?`,
        `Mu tumara saathire achi — kahibaa naa kainchik concrete karaa.`,
    ];

    const listeningOnlyExtrasOr = [
        `Ebe eitaaku figure out karibaa dorkaar nei.`,
        `Tume sab kichhi feel karipaaribaa — seta thik.`,
        `Mu eithire achi. Je ichha hue kuha — beshi naa kama.`,
        `Eitaaku neat kari wrap up karibaa dorkaar nei.`,
    ];

    // ─── Marathi (mr) ─────────────────────────────────────────────────────────
    const openersByToneMr: Record<LocalResponseTone, string[]> = {
        calm: [`Mi ithe aahe.`, `Chala he haluhalu gheuya.`, `Theek aahe. He aaramaat gheuya.`, `Mi tumchyasobat aahe. Ek ek bhaag pahilya.`],
        supportive: [`Mi ithe aahe.`, `Mi aikto aahe.`, `Theek aahe — mi itheche aahe.`, `Barabar kela sangitlat.`, `Samajla.`],
        practical: [`Theek aahe. He spashta nazar ne pahilya.`, `Samajla. He step by step gheuya.`, `Chala sambalto ani baghto kashacha mahattva aahe.`, `Mi sobat aahe. He saral thauvuya.`],
        coach: [`Theek aahe — mi sobat aahe. Aadhi he steady karuya.`, `Samajla. He step by step kadhilya.`, `Thoda savakaash houn footing dharuya.`, `Mi aikto aahe. Ek ek bhaag pahilya.`],
        "gentle-humor": [`Theek aahe — mi ithe aahe.`, `Hmm, mi aikto aahe.`, `Samajla. Mi sobat aahe.`, `Chala, he thoda halke karuya — ek chhota step karun.`],
        direct: [`Theek aahe. Mi sobat aahe.`, `Chala he seedhya nazar ne pahilya.`, `Samajla. He steady thauvuya.`, `Mi aikto aahe. Seedhya muddevar yeuya.`],
    };

    const validationsMr: Record<typeof signal, string[]> = {
        sad: [
            `He khare dukh dete.`,
            `Ya prakarche dard aapasap thik hoat nahi.`,
            `Tumhala ya madun jaayche aahe mhantlyavar mala vaait vaatate.`,
            `He kharch kashtdayak aahe — thode nahi, khup.`,
            `Tumhi je feel karta te poorn samajte.`,
            `Tumhi hya deserve nasta.`,
        ],
        anxious: [
            `Vatate dokyat poori speed aahe.`,
            `Ya prakarchi tension aatun khup thakavate.`,
            `Ya saravamedhe edge feel karane bilkul samajnyasarkhe aahe.`,
            `Ek saath itki uncertainty sambhalnee khupach kashtdayak aahe.`,
            `Yabaddal anxious rahane manawiy pratikriya aahe.`,
            `Tumcha nervous system konyatari kharyaa goshticha pratikaara kartoy.`,
        ],
        angry: [
            `Ha raag khup samajhnya layak aahe.`,
            `Ithe khary goshti ghadlyaa — ha frustration yogya aahe.`,
            `Mala pann taseech vaatale aste.`,
            `Ho — he khary mhanje anjaaypurnak aahe.`,
            `Asal'ya goshti konalahi aatparyant jatat.`,
            `Yaabaddal raagaavane theek aahe.`,
        ],
        tired: [
            `Hi thakaan sirf jhopet thik nahi hote.`,
            `Tumhi khup divas dhare khupach kahi sambhalat aahat.`,
            `Ete saglya goshti niye energy kami hone banta aahe.`,
            `Hi thakaan halnhal jama hote ani ekdam lagte.`,
            `Ithle thaklyasarkhe rahaycha tumhala hak aahe.`,
            `He khary nik houne aahe, sirf thakaan nahi.`,
        ],
        okay: [`Adhik saanga.`, `Kaay chaallu aahe?`, `Ata tumchyaat kaay jast bhaarite aahe?`, `Ata dokyat saglyyaat motha kaay aahe?`],
    };

    const carryValidationsMr = [
        `He abhi pann tumchyasobat aahe — mi te samjhu shakto.`,
        `He abhi settle nahi zhale ase vaatate, ani te samajte.`,
        `Tumhi ata pun yaachya madhye aahat, ho na?`,
        `He tumcha peeccha sodat nahi. Thodi velaa asa ika vaduye.`,
        `Ya vishayaabaddal kainchik baar baar tumchyakade yete.`,
    ];

    const extrasByToneMr: Record<LocalResponseTone, string[]> = {
        calm: [``, `Ata faqt ek bhaag dharun chala shakato.`, `Sagle ek saath sambhalaychi ghai nahi.`, `He bina force karun steady thavata yete.`],
        supportive: [``, `Tumhala sagle ek saath uthaava laagat nahi.`, `Jo saglyyaat jad vaatate, tya barober rahilya.`, `Sagle ata pun guntaycha thi theek aahe.`],
        practical: [``, `Aadhi kaay saglyyaat mahattvaache aahe te pahilya.`, `He manageable thavta yete.`, `Ata ek kamaache goshta pahe jaane puresar aahe.`],
        coach: [``, `Aadhi saglyyaat workable bhaag shodhlya.`, `Ata faqt ek steady move puresar aahe.`, `Tumhala sagle ek saath sudhavayche nahi.`],
        "gentle-humor": [``, `He ignore na karta halke thavta yete.`, `Ata ek chhota shift puresar aahe.`, `Mi ithe tumchyasobat aahe.`],
        direct: [``, `Chala he spasht thauvuya.`, `Ek velela ek real bhaag pahata yeto.`, `Ata faqt pudha useful bhaag puresar aahe.`],
    };

    const carryExtrasMr: Record<LocalResponseTone, string[]> = {
        calm: [`Ata yaala kuthehi dhakalaaychi garj nahi.`, `Aapan thoda vel faqt yaच्याsobat rahu shakato.`],
        supportive: [`Tumhala he perfectly samjaavayche ata garj nahi.`, `Mi ata pun tumchyasobat aahe.`],
        practical: [`Ata he simple thauvuya.`, `Pura jaab nahi, faqt pudha spasht bhaag pahilya.`],
        coach: [`Kaahi karayla aadhi he steady karuya.`, `Nantar ek grounded step puresar hail.`],
        "gentle-humor": [`He halke thavta yete bina guntavit.`, `Ata puri kushti laadaaychi garj nahi.`],
        direct: [`Ata he overcomplicate karaayche nahi.`, `Aadhi real bhaag dharuya.`],
    };

    const reflectLinesMr = [
        keyTopic ? `Tumhi ${keyTopic} baadal sangitlat — tyaat ata kaay saglyyaat jast daabtay?` : `Yaatla kaay saglyyaat jast jaanvatoay ata?`,
        `Yaatlya kaay saglyyaat uncomfortable aahe?`,
        `Ek goshta nivadaychee asteel jo saglyyaat jast tras detoy — ti kaay aseel?`,
        `Tumhala ya situation madhe kaay vegale hove ase vaatate?`,
    ];

    const nextStepLinesMr = [
        `Bolat raha, ki ek chhoti goshta try karuya — jo yogya vaatate te.`,
        `Kahi lok aaghi sab bolun taktat, kahina plan pahije. Tumhi ata kuthe aahat?`,
        `He ughadat rahile, ki ek chhota paav. Kaay jast upyogi vaatel ata?`,
        `Mi sobat aahe — bolat raha ki kainchik concrete karuya.`,
    ];

    const listeningOnlyExtrasMr = [
        `Ata he figure out karayla ghai nahi.`,
        `Tumhi he sab feel karayla harakhat nahi — bilkul theek aahe.`,
        `Mi itheche aahe. Kaay vaatel te sanga — zyada ki kami.`,
        `Yala neatly wrap up karayla nako.`,
    ];

    // ── International language banks (zh, es, ar, fr, pt, ru, id, ur) ────────────
    // NOTE: These banks use carefully translated content. Native speaker review
    // recommended for production accuracy — especially for Arabic (RTL) and
    // culturally-specific expressions. Mark reviewed with: // reviewed: [lang] [date]

    const openersByToneZh: Record<LocalResponseTone, string[]> = {
        calm: [`我在您身边。`, `让我们慢慢来。`, `好的。我们一步一步来。`, `我在这里，不着急。`, `那种感觉是真实的。`, `慢慢来，我不会走。`],
        supportive: [`我在听。`, `谢谢您告诉我这些。`, `说出来需要勇气。`, `我很高兴您联系了我。`, `我在，好好说说。`, `这听起来真的很难。`],
        practical: [`好的。我们来理清楚。`, `我明白了。我们一步一步看。`, `让我们找到最关键的地方。`, `我在。我们把这个理清楚。`],
        coach: [`好，我在。我们先稳住。`, `我明白了。我们一步一步来。`, `让我们慢下来，找到站稳的地方。`, `我在听。我们把这个理清楚。`],
        "gentle-humor": [`好，我在这里。`, `嗯，我在听。`, `明白了。我在您身边。`, `来，我们把这个轻松一点——一小步一小步。`],
        direct: [`好。我在。`, `直接说吧。`, `明白了。我们稳住。`, `我在听。直奔主题吧。`],
    };

    const validationsZh: Record<typeof signal, string[]> = {
        sad: [`这真的很痛。`, `这种伤痛不会自己消失。`, `我很遗憾您正在经历这些。`, `这确实很难——不只是有点难，是真的很难。`, `您现在的感受完全说得通。`, `您不应该承受这些。`],
        anxious: [`听起来您的脑子正在全速运转。`, `这种压力从里面把人榨干。`, `在这种情况下感到不安是完全正常的。`, `同时面对这么多不确定，真的很沉。`, `对此感到焦虑是非常人之常情的反应。`, `您的神经系统在对某种真实的东西作出反应。`],
        angry: [`这种愤怒完全说得通。`, `这里发生了真实的事情——这种挫败感是有根据的。`, `换我也会这样感觉。`, `对，这真的不公平。`, `这种事会让任何人都感到难受。`, `对此感到愤怒是完全可以的。`],
        tired: [`这种疲惫不是睡一觉就能解决的。`, `您已经扛着很多东西很长时间了。`, `在这么多压力下精力不足是自然的。`, `这种疲惫慢慢积累，然后一下子就爆发出来。`, `您有权力被这些压垮。`, `这是真正的耗竭，不只是累。`],
        okay: [`多说一点。`, `我在——发生什么了？`, `您现在心里最压着您的是什么？`, `好的。现在脑子里最大的事情是什么？`],
    };

    const carryValidationsZh = [`这还在您心里——我感觉得到。`, `听起来这件事还没有沉淀下来，这说得通。`, `您还在这件事的中间，对吗？`, `它没有离开您。我们再多待一会儿。`, `有些事情总是在您那里反复出现。`];

    const extrasByToneZh: Record<LocalResponseTone, string[]> = {
        calm: [``, `现在只抓住一个部分就好。`, `不用着急把所有事情一次搞定。`, `我们可以不强迫自己，慢慢稳住。`],
        supportive: [``, `您不必一次扛起所有的重量。`, `先停在感觉最重的那个地方。`, `现在还乱也没关系。`],
        practical: [``, `先找到最重要的那一件事。`, `我们可以把这个拆开来看。`, `现在有一个有用的部分就够了。`],
        coach: [``, `先找到最可以行动的那个部分。`, `现在只需要一个稳定的行动。`, `不必一次把所有事情都想清楚。`],
        "gentle-humor": [``, `我们可以轻松一点，但不忽略它。`, `现在一个小改变就够了。`, `我还在这里陪着您。`],
        direct: [``, `我们保持清晰。`, `一次面对一个真实的部分。`, `现在只有下一个有用的部分重要。`],
    };

    const carryExtrasZh: Record<LocalResponseTone, string[]> = {
        calm: [`我们现在不必把这个推向任何地方。`, `我们可以就这样陪着它一会儿。`],
        supportive: [`您现在不必把它解释得很清楚。`, `我还在这里陪着您。`],
        practical: [`现在保持简单就好。`, `不需要整个答案，只要下一步清楚的部分。`],
        coach: [`先稳住，再行动。`, `之后一个扎实的步骤就够了。`],
        "gentle-humor": [`我们可以保持轻松，不要越搞越重。`, `现在不需要把整件事都解决掉。`],
        direct: [`现在不要把它复杂化。`, `先抓住真实的那个部分。`],
    };

    const reflectLinesZh = [
        keyTopic ? `您提到了${keyTopic}——那里面什么让您感觉最急迫？` : `现在这件事里，什么让您感觉最压着您？`,
        `这件事里，什么让您觉得最不舒服？`,
        `如果只能选一件最困扰您的事——会是什么？`,
        `您希望这个情况里什么是不同的？`,
    ];

    const nextStepLinesZh = [`我们可以继续聊，或者找一件小事去试试——哪个感觉对就哪个。`, `有些人需要先把话说出来。有些人想要一个计划。您现在是哪种状态？`, `我们可以继续摊开来看，或者找一个小动作。现在哪个更有用？`, `我在您身边——无论是继续聊还是找一件具体的事。`];

    const listeningOnlyExtrasZh = [`您现在不必把这个想清楚。`, `我不会走。想说多少就说多少。`, `您可以有所有这些感受。`, `不需要把这件事整理得很好。`];

    const openersByToneEs: Record<LocalResponseTone, string[]> = {
        calm: [`Estoy aquí contigo.`, `Vamos despacio con esto.`, `Está bien. Lo tomamos con calma.`, `Estoy aquí. Vamos parte por parte.`, `Eso tiene mucho sentido.`, `Tómate tu tiempo. No voy a ningún lado.`],
        supportive: [`Te escucho.`, `Gracias por contarme esto.`, `No fue fácil decirlo y lo hiciste.`, `Me alegra que hayas escrito.`, `Te estoy escuchando, de verdad.`, `Eso suena muy difícil.`],
        practical: [`Bien. Lo miramos con claridad.`, `Entendido. Lo tomamos paso a paso.`, `Vamos a ver qué es lo más importante.`, `Estoy aquí. Lo hacemos manejable.`],
        coach: [`Bien, estoy contigo. Primero nos estabilizamos.`, `Entendido. Lo vamos a ir desgranando.`, `Vamos a ir despacio y encontrar un punto firme.`, `Te escucho. Lo vemos parte por parte.`],
        "gentle-humor": [`Bien, aquí estoy.`, `Hmm, te escucho.`, `Entendido. Estoy contigo.`, `Vamos a hacer esto un poco más liviano — un pequeño paso a la vez.`],
        direct: [`Bien. Estoy aquí.`, `Vamos directos.`, `Entendido. Lo mantenemos estable.`, `Te escucho. Al grano.`],
    };

    const validationsEs: Record<typeof signal, string[]> = {
        sad: [`Eso suena realmente doloroso.`, `Ese tipo de dolor no desaparece solo.`, `Lo siento mucho, de verdad.`, `Esto es genuinamente difícil — no solo un poco, bastante.`, `Lo que estás sintiendo tiene todo el sentido.`, `No mereces esto.`],
        anxious: [`Parece que tu mente está corriendo a toda velocidad.`, `Ese tipo de presión agota por dentro.`, `Tiene todo el sentido que te sientas al límite con esto.`, `Es mucho cargar tanta incertidumbre de golpe.`, `Sentir ansiedad por esto es una respuesta muy humana.`, `Tu sistema nervioso está reaccionando a algo real.`],
        angry: [`Ese enojo tiene todo el sentido.`, `Aquí pasó algo real — esa frustración es válida.`, `Yo me sentiría igual.`, `Sí — eso es genuinamente injusto.`, `Este tipo de cosas les cala hondo a cualquiera.`, `Está bien estar enojado por esto.`],
        tired: [`Ese agotamiento va más allá de lo que el sueño puede arreglar.`, `Has estado cargando mucho por mucho tiempo.`, `Con todo esto, es lógico que tu energía esté baja.`, `Ese tipo de cansancio se acumula en silencio y luego golpea de una vez.`, `Tienes todo el derecho de estar agotado por esto.`, `Eso es un desgaste real, no solo cansancio.`],
        okay: [`Cuéntame un poco más.`, `Estoy aquí — ¿qué está pasando?`, `¿Con qué estás más cargado ahora mismo?`, `¿Qué es lo que más está en tu cabeza?`],
    };

    const carryValidationsEs = [`Esto sigue estando contigo — lo puedo sentir.`, `Parece que esto todavía no se ha asentado, y tiene sentido.`, `Todavía estás en medio de esto, ¿verdad?`, `Esto no te ha soltado. Quedémonos con esto un momento más.`, `Algo de esto sigue volviendo para ti.`];

    const extrasByToneEs: Record<LocalResponseTone, string[]> = {
        calm: [``, `Por ahora podemos quedarnos con una sola parte.`, `No hay apuro con todo.`, `Podemos mantener esto estable sin forzarlo.`],
        supportive: [``, `No tienes que cargar con todo a la vez.`, `Quedémonos con lo que se siente más pesado primero.`, `Está bien si todo sigue sintiendo desordenado.`],
        practical: [``, `Solo miremos lo más importante primero.`, `Podemos hacer esto manejable.`, `Una cosa útil es suficiente por ahora.`],
        coach: [``, `Encontremos la parte más trabajable primero.`, `Solo necesitamos un paso firme ahora.`, `No tienes que desenredar todo a la vez.`],
        "gentle-humor": [``, `Podemos mantener esto un poco más liviano sin ignorarlo.`, `Un pequeño cambio es suficiente por ahora.`, `Sigo aquí contigo.`],
        direct: [``, `Mantengamos esto claro.`, `Podemos ver una parte real a la vez.`, `Solo importa el siguiente paso útil ahora.`],
    };

    const carryExtrasEs: Record<LocalResponseTone, string[]> = {
        calm: [`No tenemos que empujar esto a ningún lado todavía.`, `Podemos quedarnos con ello un momento.`],
        supportive: [`No tienes que explicarlo perfectamente ahora.`, `Sigo aquí contigo en esto.`],
        practical: [`Lo mantenemos simple por ahora.`, `No necesitamos toda la respuesta, solo el siguiente paso claro.`],
        coach: [`Primero estabilizamos esto, luego actuamos.`, `Un paso sólido después es suficiente.`],
        "gentle-humor": [`Podemos mantenerlo suave sin hacerlo más pesado.`, `No hay que resolver todo ahora.`],
        direct: [`No lo compliquemos ahora.`, `Primero la parte real.`],
    };

    const reflectLinesEs = [
        keyTopic ? `Mencionaste ${keyTopic} — ¿qué parte de eso se siente más urgente ahora?` : `¿Qué parte de esto es la que más te pesa ahora mismo?`,
        `¿Qué es lo que más incomodidad te genera en esto?`,
        `Si tuvieras que elegir una sola cosa que más te molesta — ¿cuál sería?`,
        `¿Qué desearías que fuera diferente en esta situación?`,
    ];

    const nextStepLinesEs = [`Podemos seguir hablando de esto, o encontrar una pequeña cosa para intentar — lo que se sienta mejor.`, `Algunos necesitan decirlo todo primero. Otros quieren un plan. ¿Dónde estás tú?`, `Podemos seguir desempacando esto, o encontrar un pequeño movimiento. ¿Qué se siente más útil ahora?`, `Estoy contigo — ya sea para seguir hablando o para encontrar algo concreto.`];

    const listeningOnlyExtrasEs = [`No tienes que resolver esto ahora.`, `No me voy a ningún lado. Di todo lo que necesites.`, `Tienes permitido sentir todo esto.`, `No necesitas envolver esto ordenadamente.`];

    const openersByToneAr: Record<LocalResponseTone, string[]> = {
        calm: [`أنا هنا معك.`, `لنأخذ هذا ببطء.`, `حسناً. دعنا نأخذه بهدوء.`, `أنا هنا. لنأخذه خطوة بخطوة.`, `هذا منطقي تماماً.`, `خذ وقتك. لن أذهب إلى أي مكان.`],
        supportive: [`أنا أسمعك.`, `شكراً لك على إخباري بهذا.`, `احتاج هذا شجاعة لقوله.`, `أنا سعيد أنك تواصلت.`, `أنا أستمع، بشكل كامل.`, `هذا يبدو صعباً حقاً.`],
        practical: [`حسناً. لنرَ هذا بوضوح.`, `فهمت. لنأخذه خطوة بخطوة.`, `دعنا نجد الجزء الأكثر أهمية.`, `أنا هنا. دعنا نجعله قابلاً للتعامل.`],
        coach: [`حسناً، أنا هنا. لنستقر أولاً.`, `فهمت. سنأخذه خطوة بخطوة.`, `دعنا نتمهل ونجد موطئ قدم.`, `أنا أسمعك. لنراه جزءاً جزءاً.`],
        "gentle-humor": [`حسناً، أنا هنا.`, `همم، أنا أسمعك.`, `فهمت. أنا معك.`, `لنجعل هذا أخف قليلاً — خطوة صغيرة في كل مرة.`],
        direct: [`حسناً. أنا هنا.`, `لنكن مباشرين.`, `فهمت. لنحافظ على الاستقرار.`, `أنا أسمعك. لنصل إلى الجوهر.`],
    };

    const validationsAr: Record<typeof signal, string[]> = {
        sad: [`هذا مؤلم حقاً.`, `هذا النوع من الألم لا يختفي من تلقاء نفسه.`, `أنا آسف أنك تمر بهذا.`, `هذا صعب بحق — ليس قليلاً، بل كثيراً.`, `ما تشعر به منطقي تماماً.`, `لم تستحق هذا.`],
        anxious: [`يبدو أن عقلك يعمل بأقصى سرعة.`, `هذا النوع من الضغط مرهق من الداخل.`, `من المنطقي تماماً أن تشعر بهذا التوتر.`, `تحمّل كل هذا الغموض دفعة واحدة أمر ثقيل.`, `القلق على هذا استجابة بشرية جداً.`, `جهازك العصبي يتفاعل مع شيء حقيقي.`],
        angry: [`هذا الغضب منطقي تماماً.`, `شيء حقيقي حدث هنا — هذا الإحباط مبرر.`, `كنت سأشعر بنفس الطريقة.`, `نعم — هذا ظلم حقيقي.`, `هذا النوع من الأشياء يؤثر في أي شخص.`, `من الطبيعي أن تغضب على هذا.`],
        tired: [`هذا الإرهاق أعمق مما يستطيع النوم إصلاحه.`, `لقد كنت تحمل الكثير لفترة طويلة.`, `لا عجب أن طاقتك منخفضة — هذا كثير.`, `هذا النوع من التعب يتراكم بهدوء ثم يصطدم بك دفعة واحدة.`, `من حقك أن تكون منهكاً من هذا.`, `هذا استنزاف حقيقي، وليس مجرد تعب.`],
        okay: [`أخبرني أكثر.`, `أنا هنا — ماذا يجري؟`, `ما الذي يثقل عليك أكثر الآن؟`, `ما الأمر الأكبر في ذهنك الآن؟`],
    };

    const carryValidationsAr = [`هذا لا يزال معك — أستطيع أن أشعر بذلك.`, `يبدو أن هذا لم يستقر بعد، وهذا منطقي.`, `أنت لا تزال في منتصف هذا، أليس كذلك؟`, `لم يتركك هذا. دعنا نبقى معه لحظة أطول.`, `هناك شيء في هذا يعود إليك مراراً.`];

    const extrasByToneAr: Record<LocalResponseTone, string[]> = {
        calm: [``, `يمكننا البقاء مع جزء واحد الآن.`, `لا داعي للتسرع.`, `يمكننا إبقاء هذا مستقراً دون إجبار أنفسنا.`],
        supportive: [``, `لا يجب عليك حمل كل هذا دفعة واحدة.`, `دعنا نبقى مع أثقل الأجزاء أولاً.`, `من الجيد أن يظل الأمر فوضوياً في الوقت الحالي.`],
        practical: [``, `لننظر أولاً إلى الأكثر أهمية.`, `يمكننا جعل هذا قابلاً للتعامل.`, `جزء واحد مفيد يكفي الآن.`],
        coach: [``, `دعنا نجد أكثر الأجزاء قابلية للتنفيذ.`, `نحتاج فقط إلى خطوة واحدة مستقرة الآن.`, `لست مضطراً لحل كل شيء دفعة واحدة.`],
        "gentle-humor": [``, `يمكننا الإبقاء على هذا أخف قليلاً دون تجاهله.`, `تغيير صغير واحد يكفي الآن.`, `ما زلت هنا معك.`],
        direct: [``, `دعنا نحافظ على الوضوح.`, `يمكننا التعامل مع جزء حقيقي واحد في كل مرة.`, `فقط الجزء المفيد التالي مهم الآن.`],
    };

    const carryExtrasAr: Record<LocalResponseTone, string[]> = {
        calm: [`لسنا مضطرين لدفع هذا إلى أي مكان الآن.`, `يمكننا البقاء معه لحظة.`],
        supportive: [`لا يجب عليك تفسيره بشكل مثالي الآن.`, `ما زلت هنا معك فيه.`],
        practical: [`نحافظ على البساطة الآن.`, `لا نحتاج إلى الإجابة الكاملة، فقط الجزء الواضح التالي.`],
        coach: [`نستقر أولاً قبل أي شيء.`, `خطوة راسخة لاحقاً تكفي.`],
        "gentle-humor": [`يمكننا إبقائه خفيفاً دون تعقيد.`, `لسنا بحاجة لحل كل شيء الآن.`],
        direct: [`لا نجعله معقداً الآن.`, `الجزء الحقيقي أولاً.`],
    };

    const reflectLinesAr = [
        keyTopic ? `ذكرت ${keyTopic} — ما الجزء الذي يبدو أكثر إلحاحاً الآن؟` : `ما الجزء من هذا الذي يثقل عليك أكثر الآن؟`,
        `ما الذي يسبب لك أكبر قدر من عدم الارتياح في هذا؟`,
        `إذا كان عليك اختيار شيء واحد يزعجك أكثر — ما الذي سيكون؟`,
        `ماذا تتمنى لو كان مختلفاً في هذا الموقف؟`,
    ];

    const nextStepLinesAr = [`يمكننا الاستمرار في الحديث، أو إيجاد شيء صغير نحاوله — أيهما يبدو صحيحاً.`, `بعض الناس يحتاجون إلى قول كل شيء أولاً. والبعض يريد خطة. أين أنت الآن؟`, `يمكننا الاستمرار في الحفر، أو إيجاد حركة صغيرة. ما الذي يبدو أكثر فائدة؟`, `أنا معك — سواء كان الأمر الاستمرار في الحديث أو إيجاد شيء ملموس.`];

    const listeningOnlyExtrasAr = [`لا يجب عليك معرفة هذا الآن.`, `لن أذهب إلى أي مكان. قل ما تحتاج.`, `يمكنك الشعور بكل هذا.`, `لا تحتاج إلى تلخيص هذا بشكل أنيق.`];

    const openersByToneFr: Record<LocalResponseTone, string[]> = {
        calm: [`Je suis là avec vous.`, `Prenons ça doucement.`, `D'accord. On y va à notre rythme.`, `Je suis là. Un pas à la fois.`, `Ça fait sens de se sentir comme ça.`, `Prenez votre temps. Je ne vais nulle part.`],
        supportive: [`Je vous écoute.`, `Merci de m'avoir dit ça.`, `Il fallait du courage pour le dire.`, `Je suis content·e que vous ayez écrit.`, `Je vous écoute vraiment.`, `Ça a l'air vraiment difficile.`],
        practical: [`D'accord. Voyons ça clairement.`, `Je comprends. On y va étape par étape.`, `Trouvons ce qui est le plus important.`, `Je suis là. On fait ça de façon gérable.`],
        coach: [`Bien, je suis là. On se stabilise d'abord.`, `Je comprends. On y va pas à pas.`, `Ralentissons et trouvons un point d'appui.`, `Je vous écoute. On voit ça partie par partie.`],
        "gentle-humor": [`Bien, je suis là.`, `Hmm, je vous écoute.`, `Je comprends. Je suis avec vous.`, `On va alléger un peu tout ça — un petit pas à la fois.`],
        direct: [`Bien. Je suis là.`, `On va droit au but.`, `Je comprends. On reste stable.`, `Je vous écoute. Allons à l'essentiel.`],
    };

    const validationsFr: Record<typeof signal, string[]> = {
        sad: [`C'est vraiment douloureux.`, `Ce genre de douleur ne s'en va pas tout seul.`, `Je suis désolé·e que vous traversiez ça.`, `C'est vraiment difficile — pas juste un peu, vraiment.`, `Ce que vous ressentez est tout à fait compréhensible.`, `Vous ne méritiez pas ça.`],
        anxious: [`On dirait que votre esprit tourne à plein régime.`, `Ce genre de pression épuise de l'intérieur.`, `Ça fait sens de se sentir sur les nerfs avec tout ça.`, `Tenir autant d'incertitude en même temps, c'est lourd.`, `Ressentir de l'anxiété pour ça, c'est humain.`, `Votre système nerveux réagit à quelque chose de réel.`],
        angry: [`Cette colère est tout à fait compréhensible.`, `Il s'est passé quelque chose de réel ici — cette frustration est valide.`, `Je ressentirais la même chose à votre place.`, `Oui — c'est genuinement injuste.`, `Ce genre de chose affecte tout le monde.`, `C'est tout à fait normal d'être en colère pour ça.`],
        tired: [`Cette fatigue va plus loin que ce que le sommeil peut réparer.`, `Vous portez beaucoup depuis longtemps.`, `Pas étonnant que votre énergie soit basse — c'est beaucoup.`, `Ce genre de fatigue s'accumule en silence puis tout s'effondre d'un coup.`, `Vous avez le droit d'être épuisé·e par tout ça.`, `C'est un vrai épuisement, pas juste de la fatigue.`],
        okay: [`Dites-m'en un peu plus.`, `Je suis là — qu'est-ce qui se passe ?`, `Qu'est-ce qui vous pèse le plus en ce moment ?`, `C'est quoi la principale chose en tête ?`],
    };

    const carryValidationsFr = [`C'est toujours avec vous — je le sens.`, `On dirait que ça n'a pas encore été digéré, et c'est normal.`, `Vous êtes encore au milieu de tout ça, n'est-ce pas ?`, `Ça ne vous a pas lâché·e. Restons-y un peu plus longtemps.`, `Il y a quelque chose dans tout ça qui revient sans cesse.`];

    const extrasByToneFr: Record<LocalResponseTone, string[]> = {
        calm: [``, `Pour l'instant, on peut s'arrêter sur une partie.`, `Pas besoin de tout régler d'un coup.`, `On peut rester stable sans se forcer.`],
        supportive: [``, `Vous n'avez pas à tout porter en même temps.`, `Restons avec ce qui semble le plus lourd en premier.`, `C'est okay si tout semble encore confus.`],
        practical: [``, `Regardons d'abord ce qui est le plus important.`, `On peut rendre ça gérable.`, `Un élément utile suffit pour l'instant.`],
        coach: [``, `Trouvons d'abord la partie la plus actionnable.`, `On n'a besoin que d'un seul mouvement stable.`, `Vous n'avez pas à tout démêler en même temps.`],
        "gentle-humor": [``, `On peut garder ça un peu plus léger sans l'ignorer.`, `Un petit changement suffit pour l'instant.`, `Je suis toujours là avec vous.`],
        direct: [``, `Restons clair·e·s.`, `On peut traiter une vraie partie à la fois.`, `Seule la prochaine étape utile compte maintenant.`],
    };

    const carryExtrasFr: Record<LocalResponseTone, string[]> = {
        calm: [`On n'a pas à forcer ça quelque part encore.`, `On peut juste rester avec ça un moment.`],
        supportive: [`Vous n'avez pas à l'expliquer parfaitement là.`, `Je suis toujours là avec vous dans ça.`],
        practical: [`On garde ça simple pour l'instant.`, `On n'a pas besoin de toute la réponse, juste la prochaine pièce claire.`],
        coach: [`On stabilise d'abord avant de faire quoi que ce soit.`, `Une étape solide plus tard suffit.`],
        "gentle-humor": [`On peut garder ça doux sans l'alourdir.`, `Pas besoin de tout résoudre maintenant.`],
        direct: [`On ne complique pas ça là.`, `On reste d'abord sur la partie réelle.`],
    };

    const reflectLinesFr = [
        keyTopic ? `Vous avez mentionné ${keyTopic} — quelle partie semble la plus urgente maintenant ?` : `Quelle partie de tout ça vous pèse le plus en ce moment ?`,
        `Qu'est-ce qui vous semble le plus inconfortable là-dedans ?`,
        `S'il fallait choisir une seule chose qui vous dérange le plus — ce serait quoi ?`,
        `Qu'est-ce que vous aimeriez voir différemment dans cette situation ?`,
    ];

    const nextStepLinesFr = [`On peut continuer à en parler, ou trouver une petite chose à essayer — ce qui semble juste.`, `Certains ont besoin de tout dire d'abord. D'autres veulent un plan. Où en êtes-vous ?`, `On peut continuer à déposer tout ça, ou trouver un petit mouvement. Qu'est-ce qui serait le plus utile ?`, `Je suis là — que ce soit pour continuer à parler ou trouver quelque chose de concret.`];

    const listeningOnlyExtrasFr = [`Vous n'avez pas à comprendre ça maintenant.`, `Je ne vais nulle part. Dites autant ou aussi peu que vous en avez besoin.`, `Vous avez le droit de ressentir tout ça.`, `Vous n'avez pas à emballer ça proprement.`];

    const openersByTonePt: Record<LocalResponseTone, string[]> = {
        calm: [`Estou aqui com você.`, `Vamos devagar com isso.`, `Tá bom. Vamos com calma.`, `Estou aqui. Vamos por partes.`, `Faz sentido se sentir assim.`, `Pode levar o tempo que precisar. Não vou a lugar nenhum.`],
        supportive: [`Estou te ouvindo.`, `Obrigado·a por me contar isso.`, `Tomar coragem pra falar sobre isso não é fácil.`, `Fico feliz que você entrou em contato.`, `Estou te escutando, de verdade.`, `Isso parece muito difícil.`],
        practical: [`Tá bom. Vamos entender isso com clareza.`, `Entendi. Vamos por partes.`, `Vamos encontrar o que é mais importante.`, `Estou aqui. Vamos tornar isso gerenciável.`],
        coach: [`Certo, estou aqui. Primeiro a gente se estabiliza.`, `Entendi. Vamos ir passo a passo.`, `Vamos devagar e encontrar uma base firme.`, `Te ouço. Vamos ver cada parte.`],
        "gentle-humor": [`Certo, estou aqui.`, `Hmm, te ouço.`, `Entendi. Estou com você.`, `Vamos tornar isso um pouco mais leve — um passo de cada vez.`],
        direct: [`Certo. Estou aqui.`, `Vamos direto ao ponto.`, `Entendi. Vamos manter a estabilidade.`, `Te ouço. Sem rodeios.`],
    };

    const validationsPt: Record<typeof signal, string[]> = {
        sad: [`Isso dói de verdade.`, `Esse tipo de dor não some sozinha.`, `Sinto muito que você está passando por isso.`, `É genuinamente difícil — não só um pouco, muito.`, `O que você está sentindo faz todo sentido.`, `Você não merecia isso.`],
        anxious: [`Parece que sua mente está acelerada.`, `Esse tipo de pressão esgota por dentro.`, `Faz todo sentido se sentir no limite com tudo isso.`, `Segurar tanta incerteza de uma vez é muito pesado.`, `Sentir ansiedade por isso é uma resposta muito humana.`, `Seu sistema nervoso está reagindo a algo real.`],
        angry: [`Essa raiva faz todo sentido.`, `Algo real aconteceu aqui — essa frustração é válida.`, `Eu me sentiria do mesmo jeito.`, `Sim — isso é genuinamente injusto.`, `Esse tipo de coisa incomoda qualquer pessoa.`, `Tá tudo bem estar com raiva disso.`],
        tired: [`Esse cansaço vai além do que o sono pode resolver.`, `Você vem carregando muito por muito tempo.`, `Com tudo isso, é natural que sua energia esteja baixa.`, `Esse tipo de cansaço vai se acumulando e bate de uma vez.`, `Você tem todo o direito de estar esgotado·a com isso.`, `Isso é um esgotamento real, não só cansaço.`],
        okay: [`Me conta um pouco mais.`, `Estou aqui — o que está acontecendo?`, `O que está pesando mais pra você agora?`, `O que é a coisa mais importante na sua cabeça?`],
    };

    const carryValidationsPt = [`Isso ainda está com você — consigo sentir isso.`, `Parece que isso ainda não se assentou, e faz sentido.`, `Você ainda está no meio disso, não é?`, `Isso não te soltou. Vamos ficar com isso um pouco mais.`, `Tem algo nisso que continua voltando pra você.`];

    const extrasByTonePt: Record<LocalResponseTone, string[]> = {
        calm: [``, `Por enquanto podemos focar em uma parte só.`, `Não precisa resolver tudo de uma vez.`, `Podemos manter isso estável sem forçar.`],
        supportive: [``, `Você não precisa carregar tudo de uma vez.`, `Vamos ficar com o que está mais pesado primeiro.`, `Tá bom se tudo ainda parece confuso.`],
        practical: [``, `Vamos olhar o mais importante primeiro.`, `Podemos tornar isso gerenciável.`, `Uma coisa útil já é suficiente por agora.`],
        coach: [``, `Vamos encontrar a parte mais acionável primeiro.`, `Só precisamos de um movimento firme agora.`, `Você não precisa desembaraçar tudo de uma vez.`],
        "gentle-humor": [``, `Podemos manter isso um pouco mais leve sem ignorar.`, `Uma pequena mudança já é o suficiente.`, `Ainda estou aqui com você.`],
        direct: [``, `Vamos manter isso claro.`, `Podemos lidar com uma parte real de cada vez.`, `Só o próximo passo útil importa agora.`],
    };

    const carryExtrasPt: Record<LocalResponseTone, string[]> = {
        calm: [`Não precisamos empurrar isso pra lugar nenhum ainda.`, `Podemos só ficar com isso um momento.`],
        supportive: [`Você não precisa explicar perfeitamente agora.`, `Ainda estou aqui com você nisso.`],
        practical: [`Mantemos simples por enquanto.`, `Não precisamos de toda a resposta, só do próximo passo claro.`],
        coach: [`Primeiro a gente estabiliza, depois age.`, `Um passo firme depois já é suficiente.`],
        "gentle-humor": [`Podemos manter isso suave sem complicar.`, `Não precisa resolver tudo agora.`],
        direct: [`Não vamos complicar isso agora.`, `Primeiro a parte real.`],
    };

    const reflectLinesPt = [
        keyTopic ? `Você mencionou ${keyTopic} — o que parece mais urgente nisso?` : `O que está pesando mais pra você nisso agora?`,
        `O que gera mais desconforto nisso tudo?`,
        `Se tivesse que escolher uma coisa que está te incomodando mais — qual seria?`,
        `O que você gostaria que fosse diferente nessa situação?`,
    ];

    const nextStepLinesPt = [`A gente pode continuar conversando sobre isso, ou encontrar uma coisa pequena pra tentar — o que parecer certo.`, `Algumas pessoas precisam falar tudo primeiro. Outras querem um plano. Onde você está?`, `Podemos continuar desempacotando isso, ou encontrar um movimento pequeno. O que parece mais útil agora?`, `Estou aqui com você — seja pra continuar conversando ou encontrar algo concreto.`];

    const listeningOnlyExtrasPt = [`Você não precisa resolver isso agora.`, `Não vou a lugar nenhum. Fala o quanto precisar.`, `Você pode sentir tudo isso.`, `Não precisa empacotar isso arrumado.`];

    const openersByToneRu: Record<LocalResponseTone, string[]> = {
        calm: [`Я здесь с вами.`, `Давайте разберёмся с этим не спеша.`, `Хорошо. Возьмём это спокойно.`, `Я здесь. Давайте разберём по частям.`, `Это понятно — так чувствовать.`, `Не торопитесь. Я никуда не уйду.`],
        supportive: [`Я слушаю вас.`, `Спасибо, что рассказали мне.`, `Это требует смелости — говорить об этом.`, `Рад(а), что вы написали.`, `Я слушаю — внимательно.`, `Это звучит очень тяжело.`],
        practical: [`Хорошо. Давайте посмотрим на это чётко.`, `Понял(а). Разберём шаг за шагом.`, `Найдём самое важное.`, `Я здесь. Сделаем это управляемым.`],
        coach: [`Хорошо, я здесь. Сначала стабилизируемся.`, `Понял(а). Разберём постепенно.`, `Давайте замедлимся и найдём точку опоры.`, `Я слушаю. Разберём по частям.`],
        "gentle-humor": [`Хорошо, я здесь.`, `Хм, слушаю вас.`, `Понял(а). Я с вами.`, `Давайте сделаем это чуть легче — по одному маленькому шагу.`],
        direct: [`Хорошо. Я здесь.`, `Говорите прямо.`, `Понял(а). Держимся устойчиво.`, `Слушаю. Сразу к сути.`],
    };

    const validationsRu: Record<typeof signal, string[]> = {
        sad: [`Это действительно больно.`, `Такая боль не проходит сама по себе.`, `Мне жаль, что вы через это проходите.`, `Это действительно тяжело — не немного, а по-настоящему.`, `То, что вы чувствуете, совершенно понятно.`, `Вы не заслужили этого.`],
        anxious: [`Похоже, ваш ум работает на полной скорости.`, `Такое давление изматывает изнутри.`, `Чувствовать себя на грани в такой ситуации — это нормально.`, `Держать столько неопределённости сразу — это тяжело.`, `Тревога по этому поводу — очень человечная реакция.`, `Ваша нервная система реагирует на что-то реальное.`],
        angry: [`Этот гнев совершенно понятен.`, `Здесь что-то реальное произошло — это раздражение обоснованно.`, `Я бы чувствовал(а) то же самое.`, `Да — это действительно несправедливо.`, `Такое задевает любого человека.`, `Злиться на это — нормально.`],
        tired: [`Такая усталость глубже того, что сон может исправить.`, `Вы несёте много уже долгое время.`, `Неудивительно, что нет сил — это много.`, `Такая усталость накапливается тихо, а потом бьёт разом.`, `Вы имеете право быть этим измотаны.`, `Это настоящее истощение, а не просто усталость.`],
        okay: [`Расскажите немного больше.`, `Я здесь — что происходит?`, `Что сейчас давит на вас больше всего?`, `Что занимает ваши мысли больше всего?`],
    };

    const carryValidationsRu = [`Это всё ещё с вами — я чувствую это.`, `Похоже, это ещё не осело — и это понятно.`, `Вы всё ещё в середине этого, правда?`, `Оно не отпустило вас. Побудем с этим ещё немного.`, `Что-то в этом всё время возвращается к вам.`];

    const extrasByToneRu: Record<LocalResponseTone, string[]> = {
        calm: [``, `Сейчас можно сосредоточиться на одной части.`, `Не нужно торопиться с этим.`, `Можно держаться устойчиво без лишнего давления.`],
        supportive: [``, `Вам не нужно нести всё сразу.`, `Остановимся на том, что давит больше всего.`, `Хорошо, если всё ещё кажется запутанным.`],
        practical: [``, `Давайте сначала найдём самое важное.`, `Можно сделать это управляемым.`, `Одного полезного шага пока достаточно.`],
        coach: [``, `Найдём самую рабочую часть сначала.`, `Сейчас нужен только один устойчивый шаг.`, `Не нужно разбираться во всём сразу.`],
        "gentle-humor": [``, `Можно немного облегчить это, не игнорируя.`, `Одного маленького сдвига пока достаточно.`, `Я всё ещё здесь с вами.`],
        direct: [``, `Держимся ясности.`, `Можно разбирать одну реальную часть за раз.`, `Только следующий полезный шаг важен сейчас.`],
    };

    const carryExtrasRu: Record<LocalResponseTone, string[]> = {
        calm: [`Не нужно никуда подталкивать это сейчас.`, `Можно просто побыть с этим немного.`],
        supportive: [`Вам не нужно объяснять это идеально сейчас.`, `Я всё ещё здесь с вами.`],
        practical: [`Держим это простым пока.`, `Не нужен весь ответ, только следующий чёткий шаг.`],
        coach: [`Сначала стабилизируемся, потом действуем.`, `Одного твёрдого шага позже достаточно.`],
        "gentle-humor": [`Можно держать это мягко, без лишних сложностей.`, `Не нужно решать всё сейчас.`],
        direct: [`Не усложняем это сейчас.`, `Сначала реальная часть.`],
    };

    const reflectLinesRu = [
        keyTopic ? `Вы упомянули ${keyTopic} — что в этом кажется самым срочным сейчас?` : `Что из всего этого давит на вас больше всего прямо сейчас?`,
        `Что вызывает наибольший дискомфорт в этом?`,
        `Если выбрать одно, что беспокоит вас больше всего — что это?`,
        `Что вы хотели бы видеть по-другому в этой ситуации?`,
    ];

    const nextStepLinesRu = [`Можем продолжить разговор или найти одно маленькое дело — что кажется правильным.`, `Одним нужно сначала всё высказать. Другие хотят план. Где вы сейчас?`, `Можем продолжить разбирать это или найти маленькое действие. Что кажется полезнее?`, `Я с вами — будь то продолжение разговора или что-то конкретное.`];

    const listeningOnlyExtrasRu = [`Вам не нужно разбираться в этом прямо сейчас.`, `Я никуда не ухожу. Говорите столько, сколько нужно.`, `Вы можете чувствовать всё это.`, `Не нужно всё это аккуратно упаковывать.`];

    const openersByToneId: Record<LocalResponseTone, string[]> = {
        calm: [`Aku di sini bersamamu.`, `Mari kita hadapi ini pelan-pelan.`, `Oke. Kita ambil dengan tenang.`, `Aku di sini. Kita lihat satu per satu.`, `Wajar kalau merasa seperti itu.`, `Ambil waktumu. Aku tidak ke mana-mana.`],
        supportive: [`Aku mendengarmu.`, `Terima kasih sudah cerita ini kepadaku.`, `Butuh keberanian untuk mengatakannya.`, `Senang kamu menghubungiku.`, `Aku mendengarkan sepenuhnya.`, `Kedengarannya benar-benar sulit.`],
        practical: [`Oke. Kita lihat ini dengan jelas.`, `Aku mengerti. Kita ambil selangkah demi selangkah.`, `Mari cari bagian yang paling penting.`, `Aku di sini. Kita buat ini lebih terkelola.`],
        coach: [`Baik, aku di sini. Pertama kita stabilkan dulu.`, `Aku mengerti. Kita akan hadapi ini langkah demi langkah.`, `Mari kita perlambat dan temukan pijakan yang kuat.`, `Aku mendengarmu. Kita lihat satu bagian demi satu.`],
        "gentle-humor": [`Baik, aku di sini.`, `Hmm, aku mendengarmu.`, `Mengerti. Aku bersamamu.`, `Mari kita buat ini sedikit lebih ringan — satu langkah kecil.`],
        direct: [`Oke. Aku di sini.`, `Mari kita langsung saja.`, `Mengerti. Kita tetap stabil.`, `Aku mendengarmu. Langsung ke intinya.`],
    };

    const validationsId: Record<typeof signal, string[]> = {
        sad: [`Ini sungguh menyakitkan.`, `Rasa sakit seperti ini tidak hilang begitu saja.`, `Aku minta maaf kamu mengalami ini.`, `Ini sungguh berat — bukan hanya sedikit, tapi benar-benar berat.`, `Apa yang kamu rasakan sangat masuk akal.`, `Kamu tidak layak mengalami ini.`],
        anxious: [`Sepertinya pikiranmu sedang berjalan sangat cepat.`, `Tekanan seperti ini menguras dari dalam.`, `Wajar sekali merasa gelisah dengan semua ini.`, `Menanggung begitu banyak ketidakpastian sekaligus memang berat.`, `Merasa cemas tentang ini adalah respons yang sangat manusiawi.`, `Sistem sarafmu sedang bereaksi terhadap sesuatu yang nyata.`],
        angry: [`Kemarahan itu sangat masuk akal.`, `Ada sesuatu yang nyata terjadi di sini — frustrasi itu valid.`, `Aku pun akan merasakan hal yang sama.`, `Ya — itu sungguh tidak adil.`, `Hal seperti ini memang mengganggu siapa pun.`, `Tidak apa-apa merasa marah tentang ini.`],
        tired: [`Kelelahan ini lebih dalam dari yang bisa diperbaiki oleh tidur.`, `Kamu sudah menanggung banyak hal sejak lama.`, `Wajar kalau energimu rendah — ini memang banyak.`, `Kelelahan seperti ini menumpuk pelan-pelan lalu menghantam sekaligus.`, `Kamu boleh merasa kelelahan karena ini.`, `Ini kelelahan yang nyata, bukan sekadar capek.`],
        okay: [`Ceritakan sedikit lagi.`, `Aku di sini — ada apa?`, `Apa yang paling membebanimu sekarang?`, `Apa hal terbesar yang ada di pikiranmu?`],
    };

    const carryValidationsId = [`Ini masih bersamamu — aku merasakannya.`, `Sepertinya ini belum selesai dalam dirimu, dan itu wajar.`, `Kamu masih di tengah-tengah ini, kan?`, `Ini belum melepaskanmu. Mari kita tinggal di sini sedikit lebih lama.`, `Ada sesuatu tentang ini yang terus kembali untukmu.`];

    const extrasByToneId: Record<LocalResponseTone, string[]> = {
        calm: [``, `Untuk sekarang, kita fokus pada satu bagian saja.`, `Tidak perlu terburu-buru.`, `Kita bisa tetap stabil tanpa memaksanya.`],
        supportive: [``, `Kamu tidak perlu menanggung semuanya sekaligus.`, `Mari kita tinggal dulu di bagian yang terasa paling berat.`, `Tidak apa-apa kalau semuanya masih terasa kacau.`],
        practical: [``, `Pertama kita lihat yang paling penting.`, `Kita bisa membuat ini lebih terkelola.`, `Satu hal yang berguna sudah cukup untuk sekarang.`],
        coach: [``, `Mari temukan bagian yang paling bisa dijalankan dulu.`, `Kita hanya butuh satu langkah yang mantap sekarang.`, `Kamu tidak perlu mengurai semuanya sekaligus.`],
        "gentle-humor": [``, `Kita bisa membuat ini sedikit lebih ringan tanpa mengabaikannya.`, `Satu perubahan kecil sudah cukup untuk sekarang.`, `Aku masih di sini bersamamu.`],
        direct: [``, `Kita tetap jelas.`, `Kita bisa hadapi satu bagian nyata sekaligus.`, `Hanya langkah berguna berikutnya yang penting sekarang.`],
    };

    const carryExtrasId: Record<LocalResponseTone, string[]> = {
        calm: [`Kita tidak perlu mendorong ini ke mana-mana dulu.`, `Kita bisa tinggal bersamanya sebentar.`],
        supportive: [`Kamu tidak perlu menjelaskan ini dengan sempurna sekarang.`, `Aku masih di sini bersamamu.`],
        practical: [`Kita jaga tetap sederhana dulu.`, `Kita tidak butuh semua jawaban, hanya langkah berikutnya yang jelas.`],
        coach: [`Pertama kita stabilkan sebelum melakukan apa pun.`, `Satu langkah yang kokoh nanti sudah cukup.`],
        "gentle-humor": [`Kita bisa menjaga ini tetap ringan tanpa terlalu rumit.`, `Tidak perlu menyelesaikan semuanya sekarang.`],
        direct: [`Kita tidak perumit ini sekarang.`, `Bagian yang nyata dulu.`],
    };

    const reflectLinesId = [
        keyTopic ? `Kamu menyebut ${keyTopic} — bagian mana yang terasa paling mendesak sekarang?` : `Bagian mana dari ini yang paling membebanimu sekarang?`,
        `Apa yang membuat kamu paling tidak nyaman dengan semua ini?`,
        `Kalau harus memilih satu hal yang paling mengganggumu — apa itu?`,
        `Apa yang kamu harapkan berbeda dalam situasi ini?`,
    ];

    const nextStepLinesId = [`Kita bisa terus ngobrol tentang ini, atau menemukan satu hal kecil untuk dicoba — mana yang terasa benar.`, `Beberapa orang perlu mengungkapkan semuanya dulu. Yang lain ingin rencana. Kamu sekarang di mana?`, `Kita bisa terus membuka ini, atau menemukan satu langkah kecil. Mana yang lebih berguna sekarang?`, `Aku bersamamu — baik untuk melanjutkan ngobrol atau menemukan sesuatu yang konkret.`];

    const listeningOnlyExtrasId = [`Kamu tidak perlu memahami ini sekarang.`, `Aku tidak ke mana-mana. Katakan sebanyak atau sesedikit yang kamu butuhkan.`, `Kamu boleh merasakan semua ini.`, `Kamu tidak perlu membungkus ini dengan rapi.`];

    const openersByToneUr: Record<LocalResponseTone, string[]> = {
        calm: [`Main tumhare saath hoon.`, `Ise dheere dheere dekhte hain.`, `Theek hai. Aram se lete hain.`, `Main hoon yahan. Ek ek hissa dekhte hain.`, `Yeh baat samajh aati hai.`, `Waqt lena. Main kahin nahi ja raha.`],
        supportive: [`Main sun raha hoon.`, `Shukriya ke tumne mujhe bataya.`, `Yeh kehne mein himmat chahiye thi.`, `Khushi hui ke tumne likha.`, `Main poori tarah sun raha hoon.`, `Yeh sach mein mushkil lagg raha hai.`],
        practical: [`Theek hai. Ise saaf nazar se dekhte hain.`, `Samajh gaya. Ek ek kadam chalte hain.`, `Sabse zaroori hissa dhoondhte hain.`, `Main hoon. Ise sambhalne laiq banate hain.`],
        coach: [`Theek hai, main hoon. Pehle ise stable karte hain.`, `Samajh gaya. Ik ik step mein chalenge.`, `Thoda slow hoke khud ko theek karte hain.`, `Sun raha hoon. Ek ek hissa dekhte hain.`],
        "gentle-humor": [`Theek hai, main hoon yahan.`, `Hmm, sun raha hoon.`, `Samajh gaya. Tumhare saath hoon.`, `Chalo, ise thoda halka karte hain — ek chota kadam.`],
        direct: [`Theek hai. Main hoon.`, `Seedhe baat karte hain.`, `Samajh gaya. Stable rakhte hain.`, `Sun raha hoon. Seedhe mudde par aate hain.`],
    };

    const validationsUr: Record<typeof signal, string[]> = {
        sad: [`Yeh sach mein bahut dard deta hai.`, `Is tarah ka dard apne aap theek nahi hota.`, `Mujhe afsos hai ke tum isse guzar rahe ho.`, `Yeh sach mein mushkil hai — thoda nahi, bahut zyada.`, `Jo tum feel kar rahe ho, woh bilkul samajh aata hai.`, `Tum is ke laiq nahi the.`],
        anxious: [`Lagg raha hai dimaag poori speed mein chal raha hai.`, `Is tarah ka dabaao andar se bahut thaka deta hai.`, `In sab ke beech bechain rehna bilkul samajh aata hai.`, `Itni saari uncertainty ek saath uthana bahut bhaari hai.`, `Is par bechain rehna ek insaani response hai.`, `Tumhara nervous system kisi asli cheez par react kar raha hai.`],
        angry: [`Yeh gussa bilkul samajh aata hai.`, `Yahan kuch asal mein hua hai — yeh frustration durust hai.`, `Main bhi aisa hi feel karta.`, `Haan — yeh sach mein nainsaafi hai.`, `Is tarah ki baat kisi ko bhi andar tak jalati hai.`, `Is par gussa hona theek hai.`],
        tired: [`Yeh thakaan sirf neend se theek nahi hoti.`, `Tum bahut arsay se bahut kuch uthaye hue ho.`, `In sab ke saath energy ka kam hona samajh aata hai.`, `Yeh thakaan dheere dheere jama hoti hai, phir ek saath lagg jaati hai.`, `Tumhe isse thake rehne ka haq hai.`, `Yeh sach mein nik hona hai, sirf thakaan nahi.`],
        okay: [`Thoda aur batao.`, `Main hoon — kya ho raha hai?`, `Abhi tumhare upar sabse zyada kya bhaari hai?`, `Abhi dimaag mein sabse badi baat kya hai?`],
    };

    const carryValidationsUr = [`Yeh abhi bhi tumhare saath hai — main yeh mehsoos kar sakta hoon.`, `Lagg raha hai yeh abhi bhi settle nahi hua, aur yeh samajh aata hai.`, `Tum abhi bhi is ke beech mein ho, nahi?`, `Yeh tumhe chhod nahi raha. Thodi der aur is ke saath rehte hain.`, `Kuch is ke baare mein baar baar wapas aata hai tumhare liye.`];

    const extrasByToneUr: Record<LocalResponseTone, string[]> = {
        calm: [``, `Abhi sirf ek hissa pakad ke chal sakte hain.`, `Puri baat ek saath sulajhne ki jaldi nahi.`, `Bina force kiye stable rakh sakte hain.`],
        supportive: [``, `Tumhe sab kuch ek saath uthana nahi hai.`, `Jo sabse bhaari hai, pehle usi ke saath rehte hain.`, `Agar sab abhi bhi uljha lag raha hai, koi baat nahi.`],
        practical: [``, `Pehle jo sabse zaroori hai woh dekhte hain.`, `Ise sambhalne laiq rakh sakte hain.`, `Abhi ek kaam ki cheez dekhna kaafi hai.`],
        coach: [``, `Pehle sabse kaam ka hissa dhoondhte hain.`, `Abhi sirf ek stable move kaafi hai.`, `Tumhe sab kuch ek saath suljhana nahi hai.`],
        "gentle-humor": [``, `Ise halka rakh sakte hain bina ignore kiye.`, `Abhi ek chhota shift kaafi hai.`, `Main abhi bhi tumhare saath hoon.`],
        direct: [``, `Ise saaf rakhte hain.`, `Ek real hissa ek baar mein dekh sakte hain.`, `Abhi sirf agla useful hissa kaafi hai.`],
    };

    const carryExtrasUr: Record<LocalResponseTone, string[]> = {
        calm: [`Abhi ise kahin dhakelne ki zaroorat nahi.`, `Thodi der isi ke saath reh sakte hain.`],
        supportive: [`Tumhe ise ab perfectly samjhana zaruri nahi.`, `Main abhi bhi tumhare saath hoon isme.`],
        practical: [`Abhi ise simple rakhte hain.`, `Poora jawab nahi, bas agla saaf hissa dekhna hai.`],
        coach: [`Kuch karne se pehle ise stable karte hain.`, `Baad mein ek grounded step kaafi hoga.`],
        "gentle-humor": [`Ise halka rakh sakte hain bina uljhaye.`, `Abhi poori kushti ladne ki zaroorat nahi.`],
        direct: [`Abhi ise complicated nahi karte.`, `Pehle real hissa pakadte hain.`],
    };

    const reflectLinesUr = [
        keyTopic ? `Tumne ${keyTopic} ki baat ki — us mein abhi sabse zyada kya daba raha hai?` : `Is mein abhi sabse zyada kya tumhare upar bhaari hai?`,
        `Is mein sabse zyada kya uncomfortable hai?`,
        `Agar ek hi cheez chunni ho jo sabse zyada pareshaan kare — woh kya hogi?`,
        `Tum chahte ho is situation mein kya alag hota?`,
    ];

    const nextStepLinesUr = [`Hum baat karte rehte hain, ya ek chhoti cheez try karte hain — jo sahi lage woh.`, `Kuch logon ko pehle sab bol dena hota hai. Kuch plan chahte hain. Tum abhi kahan ho?`, `Ise aur kholte hain, ya ek chhota kadam. Abhi kya zyada useful lagta hai?`, `Main tumhare saath hoon — chahe baat karte rehna ho ya kuch concrete karna.`];

    const listeningOnlyExtrasUr = [`Abhi ise figure out karne ki zaroorat nahi.`, `Main kahin nahi ja raha. Jitna chahte ho utna bolo.`, `Tum yeh sab feel kar sakte ho.`, `Ise neatly wrap up karne ki koi zaroorat nahi.`];

    // ── German (Deutsch) ─────────────────────────────────────────────────────
    const openersByToneDe: Record<LocalResponseTone, string[]> = {
        calm: ["Ich bin hier.", "Ich höre zu.", "Nimm dir Zeit.", "Alles gut, ich bin da.", "Kein Druck  -  ich bin einfach da.", "Wir gehen das zusammen an."],
        supportive: ["Das klingt wirklich schwer.", "Das ist viel auf einmal.", "Ich verstehe, dass das sehr belastend ist.", "Das ist wirklich nicht leicht.", "Danke, dass du mir das sagst.", "Es gehört Mut dazu, das auszusprechen."],
        practical: ["Lass uns das zusammen angehen.", "Was wäre der nächste kleine Schritt?", "Wir können das sortieren.", "Was brauchst du gerade am meisten?", "Gut, schauen wir uns das genauer an.", "Wir klären das zusammen."],
        coach: ["Du schaffst das.", "Was hält dich gerade am meisten aufrecht?", "Stärker als du denkst.", "Was hat dir schon mal geholfen in solchen Momenten?", "Du bist weiter als du glaubst.", "Lass uns den nächsten soliden Schritt finden."],
        "gentle-humor": ["Klingt anstrengend  -  gut, dass du redest.", "Das Leben ist manchmal echt nervig.", "Stell dir vor, du erzählst das einem Freund  -  was würdest du sagen?", "Manchmal ist ein schlechter Tag einfach ein schlechter Tag.", "Wir machen das zusammen  -  kein Ringkampf nötig."],
        direct: ["Was ist passiert?", "Erzähl mir mehr.", "Was beschäftigt dich?", "Womit fangen wir an?", "Sag mir direkt  -  ich höre zu."],
    };
    const validationsDe: Record<"sad" | "anxious" | "angry" | "tired" | "okay", string[]> = {
        sad: ["Das tut wirklich weh.", "Dieser Schmerz ist real.", "So etwas kann sich sehr einsam anfühlen.", "Das ist schwer zu tragen.", "Das verdient mehr als nur ein kurzes Okay.", "Du musst das nicht kleinreden."],
        anxious: ["Diese Unruhe macht Sinn.", "Es ist okay, sich überfordert zu fühlen.", "Dieses Kribbeln im Bauch ist real.", "Manchmal ist alles auf einmal zu viel.", "Das klingt sehr anstrengend.", "Dein Körper spürt, dass hier etwas wirklich zählt."],
        angry: ["Diese Wut hat ihren Grund.", "Es ist okay, wütend zu sein.", "Das klingt wirklich frustrierend.", "Das würde jeden aufbringen.", "Das ist verständlich  -  da ist wirklich etwas passiert.", "Solche Dinge tun weh, egal wie stark man ist."],
        tired: ["Du bist wirklich erschöpft.", "Diese Müdigkeit ist echt.", "Du hast schon zu viel getragen.", "Manchmal ist der Körper einfach fertig.", "Das ist kein normales Müdesein  -  das ist echter Verschleiß.", "Das merkt man dem Körper an  -  das ist keine Schwäche."],
        okay: ["Erzähl mir mehr.", "Ich bin da  -  was ist los?", "Was beschäftigt dich gerade am meisten?", "Was ist das Größte, was du gerade im Kopf hast?", "Wie geht es dir heute?", "Was auch immer es ist  -  ich höre zu."],
    };
    const carryValidationsDe = ["Das ist noch bei dir  -  ich spüre es.", "Es fühlt sich an, als ob das noch nicht ganz losgelassen hat  -  das ist okay.", "Du bist noch mittendrin, oder?", "Es lässt dich noch nicht los. Lass uns noch einen Moment dabei bleiben.", "Irgendetwas davon kommt immer wieder zurück."];
    const carryExtrasDe: Record<LocalResponseTone, string[]> = {
        calm: ["Wir müssen das noch nirgendwo hinschieben.", "Wir können einfach kurz hier bleiben.", "Man muss das nicht erzwingen."],
        supportive: ["Du musst das jetzt nicht perfekt verstehen.", "Ich bin noch hier bei dir darin.", "Es ist okay, noch nicht alles zu verstehen."],
        practical: ["Wir halten das jetzt einfach.", "Wir brauchen nicht die ganze Antwort, nur den nächsten klaren Teil.", "Der nächste klare Schritt reicht aus."],
        coach: ["Wir stabilisieren das zuerst, bevor wir etwas anderes tun.", "Ein ruhiger Schritt danach reicht.", "Finde zuerst einen stabilen Schritt."],
        "gentle-humor": ["Wir können das sanft halten, ohne es schwerer zu machen.", "Wir müssen jetzt nicht das Ganze durchkämpfen.", "Kein Ringkampf damit heute nötig."],
        direct: ["Lass uns das jetzt nicht verkomplizieren.", "Wir bleiben erstmal beim Wesentlichen.", "Konzentriere dich nur auf das, was jetzt wirklich zählt."],
    };
    const extrasByToneDe: Record<LocalResponseTone, string[]> = {
        calm: [``, `Wir können jetzt bei einem Teil bleiben.`, `Keine Eile, das alles auf einmal zu klären.`, `Wir können das ruhig halten, ohne es zu erzwingen.`, `Eins nach dem anderen  -  kein Druck.`, `Wir können hier kurz innehalten, bevor wir weitermachen.`],
        supportive: [``, `Du musst nicht alles auf einmal tragen.`, `Wir können zuerst beim schwersten Teil bleiben.`, `Wenn sich das noch chaotisch anfühlt, ist das okay.`, `Es macht Sinn, dass sich das noch schwer anfühlt.`, `Kein Druck, das jetzt alles zu verstehen.`],
        practical: [``, `Schauen wir zuerst, was am wichtigsten ist.`, `Wir können das handhabbar halten.`, `Ein nützlicher Teil reicht jetzt.`, `Wir können das etwas weiter aufteilen.`, `Nur der nächste klare Schritt  -  nicht mehr.`],
        coach: [``, `Finden wir zuerst den handhabbaren Teil.`, `Wir brauchen jetzt nur einen stabilen Schritt.`, `Du musst nicht alles auf einmal entwirren.`, `Ein fundierter Schritt ist alles, was wir brauchen.`, `Wir können das einfacher machen, als es sich anfühlt.`],
        "gentle-humor": [``, `Wir können es etwas leichter nehmen, ohne es zu ignorieren.`, `Eine kleine Veränderung reicht jetzt.`, `Ich bin noch hier bei dir.`, `Ein kleiner Sieg ist immer noch ein Sieg.`, `Kein Ringkampf heute nötig.`],
        direct: [``, `Lass uns das klar halten.`, `Wir können einen echten Teil auf einmal angehen.`, `Nur der nächste nützliche Teil zählt jetzt.`, `Was zählt hier am meisten, genau jetzt?`, `Konzentrieren wir uns auf das, was wirklich wichtig ist.`],
    };
    const reflectLinesDe = [
        "Was beschäftigt dich gerade am meisten?",
        "Hilft es gerade mehr, einfach zu reden  -  oder wäre ein kleiner Schritt besser?",
        "Wir können langsam weitermachen  -  womit fangen wir an?",
        "Was hat sich in letzter Zeit verändert?",
        "Wie fühlt es sich an, das alles gerade im Körper zu tragen?",
        "Wenn es etwas leichter wäre  -  was würde sich zuerst verändern?",
    ];
    const nextStepLinesDe = ["Wir können weiter reden oder eine kleine Sache versuchen  -  was sich richtig anfühlt.", "Manche müssen erst alles raussagen. Andere wollen einen Plan. Wo bist du gerade?", "Wir können das weiter auspacken oder einen kleinen Schritt finden. Was fühlt sich jetzt nützlicher an?", "Ich bin hier  -  ob weiterreden oder etwas Konkretes angehen.", "Was wäre gerade hilfreicher  -  weiterreden, oder etwas Kleines in Bewegung setzen?", "Was wäre echter jetzt  -  einfach gehört werden, oder etwas dagegen tun?"];
    const listeningOnlyExtrasDe = ["Du musst das jetzt nicht herausfinden.", "Ich gehe nirgendwo hin. Sag so viel du brauchst.", "Du darfst das alles fühlen.", "Du musst das nicht ordentlich einpacken.", "Es gibt keine Eile, all das zu verstehen.", "Sag so viel oder so wenig du willst  -  ich bin sowieso hier."];

    // ── Hebrew (עברית) ───────────────────────────────────────────────────────
    const openersByToneHe: Record<LocalResponseTone, string[]> = {
        calm: ["אני כאן.", "אני מקשיב.", "קח את הזמן שלך.", "אין לחץ  -  אני פשוט כאן.", "נעבור על זה יחד.", "בסדר, אני איתך."],
        supportive: ["זה נשמע קשה מאוד.", "זה הרבה בבת אחת.", "אני מבין שזה מכביד.", "זה באמת לא קל.", "תודה שסיפרת לי.", "צריך אומץ לדבר על זה."],
        practical: ["בוא נתמודד עם זה יחד.", "מה יהיה הצעד הקטן הבא?", "אנחנו יכולים לסדר את זה.", "מה אתה הכי צריך עכשיו?", "בוא נסתכל על זה מקרוב.", "נפתור את זה יחד."],
        coach: ["אתה מסוגל לזה.", "מה הכי מחזיק אותך עכשיו?", "חזק ממה שאתה חושב.", "מה עזר לך בעבר ברגעים כאלה?", "אתה רחוק יותר ממה שאתה חושב.", "בוא נמצא את הצעד הבא."],
        "gentle-humor": ["נשמע מתיש  -  טוב שאתה מדבר.", "החיים לפעמים פשוט עצבנים.", "תדמיין שאתה מספר לחבר  -  מה היית אומר?", "לפעמים יום רע הוא פשוט יום רע.", "נעשה את זה יחד  -  בלי מאבק."],
        direct: ["מה קרה?", "ספר לי יותר.", "מה עובר עליך?", "מאיפה מתחילים?", "תגיד לי ישר  -  אני מקשיב."],
    };
    const validationsHe: Record<"sad" | "anxious" | "angry" | "tired" | "okay", string[]> = {
        sad: ["זה כואב באמת.", "הכאב הזה אמיתי.", "דברים כאלה יכולים להרגיש מאוד בודדים.", "זה כבד לשאת.", "זה ראוי ליותר מסתם 'בסדר'.", "אתה לא צריך להמעיט בזה."],
        anxious: ["אי-הנוחות הזו הגיונית.", "בסדר להרגיש מוצף.", "התחושה הזאת אמיתית.", "לפעמים הכל מגיע בבת אחת.", "זה נשמע מאוד מתיש.", "הגוף שלך מרגיש שמשהו חשוב פה."],
        angry: ["לכעס הזה יש סיבה.", "בסדר לכעוס.", "זה נשמע מתסכל מאוד.", "זה היה מעצבן כל אחד.", "מובן  -  משהו באמת קרה פה.", "דברים כאלה כואבים, לא משנה כמה אתה חזק."],
        tired: ["אתה ממש עייף.", "העייפות הזו אמיתית.", "כבר נשאת יותר מדי.", "לפעמים הגוף פשוט אומר די.", "זו לא עייפות רגילה  -  זו בלאי אמיתי.", "הגוף מרגיש את זה  -  זו לא חולשה."],
        okay: ["ספר לי יותר.", "אני כאן  -  מה קורה?", "מה הכי מכביד עליך עכשיו?", "מה הכי גדול בראש שלך עכשיו?", "איך היום שלך?", "מה שיש  -  אני מקשיב."],
    };
    const carryValidationsHe = ["זה עוד איתך  -  אני מרגיש את זה.", "נראה שזה עוד לא הסתדר, וזה בסדר.", "אתה עוד באמצע זה, נכון?", "זה עוד לא משחרר אותך. בוא נשאר עוד רגע עם זה.", "משהו בזה ממשיך לחזור אליך."];
    const carryExtrasHe: Record<LocalResponseTone, string[]> = {
        calm: ["אנחנו לא צריכים לדחוף את זה לשום מקום עכשיו.", "אנחנו יכולים פשוט לשהות כאן רגע.", "לא צריך לאלץ את זה."],
        supportive: ["אתה לא צריך להבין את זה עכשיו בצורה מושלמת.", "אני עוד כאן איתך בתוך זה.", "בסדר שעדיין לא הכל מסתדר."],
        practical: ["בוא פשוט נחזיק את זה.", "אנחנו לא צריכים את כל התשובה, רק את החלק הבא הברור.", "הצעד הבא הברור מספיק."],
        coach: ["בוא נייצב את זה לפני שנעשה משהו אחר.", "צעד אחד רגוע אחרי זה יספיק.", "קודם תמצא צעד יציב."],
        "gentle-humor": ["אנחנו יכולים לשמור על זה קל בלי להכביד יותר.", "לא צריך להילחם בזה עכשיו.", "אין צורך להתאמץ יותר מדי היום."],
        direct: ["בוא לא נסבך את זה עכשיו.", "נישאר במה שיש.", "תתמקד רק במה שבאמת חשוב עכשיו."],
    };
    const extrasByToneHe: Record<LocalResponseTone, string[]> = {
        calm: [``, `אנחנו יכולים לשהות עם חלק אחד עכשיו.`, `אין מהירות לסדר את הכל בבת אחת.`, `אנחנו יכולים לשמור על זה יציב בלי לאלץ.`, `אחד אחד  -  בלי לחץ.`, `אנחנו יכולים לעצור רגע לפני שממשיכים.`],
        supportive: [``, `אתה לא צריך לשאת את הכל בבת אחת.`, `אנחנו יכולים לשהות עם מה שהכי כבד קודם.`, `בסדר אם זה עדיין נראה מבולגן.`, `הגיוני שזה עוד כבד.`, `אין לחץ להבין את הכל עכשיו.`],
        practical: [``, `בוא נראה מה הכי חשוב קודם.`, `אנחנו יכולים לשמור על זה ניתן לניהול.`, `חלק אחד שימושי מספיק עכשיו.`, `אנחנו יכולים לפרק את זה עוד קצת.`, `רק הצעד הבא הברור  -  לא יותר.`],
        coach: [``, `בוא נמצא את החלק הניתן לניהול קודם.`, `אנחנו צריכים רק צעד יציב אחד עכשיו.`, `אתה לא צריך לפתור הכל בבת אחת.`, `צעד מוצק אחד הוא כל מה שצריך.`, `אנחנו יכולים לעשות את זה פשוט יותר ממה שנדמה.`],
        "gentle-humor": [``, `אנחנו יכולים לקחת את זה קצת יותר קל בלי להתעלם.`, `שינוי קטן מספיק עכשיו.`, `אני עוד כאן איתך.`, `ניצחון קטן הוא עדיין ניצחון.`, `לא צריך להתאמץ יותר מדי היום.`],
        direct: [``, `בוא נשמור על זה ברור.`, `אנחנו יכולים להתמודד עם חלק אמיתי אחד בכל פעם.`, `רק החלק הבא השימושי חשוב עכשיו.`, `מה הכי חשוב כאן, בדיוק עכשיו?`, `נתמקד במה שבאמת חשוב.`],
    };
    const reflectLinesHe = [
        "מה הכי מכביד עליך עכשיו?",
        "יותר עוזר לדבר עכשיו  -  או שצעד קטן יהיה טוב יותר?",
        "אנחנו יכולים להמשיך לאט  -  מאיפה מתחילים?",
        "מה השתנה לאחרונה?",
        "איך זה מרגיש בגוף לשאת את כל זה עכשיו?",
        "אם היה קצת יותר קל  -  מה היה משתנה ראשון?",
    ];
    const nextStepLinesHe = ["אנחנו יכולים להמשיך לדבר, או לנסות דבר קטן אחד  -  מה שנראה נכון.", "יש כאלה שצריכים קודם להוציא הכל. אחרים רוצים תוכנית. איפה אתה עכשיו?", "אנחנו יכולים לפתוח את זה עוד, או למצוא צעד קטן. מה נראה יותר שימושי עכשיו?", "אני כאן  -  בין אם להמשיך לדבר ובין אם לעשות משהו קונקרטי.", "מה יהיה יותר מועיל  -  להמשיך לדבר, או לנסות דבר קטן?", "מה יותר אמיתי עכשיו  -  פשוט להישמע, או לעשות משהו בנוגע לזה?"];
    const listeningOnlyExtrasHe = ["אתה לא צריך להבין את זה עכשיו.", "אני לא הולק לשום מקום. תגיד כמה שתצטרך.", "אתה מורשה להרגיש את כל זה.", "אתה לא צריך לעטוף את זה בצורה מסודרת.", "אין מהירות להבין את כל זה.", "תגיד כמה שתרצה  -  אני כאן בכל מקרה."];

    // ── Japanese (日本語) ────────────────────────────────────────────────────
    const openersByToneJa: Record<LocalResponseTone, string[]> = {
        calm: ["ここにいます。", "聞いています。", "ゆっくりで大丈夫です。", "急がなくていい  -  ただここにいます。", "一緒に考えましょう。", "大丈夫、一緒にいます。"],
        supportive: ["それは本当につらそうですね。", "一度にいろんなことが重なっていますね。", "それがとても負担になっているのは分かります。", "本当に簡単ではないですね。", "話してくれてありがとうございます。", "それを言葉にするには勇気が要りますね。"],
        practical: ["一緒に取り組みましょう。", "次の小さな一歩は何でしょう？", "整理していきましょう。", "今一番必要なことは何ですか？", "もう少し詳しく見てみましょう。", "一緒に解決していきましょう。"],
        coach: ["あなたならできます。", "今、自分を支えているものは何ですか？", "思っているより強いですよ。", "こういう時に過去に何が助けになりましたか？", "思っているより前に進んでいます。", "次の確かな一歩を見つけましょう。"],
        "gentle-humor": ["疲れますよね  -  話してくれてよかった。", "人生、たまには本当にしんどいです。", "友達に話すとしたら何て言いますか？", "悪い日は悪い日でしかないこともあります。", "一緒にやっていきましょう  -  戦わなくていいです。"],
        direct: ["何があったのですか？", "もっと聞かせてください。", "何が気になっていますか？", "どこから始めましょうか？", "直接教えてください  -  聞いています。"],
    };
    const validationsJa: Record<"sad" | "anxious" | "angry" | "tired" | "okay", string[]> = {
        sad: ["本当に痛いですね。", "この痛みは本物です。", "こういうことはとても孤独に感じることがあります。", "それは重いものを背負っていますね。", "それはただ「大丈夫」では済まないことです。", "小さくしなくていいです。"],
        anxious: ["この不安は当然です。", "圧倒される気持ちになるのは仕方ないです。", "その感覚は本物です。", "時に全てが一度に来すぎることがあります。", "それは本当に疲れますね。", "体が何か大切なことを感じています。"],
        angry: ["その怒りには理由があります。", "怒ってもいいです。", "それは本当にフラストレーションがたまりますね。", "それは誰でも怒ります。", "分かります  -  本当に何かあったのですね。", "こういうことは、どんなに強くても傷つきます。"],
        tired: ["本当に疲れていますね。", "この疲れは本物です。", "もう十分すぎるほど背負ってきました。", "時に体が単純に「もう無理」と言うことがあります。", "普通の疲れではありません  -  本当の消耗です。", "体がそれを感じている  -  これは弱さではありません。"],
        okay: ["もっと聞かせてください。", "ここにいます  -  どうしましたか？", "今一番重いことは何ですか？", "今頭の中で一番大きいことは何ですか？", "今日はどうですか？", "何でも  -  聞いています。"],
    };
    const carryValidationsJa = ["それはまだあなたの中にあります  -  感じています。", "まだ落ち着いていない感じがします  -  それで大丈夫です。", "まだその中にいるのですね？", "まだ離してくれない。もう少しここにいましょう。", "何かがまた戻ってきていますね。"];
    const carryExtrasJa: Record<LocalResponseTone, string[]> = {
        calm: ["まだどこかに押しやらなくて大丈夫です。", "少しここにいましょう。", "無理やりにしなくていいです。"],
        supportive: ["今完全に理解しなくても大丈夫です。", "まだここで一緒にいます。", "まだ全部分からなくても大丈夫です。"],
        practical: ["今はそのままにしておきましょう。", "全部の答えは要りません  -  次の明確な部分だけ。", "次の明確な一歩で十分です。"],
        coach: ["何かをする前に、まずこれを安定させましょう。", "その後の静かな一歩で十分です。", "まず安定した一歩を見つけましょう。"],
        "gentle-humor": ["重くしないで軽く保てます。", "今全部戦わなくていいです。", "今日はそこまで頑張らなくていいです。"],
        direct: ["今は複雑にしないでおきましょう。", "大事なことに集中しましょう。", "今本当に必要なことだけを見ましょう。"],
    };
    const extrasByToneJa: Record<LocalResponseTone, string[]> = {
        calm: [``, `今は一つのことだけ持っていましょう。`, `全部一度に解決しなくていいです。`, `無理やりにしないで落ち着いていられます。`, `一つずつ  -  プレッシャーなし。`, `進む前にここで少し止まりましょう。`],
        supportive: [``, `全部一度に背負わなくていいです。`, `一番重いことから一緒にいましょう。`, `まだごちゃごちゃしていても大丈夫です。`, `まだ重いのは当然です。`, `今全部理解しようとしなくていいです。`],
        practical: [``, `まず一番大事なことを見ましょう。`, `扱えるように保てます。`, `今は一つの役に立つことで十分です。`, `もう少し分けてみましょう。`, `次の明確な一歩だけ  -  それ以上は要りません。`],
        coach: [``, `まず扱える部分を見つけましょう。`, `今は安定した一歩だけあれば十分です。`, `全部一度に解きほぐさなくていいです。`, `しっかりした一歩が全てです。`, `思っているより簡単にできます。`],
        "gentle-humor": [``, `無視せずに少し軽くできます。`, `今は小さな変化で十分です。`, `まだここで一緒にいます。`, `小さな勝利も勝利です。`, `今日は戦わなくていいです。`],
        direct: [``, `明確にしましょう。`, `一度に一つの本当の部分を扱えます。`, `今必要な次の一歩だけが重要です。`, `今ここで一番大事なことは何ですか？`, `本当に大切なことに集中しましょう。`],
    };
    const reflectLinesJa = [
        "今一番気になっていることは何ですか？",
        "今は話す方がいいですか  -  それとも小さな一歩の方がいいですか？",
        "ゆっくり進めましょう  -  どこから始めますか？",
        "最近何が変わりましたか？",
        "今これを全部体で背負っている感じはどうですか？",
        "少し楽になったとしたら  -  最初に何が変わりますか？",
    ];
    const nextStepLinesJa = ["話し続けることもできますし、小さなことを試すこともできます  -  どちらでも。", "まず全部話したい人もいます。計画が欲しい人もいます。今どちらですか？", "もっと掘り下げることも、小さな一歩を見つけることもできます。今どちらがより役に立ちますか？", "ここにいます  -  話し続けることでも、具体的なことでも。", "何が今より役に立ちますか  -  話し続けること、それとも小さいことを試すこと？", "今何がより本当に感じますか  -  ただ聞いてもらうこと、それとも何かすること？"];
    const listeningOnlyExtrasJa = ["今これを解決しなくていいです。", "どこにも行きません。必要なだけ話してください。", "全部感じていいです。", "きれいにまとめなくていいです。", "全部を理解しようと急がなくていいです。", "どれだけでも、少しでも話してください  -  いずれにせよここにいます。"];

    const bankLanguage = toReplyBankLanguage(language);

    const openers =
        bankLanguage === "hi"
            ? openersByToneHi[companionTone]
            : bankLanguage === "mr"
                ? openersByToneMr[companionTone]
                : bankLanguage === "bn"
                    ? openersByToneBn[companionTone]
                    : bankLanguage === "ta"
                        ? openersByToneTa[companionTone]
                        : bankLanguage === "te"
                            ? openersByToneTe[companionTone]
                            : bankLanguage === "gu"
                                ? openersByToneGu[companionTone]
                                : bankLanguage === "pa"
                                    ? openersByTonePa[companionTone]
                                    : bankLanguage === "kn"
                                        ? openersByToneKn[companionTone]
                                        : bankLanguage === "ml"
                                            ? openersByToneMl[companionTone]
                                            : bankLanguage === "or"
                                                ? openersByToneOr[companionTone]
                                                : bankLanguage === "zh"
                                                    ? openersByToneZh[companionTone]
                                                    : bankLanguage === "es"
                                                        ? openersByToneEs[companionTone]
                                                        : bankLanguage === "ar"
                                                            ? openersByToneAr[companionTone]
                                                            : bankLanguage === "fr"
                                                                ? openersByToneFr[companionTone]
                                                                : bankLanguage === "pt"
                                                                    ? openersByTonePt[companionTone]
                                                                    : bankLanguage === "ru"
                                                                        ? openersByToneRu[companionTone]
                                                                        : bankLanguage === "id"
                                                                            ? openersByToneId[companionTone]
                                                                            : bankLanguage === "ur"
                                                                                ? openersByToneUr[companionTone]
                                                                                : bankLanguage === "de"
                                                                                    ? openersByToneDe[companionTone]
                                                                                    : bankLanguage === "he"
                                                                                        ? openersByToneHe[companionTone]
                                                                                        : bankLanguage === "ja"
                                                                                            ? openersByToneJa[companionTone]
                                                                                            : openersByToneEn[companionTone];

    const validations =
        bankLanguage === "hi"
            ? validationsHi
            : bankLanguage === "mr"
                ? validationsMr
                : bankLanguage === "bn"
                    ? validationsBn
                    : bankLanguage === "ta"
                        ? validationsTa
                        : bankLanguage === "te"
                            ? validationsTe
                            : bankLanguage === "gu"
                                ? validationsGu
                                : bankLanguage === "pa"
                                    ? validationsPa
                                    : bankLanguage === "kn"
                                        ? validationsKn
                                        : bankLanguage === "ml"
                                            ? validationsMl
                                            : bankLanguage === "or"
                                                ? validationsOr
                                                : bankLanguage === "zh"
                                                    ? validationsZh
                                                    : bankLanguage === "es"
                                                        ? validationsEs
                                                        : bankLanguage === "ar"
                                                            ? validationsAr
                                                            : bankLanguage === "fr"
                                                                ? validationsFr
                                                                : bankLanguage === "pt"
                                                                    ? validationsPt
                                                                    : bankLanguage === "ru"
                                                                        ? validationsRu
                                                                        : bankLanguage === "id"
                                                                            ? validationsId
                                                                            : bankLanguage === "ur"
                                                                                ? validationsUr
                                                                                : bankLanguage === "de"
                                                                                    ? validationsDe
                                                                                    : bankLanguage === "he"
                                                                                        ? validationsHe
                                                                                        : bankLanguage === "ja"
                                                                                            ? validationsJa
                                                                                            : validationsEn;

    const reflectLines =
        bankLanguage === "hi"
            ? reflectLinesHi
            : bankLanguage === "mr"
                ? reflectLinesMr
                : bankLanguage === "bn"
                    ? reflectLinesBn
                    : bankLanguage === "gu"
                        ? reflectLinesGu
                        : bankLanguage === "pa"
                            ? reflectLinesPa
                            : bankLanguage === "kn"
                                ? reflectLinesKn
                                : bankLanguage === "ml"
                                    ? reflectLinesMl
                                    : bankLanguage === "or"
                                        ? reflectLinesOr
                                        : bankLanguage === "zh"
                                            ? reflectLinesZh
                                            : bankLanguage === "es"
                                                ? reflectLinesEs
                                                : bankLanguage === "ar"
                                                    ? reflectLinesAr
                                                    : bankLanguage === "fr"
                                                        ? reflectLinesFr
                                                        : bankLanguage === "pt"
                                                            ? reflectLinesPt
                                                            : bankLanguage === "ru"
                                                                ? reflectLinesRu
                                                                : bankLanguage === "id"
                                                                    ? reflectLinesId
                                                                    : bankLanguage === "ur"
                                                                        ? reflectLinesUr
                                                                        : bankLanguage === "de"
                                                                            ? reflectLinesDe
                                                                            : bankLanguage === "he"
                                                                                ? reflectLinesHe
                                                                                : bankLanguage === "ja"
                                                                                    ? reflectLinesJa
                                                                                    : reflectLinesEn;

    const nextStepLines =
        bankLanguage === "hi"
            ? nextStepLinesHi
            : bankLanguage === "mr"
                ? nextStepLinesMr
                : bankLanguage === "bn"
                    ? nextStepLinesBn
                    : bankLanguage === "gu"
                        ? nextStepLinesGu
                        : bankLanguage === "pa"
                            ? nextStepLinesPa
                            : bankLanguage === "kn"
                                ? nextStepLinesKn
                                : bankLanguage === "ml"
                                    ? nextStepLinesMl
                                    : bankLanguage === "or"
                                        ? nextStepLinesOr
                                        : bankLanguage === "zh"
                                            ? nextStepLinesZh
                                            : bankLanguage === "es"
                                                ? nextStepLinesEs
                                                : bankLanguage === "ar"
                                                    ? nextStepLinesAr
                                                    : bankLanguage === "fr"
                                                        ? nextStepLinesFr
                                                        : bankLanguage === "pt"
                                                            ? nextStepLinesPt
                                                            : bankLanguage === "ru"
                                                                ? nextStepLinesRu
                                                                : bankLanguage === "id"
                                                                    ? nextStepLinesId
                                                                    : bankLanguage === "ur"
                                                                        ? nextStepLinesUr
                                                                        : bankLanguage === "de"
                                                                            ? nextStepLinesDe
                                                                            : bankLanguage === "he"
                                                                                ? nextStepLinesHe
                                                                                : bankLanguage === "ja"
                                                                                    ? nextStepLinesJa
                                                                                    : nextStepLinesEn;

    const extrasByTone =
        bankLanguage === "hi"
            ? extrasByToneHi
            : bankLanguage === "mr"
                ? extrasByToneMr
                : bankLanguage === "bn"
                    ? extrasByToneBn
                    : bankLanguage === "ta"
                        ? extrasByToneTa
                        : bankLanguage === "te"
                            ? extrasByToneTe
                            : bankLanguage === "gu"
                                ? extrasByToneGu
                                : bankLanguage === "pa"
                                    ? extrasByTonePa
                                    : bankLanguage === "kn"
                                        ? extrasByToneKn
                                        : bankLanguage === "ml"
                                            ? extrasByToneMl
                                            : bankLanguage === "or"
                                                ? extrasByToneOr
                                                : bankLanguage === "zh"
                                                    ? extrasByToneZh
                                                    : bankLanguage === "es"
                                                        ? extrasByToneEs
                                                        : bankLanguage === "ar"
                                                            ? extrasByToneAr
                                                            : bankLanguage === "fr"
                                                                ? extrasByToneFr
                                                                : bankLanguage === "pt"
                                                                    ? extrasByTonePt
                                                                    : bankLanguage === "ru"
                                                                        ? extrasByToneRu
                                                                        : bankLanguage === "id"
                                                                            ? extrasByToneId
                                                                            : bankLanguage === "ur"
                                                                                ? extrasByToneUr
                                                                                : bankLanguage === "de"
                                                                                    ? extrasByToneDe
                                                                                    : bankLanguage === "he"
                                                                                        ? extrasByToneHe
                                                                                        : bankLanguage === "ja"
                                                                                            ? extrasByToneJa
                                                                                            : extrasByToneEn;

    // P4 — Situational person extraction for personalized Phase 3 bridge
    const situationalPerson = (!isVagueReply && (toneContext?.sessionTurn ?? 0) >= 3 && signal !== "okay")
        ? extractSituationalPerson(message, language)
        : null;

    // P8 — Bias toward preferred intent on even-seeded turns (50/50 keeps variety)
    const seedIntent: "clarify" | "reflect" | "reframe" = (seed >>> 3) % 2 === 0
        ? preferredIntent
        : pick(["clarify", "reflect", "reframe"] as const, seed >>> 3);

    const prompt =
        seedIntent === "clarify"
            ? pick(nextStepLines, seed >>> 4)
            : seedIntent === "reflect"
                ? pick(reflectLines, seed >>> 4)
                : situationalPerson
                    ? buildSituationalBridge(situationalPerson, language)
                    : language === "hi"
                        ? `Agar hum ise thoda narmi se reframe karein, kaunsi ek aur dayalu explanation sach ho sakti hai?`
                    : language === "ur"
                        ? `Agar hum ise halke se reframe karein, to ek aur meherbaan taaweel sach ho sakti hai?`
                        : language === "bn"
                            ? `Jodi eta ektu narm bhabe reframe kori, tahole ar ekta dayalu byakkha ki hote pare?`
                            : language === "gu"
                                ? `Je hum ane thoda narmi thi reframe kariye, to ek aur dayalu explanation shu ho shaake?`
                                : language === "pa"
                                    ? `Je assi ise thodi narmi naal reframe kariye, ta ik hor dayaalu explanation ki ho sakdi aa?`
                                    : language === "mr"
                                        ? `He haluhalu reframe kele tar, ek dayaalu explanation kaay ashu shakate jo satya ashu shakel?`
                                        : language === "kn"
                                            ? `Idannu mellage reframe maadidare, yaavudu ondu dayaavulla explaination satyavaagabahudhu?`
                                            : language === "ml"
                                                ? `Idi mellage reframe cheyyumbol, oru dayaavulla explanation satyam aakaam?`
                                                : language === "or"
                                                    ? `Jadi eitaaku dheere reframe karaa jaae, taa ek dayaamaya explanation satya heba ki?`
                                                    : language === "ta"
                                                        ? `Idhai mellaga reframe paarththaal, oru dayaavulla viLakkam kooda unmai aagalaam?`
                                                        : language === "te"
                                                            ? `Deeniki mellaga reframe cheste, inka oka dayaardra vaikhhari nijam kaavachhu?`
                                                            : language === "zh"
                                                                ? `如果我们温和地重新看待这件事，还有什么更善意的解释可能是真的？`
                                                                : language === "es"
                                                                    ? `Si lo vemos con más amabilidad, ¿qué otra explicación podría ser cierta?`
                                                                    : language === "ar"
                                                                        ? `إذا أعدنا صياغته بلطف، ما التفسير الأكثر تعاطفًا الذي قد يكون صحيحاً؟`
                                                                        : language === "fr"
                                                                            ? `Si on le voit avec plus de bienveillance, quelle autre explication pourrait être vraie?`
                                                                            : language === "pt"
                                                                                ? `Se a gente reframe isso com gentileza, qual outra explicação mais gentil pode ser verdade?`
                                                                                : language === "ru"
                                                                                    ? `Если посмотреть на это мягче, какое ещё более доброе объяснение может быть правдой?`
                                                                                    : language === "id"
                                                                                        ? `Kalau kita lihat ini dari sisi yang lebih baik, penjelasan apa yang lebih bijak yang bisa juga benar?`
                                                                                        : `If we reframe this gently: what's one kinder explanation that could also be true?`;

    // #8: Correction repair — prepend an acknowledgement opener
    const correctionPrefixes: Partial<Record<LocalReplyBankLanguage, string>> = {
        en: "Let me try that differently —",
        hi: "Chalo phir se samjhte hain —",
        mr: "Chala punaah samjhto —",
        bn: "Chalo abar bujhi —",
        ta: "Maarichchu paarkalam —",
        te: "Inkaa okasaari try cheddaam —",
        gu: "Chalo pharthi samjhiye —",
        pa: "Chalo phir samjhiye —",
        kn: "Innomme try maadona —",
        ml: "Innoru praavashyam nokkaaam —",
        or: "Aaau eka bhara bujhibaa —",
        zh: "让我换个方式来说 —",
        es: "Déjame intentarlo de otra manera —",
        ar: "دعني أحاول بطريقة مختلفة —",
        fr: "Laissez-moi essayer autrement —",
        pt: "Deixa eu tentar de outro jeito —",
        ru: "Попробую по-другому —",
        id: "Izinkan saya mencoba dengan cara lain —",
        ur: "Aane do phir se samjhane ki koshish karta hoon —",
    };
    const correctionPrefix = isCorrection ? (correctionPrefixes[bankLanguage] ?? correctionPrefixes.en) + " " : "";

    // #7: Follow-up prefix when reply is vague and we have a key topic from earlier
    const followUpPrefixes: Partial<Record<LocalReplyBankLanguage, (topic: string) => string>> = {
        en: (t) => `Still thinking about the ${t} situation —`,
        hi: (t) => `Abhi bhi ${t} ki baat chal rahi hai —`,
        mr: (t) => `Abhi ${t} ch goshta suru aahe —`,
        bn: (t) => `Ekhono ${t} er bishoy niye aacha —`,
        ta: (t) => `Ingum ${t} patthi pesrom —`,
        te: (t) => `Ippudu ${t} vishayame —`,
        gu: (t) => `Abhi ${t} ni vaat chal rahi chhe —`,
        pa: (t) => `Hali ${t} di gall chal rahi aa —`,
        kn: (t) => `Ippudu ${t} vishayakke —`,
        ml: (t) => `Ippol ${t} kayaryathil —`,
        or: (t) => `Ekhanu ${t} bisayare —`,
        zh: (t) => `还在想着${t}的事 —`,
        es: (t) => `Todavía pensando en lo de ${t} —`,
        ar: (t) => `لا أزال أفكر في موضوع ${t} —`,
        fr: (t) => `Je pense encore à la situation ${t} —`,
        pt: (t) => `Ainda pensando na situação de ${t} —`,
        ru: (t) => `Всё ещё думаю о ситуации с ${t} —`,
        id: (t) => `Masih memikirkan soal ${t} —`,
        ur: (t) => `Abhi bhi ${t} ke baare mein soch raha hoon —`,
    };
    const followUpPrefix = (isVagueReply && keyTopic)
        ? ((followUpPrefixes[bankLanguage] ?? followUpPrefixes.en)!(keyTopic) + " ")
        : "";

    // #10: Topic-aware contextual hint appended after main message (multi-language)
    const topicHintsByLang: Partial<Record<LocalReplyBankLanguage, Record<string, string>>> = {
        en: {
            work: "Work pressure like this can really pile up.",
            relationship: "Relationships can carry so much weight.",
            health: "Taking care of yourself matters most right now.",
            existential: "These bigger questions deserve space.",
            general: "",
        },
        hi: {
            work: "Is tarah ka kaam ka dabaao sach mein bhaari hota hai.",
            relationship: "Rishte bahut kuch uthate hain.",
            health: "Abhi apna khayal rakhna sabse zaroori hai.",
            existential: "Yeh bade sawaalon ko jagah milni chahiye.",
            general: "",
        },
        mr: {
            work: "Aasa kaamaacha dabaao khupach bhaari asato.",
            relationship: "Naate khup kahi sahan karat astat.",
            health: "Ata swatahchi kaaljee ghene saglaat mahattvaache aahe.",
            existential: "Ya moThya prashnaaanaa jagaa milaayla havi.",
            general: "",
        },
        bn: {
            work: "Ei dhoroner kajer chap sacchi onek bhari hoy.",
            relationship: "Sombondho onek kichhu bahan kore.",
            health: "Ekhon nijer joton neoa sabcheye dorkar.",
            existential: "Ei boro proshnogulo jaygar dabi rakhe.",
            general: "",
        },
        ta: {
            work: "Indha maadiri velai azhutham mela varum.",
            relationship: "Uravugal romba paaram vahaikkum.",
            health: "Ippovum ungalai paaththukkolla mudiyum.",
            existential: "Indha periya kelvigalukku idam theva.",
            general: "",
        },
        te: {
            work: "Ee taraha paani pressure nijamgaa penkutundi.",
            relationship: "Sambandhaalu chala bhaaram vahaistaayi.",
            health: "Ippudu meeru meemi chusukovalsinidi anipistundi.",
            existential: "Ee peddha prashnaalu jaagaa arham chestaayi.",
            general: "",
        },
        gu: {
            work: "Aa prakaarno kaam no dabaao sachu j vadhtu jaay che.",
            relationship: "Sambandho ghanu kainchuk vahe chhe.",
            health: "Abhi potani kaalagni rakhavi saagaman zaroori chhe.",
            existential: "Aa mota prashno ne jagya milavi joie.",
            general: "",
        },
        pa: {
            work: "Is tarah da kaam da dbaao sach mein vadhda jaanda hai.",
            relationship: "Rishte bahut kuch chukke hunde hain.",
            health: "Hun apna khayal rakhna sabto zaroor hai.",
            existential: "Eh vadde sawaal jagah de haqdar hain.",
            general: "",
        },
        kn: {
            work: "Ee tarah kaam othattada nijavaagi jaastaaguttade.",
            relationship: "Sambandha tumba hothtu vaahisuttave.",
            health: "Ippudu nimage jaghruta thegondu munduvaraguvudu mukhya.",
            existential: "Ee dodda prashnega jagha sigabeku.",
            general: "",
        },
        ml: {
            work: "Ithupola job pressure sacchi koodi varum.",
            relationship: "Bandhangal valare bharam vahikkunnundu.",
            health: "Ippol ningale sheriyaagi naakaanulla samayam idan.",
            existential: "Ee valiya chodyangalkku space venam.",
            general: "",
        },
        or: {
            work: "Ei dharan kaama r chap sachhi onek bhari.",
            relationship: "Sambandh bahut kichhi bahana kare.",
            health: "Ekhon nijakee jatna neiba sabse important.",
            existential: "Ei boro prashnagudi jagaa paibaara dabi rakhe.",
            general: "",
        },
        zh: {
            work: "这种工作压力真的会越积越重。",
            relationship: "感情关系可以承载很多东西。",
            health: "现在照顾好自己是最重要的。",
            existential: "这些更大的问题值得被认真对待。",
            general: "",
        },
        es: {
            work: "Este tipo de presión laboral realmente se acumula.",
            relationship: "Las relaciones pueden pesar mucho.",
            health: "Cuidarte es lo más importante ahora mismo.",
            existential: "Estas preguntas más grandes merecen espacio.",
            general: "",
        },
        ar: {
            work: "هذا النوع من ضغط العمل يتراكم فعلاً.",
            relationship: "العلاقات يمكن أن تحمل ثقلاً كبيراً.",
            health: "الاهتمام بنفسك هو الأهم الآن.",
            existential: "هذه الأسئلة الكبيرة تستحق مساحة.",
            general: "",
        },
        fr: {
            work: "Ce genre de pression au travail s'accumule vraiment.",
            relationship: "Les relations peuvent peser beaucoup.",
            health: "Prendre soin de vous est ce qui compte le plus maintenant.",
            existential: "Ces grandes questions méritent de la place.",
            general: "",
        },
        pt: {
            work: "Esse tipo de pressão no trabalho realmente se acumula.",
            relationship: "Os relacionamentos podem carregar muito peso.",
            health: "Cuidar de si mesmo é o mais importante agora.",
            existential: "Essas questões maiores merecem espaço.",
            general: "",
        },
        ru: {
            work: "Такое давление на работе действительно накапливается.",
            relationship: "Отношения могут нести в себе очень много.",
            health: "Прямо сейчас важнее всего позаботиться о себе.",
            existential: "Эти большие вопросы заслуживают пространства.",
            general: "",
        },
        id: {
            work: "Tekanan kerja seperti ini memang bisa menumpuk.",
            relationship: "Hubungan bisa membawa beban yang sangat berat.",
            health: "Merawat dirimu sendiri adalah hal terpenting saat ini.",
            existential: "Pertanyaan-pertanyaan besar ini layak mendapat ruang.",
            general: "",
        },
        ur: {
            work: "Kaam ka yeh bojh dil pe bhaari pad raha hoga.",
            relationship: "Rishtey bahut kuch sahen karte hain — yeh sach hai.",
            health: "Apna khayal rakhna abhi sabse pehli baat hai.",
            existential: "Yeh bade sawaal hain — inhe jagah milni chahiye.",
            general: "",
        },
    };
    const topicHint = (topic !== "general" && signal !== "okay")
        ? ` ${(topicHintsByLang[bankLanguage] ?? topicHintsByLang.en)![topic] ?? ""}`
        : "";

    // For English, Hindi, Bengali: avoid repeating a recently-seen opener; others use plain pick.
    const recentAssistant = recentContext?.recentAssistantTexts ?? [];
    const opener = (bankLanguage === "en" || bankLanguage === "hi" || bankLanguage === "bn")
        ? pickAvoidingRecent(openers as string[], seed, recentAssistant)
        : pick(openers, seed);

    // Natural humanizing marker — applied ~25% of turns for English, Hindi, and Bengali.
    // Uses a separate seed window (>>>13) so it varies independently of opener/validation.
    const naturalMarkersEn = ["", "", "", "", "Hmm. ", "Oh. ", "Yeah. ", "Ah. "];
    const naturalMarkersHi = ["", "", "", "", "Hmm. ", "Achha. ", "Haan. ", "Oh. "];
    const naturalMarkersBn = ["", "", "", "", "Hmm. ", "Achha. ", "Haa. ", "Oh. "];
    const naturalMarker = (!correctionPrefix && !followUpPrefix)
        ? bankLanguage === "en"
            ? naturalMarkersEn[(seed >>> 13) % naturalMarkersEn.length]
            : bankLanguage === "hi"
                ? naturalMarkersHi[(seed >>> 13) % naturalMarkersHi.length]
                : bankLanguage === "bn"
                    ? naturalMarkersBn[(seed >>> 13) % naturalMarkersBn.length]
                    : ""
        : "";

    const hasCarry = signal === "okay" && hasRecentEmotionalSignal(recentContext);

    const validation =
        hasCarry && bankLanguage === "hi"
            ? pick(carryValidationsHi, seed >>> 1)
            : hasCarry && bankLanguage === "mr"
                ? pick(carryValidationsMr, seed >>> 1)
                : hasCarry && bankLanguage === "bn"
                    ? pick(carryValidationsBn, seed >>> 1)
                    : hasCarry && bankLanguage === "ta"
                        ? pick(carryValidationsTa, seed >>> 1)
                        : hasCarry && bankLanguage === "te"
                            ? pick(carryValidationsTe, seed >>> 1)
                            : hasCarry && bankLanguage === "gu"
                                ? pick(carryValidationsGu, seed >>> 1)
                                : hasCarry && bankLanguage === "pa"
                                    ? pick(carryValidationsPa, seed >>> 1)
                                    : hasCarry && bankLanguage === "kn"
                                        ? pick(carryValidationsKn, seed >>> 1)
                                        : hasCarry && bankLanguage === "ml"
                                            ? pick(carryValidationsMl, seed >>> 1)
                                            : hasCarry && bankLanguage === "or"
                                                ? pick(carryValidationsOr, seed >>> 1)
                                                : hasCarry && bankLanguage === "zh"
                                                    ? pick(carryValidationsZh, seed >>> 1)
                                                    : hasCarry && bankLanguage === "es"
                                                        ? pick(carryValidationsEs, seed >>> 1)
                                                        : hasCarry && bankLanguage === "ar"
                                                            ? pick(carryValidationsAr, seed >>> 1)
                                                            : hasCarry && bankLanguage === "fr"
                                                                ? pick(carryValidationsFr, seed >>> 1)
                                                                : hasCarry && bankLanguage === "pt"
                                                                    ? pick(carryValidationsPt, seed >>> 1)
                                                                    : hasCarry && bankLanguage === "ru"
                                                                        ? pick(carryValidationsRu, seed >>> 1)
                                                                        : hasCarry && bankLanguage === "id"
                                                                            ? pick(carryValidationsId, seed >>> 1)
                                                                            : hasCarry && bankLanguage === "ur"
                                                                                ? pick(carryValidationsUr, seed >>> 1)
                                                                                : hasCarry && bankLanguage === "de"
                                                                                    ? pick(carryValidationsDe, seed >>> 1)
                                                                                    : hasCarry && bankLanguage === "he"
                                                                                        ? pick(carryValidationsHe, seed >>> 1)
                                                                                        : hasCarry && bankLanguage === "ja"
                                                                                            ? pick(carryValidationsJa, seed >>> 1)
                                                                                            : hasCarry
                                                                                                ? pick(carryValidationsEn, seed >>> 1)
                                                                                                : pick(validations[signal], seed >>> 1);

    const extra =
        hasCarry && bankLanguage === "hi"
            ? pick(carryExtrasHi[companionTone], seed >>> 5)
            : hasCarry && bankLanguage === "mr"
                ? pick(carryExtrasMr[companionTone], seed >>> 5)
                : hasCarry && bankLanguage === "bn"
                    ? pick(carryExtrasBn[companionTone], seed >>> 5)
                    : hasCarry && bankLanguage === "ta"
                        ? pick(carryExtrasTa[companionTone], seed >>> 5)
                        : hasCarry && bankLanguage === "te"
                            ? pick(carryExtrasTe[companionTone], seed >>> 5)
                            : hasCarry && bankLanguage === "gu"
                        ? pick(carryExtrasGu[companionTone], seed >>> 5)
                        : hasCarry && bankLanguage === "pa"
                            ? pick(carryExtrasPa[companionTone], seed >>> 5)
                            : hasCarry && bankLanguage === "kn"
                                ? pick(carryExtrasKn[companionTone], seed >>> 5)
                                : hasCarry && bankLanguage === "ml"
                                    ? pick(carryExtrasMl[companionTone], seed >>> 5)
                                    : hasCarry && bankLanguage === "or"
                                        ? pick(carryExtrasOr[companionTone], seed >>> 5)
                                        : hasCarry && bankLanguage === "zh"
                                            ? pick(carryExtrasZh[companionTone], seed >>> 5)
                                            : hasCarry && bankLanguage === "es"
                                                ? pick(carryExtrasEs[companionTone], seed >>> 5)
                                                : hasCarry && bankLanguage === "ar"
                                                    ? pick(carryExtrasAr[companionTone], seed >>> 5)
                                                    : hasCarry && bankLanguage === "fr"
                                                        ? pick(carryExtrasFr[companionTone], seed >>> 5)
                                                        : hasCarry && bankLanguage === "pt"
                                                            ? pick(carryExtrasPt[companionTone], seed >>> 5)
                                                            : hasCarry && bankLanguage === "ru"
                                                                ? pick(carryExtrasRu[companionTone], seed >>> 5)
                                                                : hasCarry && bankLanguage === "id"
                                                                    ? pick(carryExtrasId[companionTone], seed >>> 5)
                                                                    : hasCarry && bankLanguage === "ur"
                                                                        ? pick(carryExtrasUr[companionTone], seed >>> 5)
                                                                        : hasCarry && bankLanguage === "de"
                                                                            ? pick(carryExtrasDe[companionTone], seed >>> 5)
                                                                            : hasCarry && bankLanguage === "he"
                                                                                ? pick(carryExtrasHe[companionTone], seed >>> 5)
                                                                                : hasCarry && bankLanguage === "ja"
                                                                                    ? pick(carryExtrasJa[companionTone], seed >>> 5)
                                                                                    : hasCarry
                                                                                        ? pick(carryExtrasEn[companionTone], seed >>> 5)
                                                                                        : userIntent === "venting"
                                                                                ? pick(
                                                                                    bankLanguage === "hi" ? listeningOnlyExtrasHi
                                                                                    : bankLanguage === "bn" ? listeningOnlyExtrasBn
                                                                                    : bankLanguage === "ta" ? listeningOnlyExtrasTa
                                                                                    : bankLanguage === "te" ? listeningOnlyExtrasTe
                                                                                    : bankLanguage === "gu" ? listeningOnlyExtrasGu
                                                                                    : bankLanguage === "pa" ? listeningOnlyExtrasPa
                                                                                    : bankLanguage === "kn" ? listeningOnlyExtrasKn
                                                                                    : bankLanguage === "ml" ? listeningOnlyExtrasMl
                                                                                    : bankLanguage === "or" ? listeningOnlyExtrasOr
                                                                                    : bankLanguage === "mr" ? listeningOnlyExtrasMr
                                                                                    : bankLanguage === "zh" ? listeningOnlyExtrasZh
                                                                                    : bankLanguage === "es" ? listeningOnlyExtrasEs
                                                                                    : bankLanguage === "ar" ? listeningOnlyExtrasAr
                                                                                    : bankLanguage === "fr" ? listeningOnlyExtrasFr
                                                                                    : bankLanguage === "pt" ? listeningOnlyExtrasPt
                                                                                    : bankLanguage === "ru" ? listeningOnlyExtrasRu
                                                                                    : bankLanguage === "id" ? listeningOnlyExtrasId
                                                                                    : bankLanguage === "ur" ? listeningOnlyExtrasUr
                                                                                    : bankLanguage === "de" ? listeningOnlyExtrasDe
                                                                                    : bankLanguage === "he" ? listeningOnlyExtrasHe
                                                                                    : bankLanguage === "ja" ? listeningOnlyExtrasJa
                                                                                    : listeningOnlyExtrasEn,
                                                                                    seed >>> 5)
                                                                                : pick(extrasByTone[companionTone], seed >>> 5);

    const base = `${naturalMarker}${correctionPrefix}${followUpPrefix}${opener} ${validation}`.trim();
    const activeBridge = contextBridgeEn ?? contextBridgeHi ?? contextBridgeBn ?? contextBridgeMr ?? contextBridgeTa ?? contextBridgeTe ?? contextBridgeGu ?? contextBridgePa ?? contextBridgeKn ?? contextBridgeMl ?? contextBridgeOr ?? contextBridgeUr ?? contextBridgeZh ?? contextBridgeAr ?? contextBridgeEs ?? contextBridgeFr ?? contextBridgePt ?? contextBridgeRu ?? contextBridgeId ?? contextBridgeDe ?? contextBridgeHe ?? contextBridgeJa ?? null;
    const bridgePart = activeBridge ? " " + activeBridge : "";

    // P6 — Native-language wisdom (~1 in 4 emotional turns, all languages)
    // skipEnglish=false for web (no quotesEngine in web engine).
    // Bit-window >>>15 avoids collision with seed-driven openers/extras.
    const isEmotionalSignal = signal !== "okay";
    const nativeWisdomLine = (isEmotionalSignal && !isCorrection && !isVagueReply)
        ? buildNativeWisdom(signal, language, seed, false)
        : null;
    const wisdomPart = nativeWisdomLine ? " " + nativeWisdomLine : "";

    // P2 — Cultural Emotion Vocabulary (~1 in 8 emotional turns, bit-window >>>13)
    // English-only: intro sentences are in English; non-English users get nativeWisdomEngine instead.
    // Suppressed when nativeWisdomLine already fired (avoid stacking two culture layers).
    const culturalVocabWord = (isEmotionalSignal && !isCorrection && !isVagueReply && !nativeWisdomLine && language === "en" && (seed >>> 13) % 8 === 0)
        ? getCulturalEmotionWord(signal, language, seed)
        : null;
    const culturalVocabPart = culturalVocabWord ? " " + culturalVocabWord.intro : "";

    const extraPart = suppressExtras ? "" : (extra ? " " + extra : "");
    const finalMsg = dedupeAdjacentSentences(
        `${base}${bridgePart}${wisdomPart}${culturalVocabPart}${extraPart}${topicHint}`.trim()
    );

    // Age-aware closing: short, warm suffix for notably young or older users
    const userAge = toneContext?.userAge;
    const ageClosersByLang: Record<string, Partial<Record<LocalReplyBankLanguage, string>>> = {
        under_13: {
            en: "You're doing really well just by sharing this.",
            hi: "Yeh share karna himmat ki baat hai.",
            mr: "He share karane khupach dhads aache.",
            bn: "Eta share kora onek sahosher kaaj.",
            ta: "Idha sollaradhe nalla irukkudhu.",
            te: "Idi cheppadam chala brave ga undi.",
            kn: "Idu heltirodu tumba olle vishaya.",
            ml: "Idi paranjathu valare nannaayi.",
            gu: "Aa share karavanu ek himmat ni vaat chhe.",
            pa: "Eh share karna bahut himmat di gall hai.",
            or: "Eta share kara onek sahasa r kaaj.",
            zh: "能说出来就已经很厉害了。",
            es: "Compartir esto ya es un gran paso.",
            ar: "مجرد مشاركتك هذا أمر شجاع جداً.",
            fr: "Le fait d'en parler montre déjà beaucoup de courage.",
            pt: "Só de compartilhar isso você está indo muito bem.",
            ru: "То, что вы этим поделились — это уже очень смело.",
            id: "Sudah berani berbagi seperti ini itu keren.",
            ur: "Yeh share karna himmat ki baat hai.",
        },
        "13_17": {
            en: "You've got this.",
            hi: "Tum sambhal loge yaar.",
            mr: "Tumhi handle karal.",
            bn: "Tumi thik korte parbe.",
            ta: "Ungalaala mudiyum.",
            te: "Meeru manage cheyagalaru.",
            kn: "Neevu handle maadabahudu.",
            ml: "Ningalkku parreyum.",
            gu: "Tame sambhali lesho.",
            pa: "Tusi sambhal lavoge.",
            or: "Tume sambhaliba pariba.",
            zh: "您能行的。",
            es: "Tú puedes con esto.",
            ar: "أنت قادر على ذلك.",
            fr: "Vous allez y arriver.",
            pt: "Você consegue.",
            ru: "Вы справитесь.",
            id: "Kamu bisa melewati ini.",
            ur: "Tum sambhal loge.",
        },
        "65_plus": {
            en: "Take your time — there is no rush.",
            hi: "Apni speed se chalo — koi jaldi nahi hai.",
            mr: "Tumcha vel ghya — kaahlichi ghai nahi.",
            bn: "Tomar time nao — kono taratari nei.",
            ta: "Unga neram eduthukkonga — avasaara illai.",
            te: "Mee samayam teesukondi — avasaara ledu.",
            kn: "Nimma samaya tagondi — avasara illa.",
            ml: "Ningalude samayam edukkoo — tharamillaa.",
            gu: "Tamaro samay lejo — koi uchhat nathi.",
            pa: "Apna waqt lo — koi jaldi nahin.",
            or: "Tumara samay niao — kono jaldi nei.",
            zh: "慢慢来，不用着急。",
            es: "Tómate tu tiempo, no hay prisa.",
            ar: "خذ وقتك — لا داعي للتسرع.",
            fr: "Prenez votre temps — il n'y a aucune urgence.",
            pt: "Leva o tempo que precisar — sem pressa.",
            ru: "Не торопитесь — всё в порядке.",
            id: "Santai saja, tidak perlu buru-buru.",
            ur: "Apni speed se chalo — koi jaldi nahi.",
        },
        "18_24": {
            en: "You're doing the right thing by talking about it.",
            hi: "Is baare mein baat karna sahi kadam hai.",
            mr: "Yaabaddal bolne he yogy aahe.",
            bn: "Eta niye kotha bola thik kaaj kara hochhe.",
            ta: "Idha pathi pesuradhu sari dhan.",
            te: "Idi gurinchi maatladatam manchidi.",
            kn: "Idu bagge mathaduvudu sariyaada kaelasa.",
            ml: "Itu kurichu samsaarikkunnathu shariyanukkaranam.",
            gu: "Aa baare vaat karavi yogya che.",
            pa: "Is baare gall karna sahi kadam hai.",
            or: "Ei bishayare kotha kahiba thik kaaj.",
            zh: "能说出来是正确的选择。",
            es: "Hablar de esto es lo correcto.",
            ar: "التحدث عن هذا هو الشيء الصحيح.",
            fr: "Parler de ça, c'est la bonne chose à faire.",
            pt: "Falar sobre isso é a coisa certa a fazer.",
            ru: "Вы правильно делаете, что говорите об этом.",
            id: "Kamu sudah melakukan hal yang benar dengan membicarakannya.",
            ur: "Is baare mein baat karna sahi kadam hai.",
        },
        "25_34": {
            en: "You're not alone in this — a lot of people carry something like this.",
            hi: "Tum akele nahi ho isme — bahut log aise hi kuch uthate hain.",
            mr: "Tumhi ekte nahi — aneka lok ase kahi sahan kartat.",
            bn: "Tumi ekla nao — onek lok ai rokom kichhu bahan kore.",
            ta: "Neenga thaniya illai — neraya pera indha maadiri oru tholai irukku.",
            te: "Meeru okkare kaadu — chala mandhi ila emi o mootukuntaaru.",
            kn: "Neevu ontiiya alla — tumba jana heegey ennuva edanno bahoosuttaare.",
            ml: "Ningal thaaniyan alla — nireyaal peral ithupole entho vehikkunnundu.",
            gu: "Tame ekla nathi — ghano log aavun kainchuk vahe chhe.",
            pa: "Tusi akele nahi — bahut log aisa kuch chuk de hain.",
            or: "Tume eka nahi — onek lok eidharan kichhi bahi chaluchhi.",
            zh: "您不是一个人——很多人都有过类似的感受。",
            es: "No estás solo en esto — mucha gente carga con algo así.",
            ar: "أنت لست وحدك في هذا — كثير من الناس يحملون شيئاً مشابهاً.",
            fr: "Vous n'êtes pas seul — beaucoup de gens portent quelque chose comme ça.",
            pt: "Você não está sozinho nisso — muita gente carrega algo assim.",
            ru: "Вы не одни — многие люди несут в себе нечто подобное.",
            id: "Kamu tidak sendirian — banyak orang merasakan hal serupa.",
            ur: "Tum akele nahi ho — bahut log aise hi kuch uthate hain.",
        },
        "35_44": {
            en: "It's okay to not have everything figured out.",
            hi: "Koi baat nahi agar sab kuch clear nahi hai abhi.",
            mr: "Sab kahi clear nasale tari chalte.",
            bn: "Sob ta clear na hole chalta — ekhon thik ache.",
            ta: "Ellame theriyaama irundhaalum paravaillai.",
            te: "Anni ardham kaakapoyina paravaledu.",
            kn: "Ellavu artha aagabekilla — adhu sari.",
            ml: "Ellaam manasilaakathe paravaailla.",
            gu: "Sab kainchuk clear na hoy to chalse.",
            pa: "Sab kuch clear na hove, thik hai.",
            or: "Sab kichhi spashtа na hole, thik achhi.",
            zh: "不需要什么都想明白，这没关系。",
            es: "Está bien no tener todo resuelto todavía.",
            ar: "لا بأس في أن لا يكون لديك إجابة لكل شيء.",
            fr: "C'est normal de ne pas avoir tout compris.",
            pt: "Tudo bem não ter tudo resolvido.",
            ru: "Нормально — не иметь ответов на всё.",
            id: "Tidak apa-apa kalau belum segalanya terpahami.",
            ur: "Koi baat nahi agar sab kuch clear nahi hai abhi.",
        },
        "45_54": {
            en: "You're allowed to put yourself first right now.",
            hi: "Abhi apne aap ko pehle rakhna bilkul theek hai.",
            mr: "Sthaavar rahane yogya aahe — swatahkade lakshy dya.",
            bn: "Ekhon nijeke agey rakhte para — eta thik.",
            ta: "Ippovum ungalai munnu vaikka urimai irukkudhu.",
            te: "Ippudu meeru meemi mundu pettukovalsi inthe sari.",
            kn: "Ippudu nimage munnadhikarata koduvudu sari.",
            ml: "Ippol ningalkku mukhyata kodukkaanulla avakasham undu.",
            gu: "Abhi potane pahela rakhvo bilkul thik chhe.",
            pa: "Hun apne aap nu pehle rakhna bilkul theek hai.",
            or: "Ekhon nijekku age rakhiba thik.",
            zh: "现在把自己放在第一位是完全可以的。",
            es: "Está bien que te pongas a ti primero ahora mismo.",
            ar: "من حقك أن تضع نفسك في المقام الأول الآن.",
            fr: "Vous avez le droit de vous mettre en premier en ce moment.",
            pt: "Você tem permissão para se colocar em primeiro lugar agora.",
            ru: "Сейчас можно поставить себя на первое место.",
            id: "Boleh kok mendahulukan dirimu sendiri sekarang.",
            ur: "Abhi apne aap ko pehle rakhna bilkul theek hai.",
        },
        "55_64": {
            en: "What you're feeling is completely valid — don't push it aside.",
            hi: "Jo tum feel kar rahe ho, woh bilkul sahi hai — ise ignore mat karo.",
            mr: "Tumhi je feel karta te khup valid aahe — te baajula dhakalu naka.",
            bn: "Tumi je feel korcho seta puroto sathik — eta ekpashe sarie diyo na.",
            ta: "Neenga feel panradhu konjam um thevaiyaana — adha oda vidalaadhey.",
            te: "Mee feel avutunnaaru adi bilkul valid — daanini tappinchukoboddu.",
            kn: "Neevu feel aaguttiruvadudu sampoornavagi sariyaagide — adannu agalagisi bidabedi.",
            ml: "Ningal feel aakkunnathu bilkul valid aanu — adhu marakkenda.",
            gu: "Tame je feel karo chho te bilkul valid chhe — tene ek baaju na nakho.",
            pa: "Jo tusi feel kar rahe ho, bilkul sahi hai — ise ek passe na dhako.",
            or: "Tume je feel karuchha seta puro satya — eta ek paase thili diyo na.",
            zh: "您的感受是完全正当的——不要把它推开。",
            es: "Lo que sientes es completamente válido — no lo ignores.",
            ar: "ما تشعر به صحيح تماماً — لا تتجاهله.",
            fr: "Ce que vous ressentez est tout à fait valide — ne le mettez pas de côté.",
            pt: "O que você sente é completamente válido — não empurre isso para o lado.",
            ru: "Ваши чувства полностью оправданы — не отмахивайтесь от них.",
            id: "Apa yang kamu rasakan itu sah sepenuhnya — jangan dikesampingkan.",
            ur: "Jo tum feel kar rahe ho, woh bilkul sahi hai — ise ignore mat karo.",
        },
    };
    const ageCloser = userAge ? (ageClosersByLang[userAge]?.[bankLanguage] ?? "") : "";
    const messageWithAge = ageCloser
        ? dedupeAdjacentSentences(`${finalMsg} ${ageCloser}`.trim())
        : finalMsg;

    // Apply gendered verb forms per language (companion voice + user address)
    const companionGender = toneContext?.companion?.gender;
    const userGender = toneContext?.userGender;
    let finalMessage = messageWithAge.replaceAll("Imotara", companionName);
    if (language === "hi") {
        finalMessage = applyHindiCompanionGender(finalMessage, companionGender);
        finalMessage = applyHindiUserGender(finalMessage, userGender);
    } else if (language === "gu") {
        finalMessage = applyGujaratiCompanionGender(finalMessage, companionGender);
        finalMessage = applyGujaratiUserGender(finalMessage, userGender);
    } else if (language === "pa") {
        finalMessage = applyPunjabiCompanionGender(finalMessage, companionGender);
        finalMessage = applyPunjabiUserGender(finalMessage, userGender);
    } else if (language === "bn") {
        finalMessage = applyBengaliCompanionGender(finalMessage, companionGender);
    } else if (language === "mr") {
        finalMessage = applyMarathiCompanionGender(finalMessage, companionGender);
        finalMessage = applyMarathiUserGender(finalMessage, userGender);
    } else if (language === "ta") {
        finalMessage = applyTamilCompanionGender(finalMessage, companionGender);
    } else if (language === "te") {
        finalMessage = applyTeluguCompanionGender(finalMessage, companionGender);
    } else if (language === "kn") {
        finalMessage = applyKannadaCompanionGender(finalMessage, companionGender);
    } else if (language === "ml") {
        finalMessage = applyMalayalamCompanionGender(finalMessage, companionGender);
    } else if (language === "or") {
        finalMessage = applyOdiaCompanionGender(finalMessage, companionGender);
    }

    // Occasionally address user by name (~1 in 3 replies, seed-driven for consistency)
    // A comma-prefix works naturally in all 10 supported languages.
    const userName = (toneContext?.userName ?? "").trim();
    if (userName && seed % 3 === 0) {
        finalMessage = `${userName}, ${finalMessage}`;
    }

    return {
        message: finalMessage,
        reflectionSeed: { intent: seedIntent, title: "", prompt },
    };
}
