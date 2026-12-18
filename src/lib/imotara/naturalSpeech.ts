// naturalSpeech.ts — replies that sound like a person, in every language (owner, 18 Dec 2026).
//
// Why: owner asked "কি গো কি করছো?" and got "এই তো, তোমার খবর বলো — কেমন যাচ্ছ জীবন?" — wrong grammar
// (the verb agrees with "you", not with "life": যাচ্ছ for যাচ্ছে) and nobody talks like that; people say
// "দিনকাল কেমন কাটছে?" or "লাইফ কেমন চলছে?". Every instruction the model gets is in English, so it forms
// the English idea ("how's life going?") and translates it word for word. The Bengali-only fix (#254)
// bans Hindi words and সাধু ভাষা but never says "don't translate from English"; other languages had nothing.
//
// What: one rule per reply language — think in that language, never translate the English idea; the verb
// agrees with ITS OWN subject; everyday words; plus a few everyday phrases (a feel for the register, never
// to copy — repeats were cut by #228) and that language's common translated-sounding phrases to avoid.
//
// ⛔ OFF unless IMOTARA_NATURAL_SPEECH=on. Off ⇒ the instructions are byte-identical to before.

export function isNaturalSpeechOn(env: Record<string, string | undefined> = process.env): boolean {
    return (env.IMOTARA_NATURAL_SPEECH ?? "").trim().toLowerCase() === "on";
}

type LangGuide = { name: string; say: string; avoid: string };

/** Everyday phrases ("say") and translated-sounding ones with what people really say ("avoid"). */
export const NATURAL_SPEECH_GUIDES: Readonly<Record<string, LangGuide>> = {
    en: {
        name: "English",
        say: "'What are you up to?', 'How's your day been?', 'That's rough.', 'Makes sense.'",
        avoid: "stiff or therapy-sounding lines ('I am here to hold space for you', 'Your feelings are valid') — say it like a friend would ('That's a lot to carry.')",
    },
    bn: {
        name: "Bengali",
        say: "'কেমন আছ?', 'দিনকাল কেমন কাটছে?', 'আজ দিনটা কেমন গেল?', 'কী করছ এখন?', 'বুঝতে পারছি'",
        avoid: "'কেমন যাচ্ছ জীবন?' (wrong verb and a translation — say 'দিনকাল কেমন কাটছে?' or 'লাইফ কেমন চলছে?'), 'আমি তোমাকে শুনছি' ('I hear you' — say 'বুঝতে পারছি'), 'এটা খুব কঠিন শোনাচ্ছে' ('that sounds hard' — say 'এটা তো সত্যিই খুব কঠিন'), 'তোকে/তোমাকে কী মনে হচ্ছে' (Hindi pattern तुझे लगता — Bengali feeling verbs মনে হওয়া, লাগা, ইচ্ছে করা take the possessive: 'তোর/তোমার এখন কোনটা সবচেয়ে বেশি চাপ মনে হচ্ছে?')",
    },
    hi: {
        name: "Hindi",
        say: "'क्या चल रहा है?', 'और बताओ, सब कैसा चल रहा है?', 'आज का दिन कैसा रहा?', 'सच में मुश्किल है'",
        avoid: "'मैं तुम्हें सुन रहा हूँ' ('I hear you' — say 'बात समझ में आ रही है'), 'यह वास्तव में कठिन लगता है' ('that sounds hard' — say 'ये तो सच में मुश्किल है'), bookish words like वास्तव में, कठिनाई (say सच में, दिक्कत/परेशानी)",
    },
    mr: {
        name: "Marathi",
        say: "'काय चाललंय?', 'आजचा दिवस कसा गेला?', 'बरं, सांग ना', 'कळतंय मला'",
        avoid: "'मी तुला ऐकतो आहे' ('I hear you' — say 'कळतंय मला'), 'हे खरोखर कठीण वाटते' ('that sounds hard' — say 'हे खरंच अवघड आहे')",
    },
    ta: {
        name: "Tamil",
        say: "'என்ன பண்ற?', 'இன்னைக்கு நாள் எப்படி போச்சு?', 'எப்படி இருக்க?', 'புரியுது'",
        avoid: "'நான் உன்னைக் கேட்கிறேன்' ('I hear you' — say 'புரியுது'), formal written forms in a casual chat (இருக்கிறாய் — say இருக்க) unless the person writes formally",
    },
    te: {
        name: "Telugu",
        say: "'ఏం చేస్తున్నావ్?', 'ఈ రోజు ఎలా గడిచింది?', 'ఎలా ఉన్నావ్?', 'అర్థమవుతోంది'",
        avoid: "'నేను నిన్ను వింటున్నాను' ('I hear you' — say 'అర్థమవుతోంది'), 'మీకు సమయం తీసుకోండి' ('take your time' — say 'తొందరేం లేదు, నెమ్మదిగా చెప్పు')",
    },
    gu: {
        name: "Gujarati",
        say: "'શું ચાલે છે?', 'કેમ છે? બધું બરાબર?', 'આજનો દિવસ કેવો ગયો?', 'સમજાય છે'",
        avoid: "'હું તને સાંભળું છું' ('I hear you' — say 'સમજાય છે')",
    },
    kn: {
        name: "Kannada",
        say: "'ಏನ್ ಮಾಡ್ತಿದ್ದೀಯ?', 'ಇವತ್ತು ದಿನ ಹೇಗಿತ್ತು?', 'ಹೇಗಿದ್ದೀಯ?', 'ಅರ್ಥ ಆಗುತ್ತೆ'",
        avoid: "'ನಾನು ನಿನ್ನನ್ನು ಕೇಳುತ್ತಿದ್ದೇನೆ' ('I hear you' — say 'ಅರ್ಥ ಆಗುತ್ತೆ')",
    },
    ml: {
        name: "Malayalam",
        say: "'എന്താ പരിപാടി?', 'ഇന്ന് ദിവസം എങ്ങനെ ഉണ്ടായിരുന്നു?', 'സുഖമാണോ?', 'മനസ്സിലാവുന്നുണ്ട്'",
        avoid: "'ഞാൻ നിന്നെ കേൾക്കുന്നു' ('I hear you' — say 'മനസ്സിലാവുന്നുണ്ട്')",
    },
    pa: {
        name: "Punjabi",
        say: "'ਕੀ ਹਾਲ ਆ?', 'ਸੁਣਾ, ਕੀ ਚੱਲ ਰਿਹਾ?', 'ਅੱਜ ਦਾ ਦਿਨ ਕਿਵੇਂ ਲੰਘਿਆ?', 'ਤੇਰੀ ਗੱਲ ਸਮਝ ਆਉਂਦੀ ਆ'",
        avoid: "'ਮੈਂ ਤੈਨੂੰ ਸੁਣ ਰਿਹਾ ਹਾਂ' ('I hear you' — say 'ਤੇਰੀ ਗੱਲ ਸਮਝ ਆਉਂਦੀ ਆ')",
    },
    or: {
        name: "Odia",
        say: "'କେମିତି ଅଛ?', 'କ’ଣ କରୁଛ?', 'ଆଜି ଦିନଟା କେମିତି ଗଲା?', 'ବୁଝିପାରୁଛି'",
        avoid: "'ମୁଁ ତୁମକୁ ଶୁଣୁଛି' ('I hear you' — say 'ବୁଝିପାରୁଛି')",
    },
    ur: {
        name: "Urdu",
        say: "'کیا چل رہا ہے؟', 'اور سناؤ، سب ٹھیک؟', 'آج کا دن کیسا گزرا؟', 'بات سمجھ آ رہی ہے'",
        avoid: "'میں تمہیں سن رہا ہوں' ('I hear you' — say 'بات سمجھ آ رہی ہے'), heavy literary words in a casual chat",
    },
    ar: {
        name: "Arabic",
        say: "simple warm Arabic as people chat; if the person writes in a dialect (Egyptian 'عامل إيه؟', Levantine 'كيفك؟', Gulf 'شلونك؟'), answer in that dialect",
        avoid: "stiff classical phrasing in a casual chat, 'أنا أسمعك' ('I hear you' — say 'فاهمك')",
    },
    zh: {
        name: "Chinese",
        say: "'在干嘛呢？', '今天过得怎么样？', '最近还好吗？', '我懂'",
        avoid: "'我听到你了' ('I hear you' — say '我懂你的意思'), '这听起来真的很难' ('that sounds hard' — say '这确实挺难的')",
    },
    ja: {
        name: "Japanese",
        say: "'最近どう？', '今日はどんな一日だった？', '何してたの？', 'うん、わかるよ'",
        avoid: "'あなたの声を聞いています' ('I hear you' — say 'うん、わかるよ'), repeating あなた (Japanese leaves the pronoun out)",
    },
    he: {
        name: "Hebrew",
        say: "'מה קורה?', 'מה נשמע?', 'איך עבר היום?'",
        avoid: "'איך החיים הולכים?' ('how's life going' — say 'מה נשמע?'), stiff formal wording in a casual chat",
    },
    ru: {
        name: "Russian",
        say: "'Как дела?', 'Чем занимаешься?', 'Как прошёл день?', 'Понимаю тебя'",
        avoid: "'Я тебя слышу' ('I hear you' — say 'Понимаю тебя'), 'Как жизнь идёт?' (say 'Как жизнь?')",
    },
    es: {
        name: "Spanish",
        say: "'¿Qué tal?', '¿Cómo va todo?', '¿Qué haces?', 'Uf, qué difícil'",
        avoid: "'Eso suena muy difícil' ('that sounds hard' — say 'Uf, eso es duro'), stiff textbook phrasing",
    },
    fr: {
        name: "French",
        say: "'Ça va ?', 'Quoi de neuf ?', 'Ta journée s'est bien passée ?', 'Je comprends'",
        avoid: "'Je t'entends' ('I hear you' — say 'Je comprends'), 'Ça sonne difficile' ('that sounds hard' — say 'Ça a l'air dur')",
    },
    de: {
        name: "German",
        say: "'Na, wie geht's?', 'Was machst du gerade?', 'Wie war dein Tag?', 'Versteh ich'",
        avoid: "'Ich höre dich' ('I hear you' — say 'Ich verstehe dich'), 'Wie geht das Leben?' (say 'Wie läuft's so?')",
    },
    pt: {
        name: "Portuguese",
        say: "'E aí, tudo bem?', 'Como foi seu dia?', 'O que você tá fazendo?', 'Te entendo'",
        avoid: "'Eu te ouço' ('I hear you' — say 'Te entendo'), 'Isso soa muito difícil' ('that sounds hard' — say 'Isso é bem difícil')",
    },
    id: {
        name: "Indonesian",
        say: "'Lagi ngapain?', 'Gimana harimu?', 'Apa kabar?', 'Aku ngerti kok'",
        avoid: "'Aku mendengarmu' ('I hear you' — say 'Aku ngerti kok'), 'Itu terdengar sangat sulit' ('that sounds hard' — say 'Pasti berat banget ya')",
    },
};

/** The rule for one reply language ("" / unknown ⇒ English). */
export function naturalSpeechInstruction(lang: string | null | undefined): string {
    const code = String(lang ?? "").trim().toLowerCase().split("-")[0] || "en";
    const g = NATURAL_SPEECH_GUIDES[code] ?? NATURAL_SPEECH_GUIDES.en;
    const n = g.name;
    return [
        `NATURAL ${n.toUpperCase()} (CRITICAL): write the way a native ${n} speaker really talks to a close friend in a chat.`,
        n === "English"
            ? "Plain, warm, everyday words."
            : `Think in ${n} — never form the sentence in English and translate it. If a phrase would only make sense as a translation of English ('how's life going?', 'I hear you', 'that sounds hard', 'take your time'), use what ${n} speakers actually say instead.`,
        "Check the grammar of every sentence before answering: each verb agrees with ITS OWN subject (when the subject is 'life', 'the day' or 'work', the verb is not in the 'you' form), and gender, number and case are right.",
        "Match how formal or casual the person is; prefer short everyday words over literary or textbook ones.",
        `Everyday ${n}, for the feel only — never copy these word for word, and vary: ${g.say}.`,
        `Avoid: ${g.avoid}.`,
        "If the person writes in Latin letters (romanised), stay in Latin letters — the examples show wording, not script.",
    ].join(" ");
}

/** Added to the greeting rule: a hello back in the person's own everyday words. */
export const NATURAL_GREETING_LINE =
    "Say hello back the way a native speaker of the person's language really would in a chat — a short, everyday phrase, never an English greeting or question translated word for word.";

/**
 * The last thing the model reads before writing (recency): the rule mid-prompt sits before thousands of
 * English lines. Measured 18 Dec: greetings natural, longer replies still translated
 * ("দিনটা তোমার জন্য একটু বেশি ভারী ছিল" = "a bit too heavy for you"; "শরীরটা ছড়িয়ে দাও" = "stretch your body").
 * Long-conversation test 18 Dec: Hindi mixed तुम/तेरी in one reply, Tamil mixed நீ/நீங்க, Urdu assumed a woman
 * with no hint ⇒ one form of address, no guessed gender.
 */
/**
 * Owner 18 Dec 2026: a reply said "তোকে এখন সবচেয়ে বেশি কিসে চাপ মনে হচ্ছে?" — the Hindi pattern (तुझे लगता)
 * copied into Bengali, where feeling verbs take the possessive ("তোর … মনে হচ্ছে"). The rule in the final
 * check is general; an example is given only where the mistake was seen.
 */
export const FEEL_CASE_EXAMPLE: Record<string, string> = {
    bn: "Bengali says 'তোর/তোমার মনে হচ্ছে', 'তোর খুব অসহায় লাগছে', 'তোমার কেমন লাগছে' — never the Hindi-style 'তোকে/তোমাকে মনে হচ্ছে'; 'তোকে অসহায় লাগছে' means 'you LOOK helpless', not 'you feel'",
};

export function naturalSpeechFinalCheck(lang: string | null | undefined): string {
    const code = String(lang ?? "").trim().toLowerCase().split("-")[0] || "en";
    const n = (NATURAL_SPEECH_GUIDES[code] ?? NATURAL_SPEECH_GUIDES.en).name;
    if (n === "English") {
        return "FINAL CHECK — LANGUAGE: read your reply as a friend would hear it; replace anything stiff, formal or therapy-sounding with plain everyday words.";
    }
    return `FINAL CHECK — ${n.toUpperCase()}: before answering, read your reply as a native ${n} speaker would. ` +
        `Rewrite any phrase that is an English expression translated word for word ('too heavy for you', 'stretch your body', 'it makes sense', 'running on empty', 'I hear you') into what a ${n} speaker would naturally say, ` +
        "and check every verb against its own subject, and that the person is in the right case for each verb — " +
        `verbs of feeling, seeming and wanting ('I feel', 'it seems to me', 'I want') take their own form in ${n}; never borrow another language's pattern${FEEL_CASE_EXAMPLE[code] ? ` (${FEEL_CASE_EXAMPLE[code]})` : ""}. ` +
        "Use the SAME level of 'you' the person uses with you (or the one used so far in this conversation) and keep it all through the reply (never two levels mixed, e.g. Hindi तुम with तू/तेरी, Tamil நீ with நீங்க, Odia ତୁମେ with ତୁ/କରିବୁ), " +
        "and do not guess the person's gender — if it is not known, use wording that fits anyone. " +
        "Shorter and plainer beats long and literary.";
}

/**
 * Owner 18 Dec 2026 (decision A after the long-conversation test): NO stories in the five languages the
 * model writes worst — most of the broken text sat inside retold epic stories (Kannada "ಹಾರೆ ಫ‌ಳ", Odia
 * "କିଂ ବରହତ"), while languages with no story (Chinese, Japanese) were the best. Same switch as the rest.
 */
export const NO_STORY_LANGS: ReadonlySet<string> = new Set(["ta", "kn", "gu", "ml", "or"]);

export function storiesOffFor(lang: string | null | undefined): boolean {
    return NO_STORY_LANGS.has(String(lang ?? "").trim().toLowerCase().split("-")[0]);
}

/** The last word on stories for those languages (recency — see naturalSpeechFinalCheck). */
export function noStoryLine(lang: string | null | undefined): string {
    const n = NATURAL_SPEECH_GUIDES[String(lang ?? "").trim().toLowerCase().split("-")[0]]?.name ?? "this language";
    return `NO STORIES IN ${n.toUpperCase()}: do not tell, retell or mention any story, myth, epic episode, parable, fable, scripture verse or famous quote in this reply — talk plainly, in your own simple everyday words, about what the person said.`;
}
