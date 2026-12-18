// Bereavement — is the person grieving someone who died? (owner 18 Dec 2026, Preview 18 test)
//
// Why: the "sad" stories mix two different things — a death (Kisa Gotami, Savitri, Orpheus…) and
// humiliation or loneliness (Draupadi in the court, Karna). Telugu grief over a grandmother's death was
// handed Draupadi. When this says yes, the stories about a death are offered first (mythologyEngine).
//
// Unlike EMOTIONAL_SIGNAL_RE (chat-reply/route.ts) this also takes the GENTLE ways people say it
// ("দিদা চলে গেলেন", "आजी गेली", "ଚାଲିଗଲେ", "नहीं रहीं") — a wrong yes here only changes which sad
// stories come first, never whether a story is told. Checked in every language (bereavement.test.ts).

const KIN_MR = "(?:आजी|आजोबा|आई|बाबा|वडील|आजीबाई|मावशी|आत्या|काका|मामा|भाऊ|बहीण|नवरा|बायको|मुलगा|मुलगी|मित्र|मैत्रीण)";

export const BEREAVEMENT_RE = new RegExp(
    [
        // English
        "\\b(?:died|dies|death|passed\\s+away|passed\\s+on|funeral|lost\\s+my\\s+(?:mom|mum|mother|dad|father|grand\\w*|nan|nana|nani|dadi|wife|husband|son|daughter|brother|sister|friend|baby|child|uncle|aunt))\\b",
        // European languages, Indonesian
        "murió|falleció|muerte|morreu|faleceu|morte|enterro|décédé|décès|enterrement|est morte?|gestorben|verstorben|Beerdigung|meninggal|wafat",
        // Hindi, Marathi
        "गुज़र गए|गुज़र गईं|गुजर गए|गुजर गई|चल बसे|चल बसीं|नहीं रहे|नहीं रहीं|मृत्यु|मौत|देहांत|निधन|मृत्यू|वारल|देवाघरी गेल",
        `${KIN_MR}\\s+गेल[ीेा]`,
        // Bengali
        "মারা গেছে|মারা গেছেন|মারা গেলেন|মারা গেল|মৃত্যু|চলে গেলেন|চলে গেছেন|আর নেই|প্রয়াত",
        // Punjabi, Gujarati
        "ਗੁਜ਼ਰ ਗਏ|ਗੁਜ਼ਰ ਗਈ|ਮੌਤ|ਚਲਾਣਾ|ਚੱਲ ਵਸੇ|ગુજરી ગયા|ગુજરી ગયાં|અવસાન|મૃત્યુ|દેવલોક",
        // Tamil, Telugu, Kannada, Malayalam, Odia
        "இறந்து|இறந்த|மரணம்|காலமான|చనిపోయ|మరణం|కాలం చేశ|ತೀರಿಕೊಂಡ|ಸಾವು|ನಿಧನ|മരിച്ചു|മരണം|ମୃତ୍ୟୁ|ମରିଗଲେ|ଚାଲିଗଲେ",
        // Urdu, Arabic
        "انتقال|وفات|فوت ہو|توفي|توفيت|وفاة|(?<!\\p{L})(?:ماتت|مات)(?!\\p{L})", // not inside معلومات / كلمات
        // Chinese, Japanese (not 死了 — also 累死了 'exhausted', 笑死了 'so funny')
        "去世|过世|過世|離世|离世|葬礼|葬禮|亡くなった|亡くなり|死んだ|葬式",
        // Hebrew, Russian
        "נפטר|נפטרה|הלוויה|מוות|умер|умерла|смерть|похорон|не стало",
    ].join("|"),
    "iu",
);

/** Has the person said, anywhere in this conversation, that someone died? */
export function isBereaved(messages: readonly { role: string; content: unknown }[]): boolean {
    return messages.some((m) => m.role === "user" && typeof m.content === "string" && BEREAVEMENT_RE.test(m.content));
}
