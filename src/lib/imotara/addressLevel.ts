// addressLevel — which "you" to use with the person, kept the same all through a conversation.
//
// Owner 18 Dec 2026 (Preview 21, Bengali voice): the first reply said তুমি, the second তুই. The prompt already
// asked for "the same level of 'you' … or the one used so far", but nothing decided it, so the model chose afresh
// each time. Now it is decided here and named exactly in the final check:
//   1. the level the PERSON uses with the companion (their latest message that shows one), else
//   2. the level the COMPANION has used so far in this conversation (its latest reply that shows one), else
//   3. nothing shows yet — START from the language's default below (owner 19 Dec 2026: "তুমি দিয়ে শুরু করো,
//      তারপরে ইউজার যেভাবে কথা বলবে সেইভাবে রিপ্লাই দাও" — in all 22 languages). The moment the person uses a
//      level (তুই / তুমি / আপনি …), step 1 takes over and the companion mirrors it.
// Languages without such levels (English, Arabic, Hebrew, Japanese, Portuguese) are left alone.

type Level = { name: string; forms: readonly string[] };

// Forms are whole words; the first one is the name shown to the model.
const LEVELS: Record<string, readonly Level[]> = {
    bn: [
        { name: "তুই", forms: ["তুই", "তোর", "তোকে", "তোরে"] },
        { name: "তুমি", forms: ["তুমি", "তোমার", "তোমাকে", "তোমায়"] },
        { name: "আপনি", forms: ["আপনি", "আপনার", "আপনাকে"] },
    ],
    hi: [
        { name: "तू", forms: ["तू", "तेरा", "तेरी", "तेरे", "तुझे", "तुझको", "तुझसे"] },
        { name: "तुम", forms: ["तुम", "तुमने", "तुम्हारा", "तुम्हारी", "तुम्हारे", "तुम्हें", "तुमको", "तुमसे"] },
        { name: "आप", forms: ["आप", "आपका", "आपकी", "आपके", "आपको", "आपसे"] },
    ],
    mr: [
        { name: "तू", forms: ["तू", "तुझा", "तुझी", "तुझे", "तुला", "तुझ्या", "तुझ्याशी"] },
        { name: "तुम्ही", forms: ["तुम्ही", "तुमचा", "तुमची", "तुमचे", "तुम्हाला", "तुमच्या", "तुमच्याशी"] },
    ],
    pa: [
        { name: "ਤੂੰ", forms: ["ਤੂੰ", "ਤੇਰਾ", "ਤੇਰੀ", "ਤੇਰੇ", "ਤੈਨੂੰ", "ਤੈਥੋਂ"] },
        { name: "ਤੁਸੀਂ", forms: ["ਤੁਸੀਂ", "ਤੁਹਾਡਾ", "ਤੁਹਾਡੀ", "ਤੁਹਾਡੇ", "ਤੁਹਾਨੂੰ", "ਤੁਹਾਥੋਂ"] },
    ],
    gu: [
        { name: "તું", forms: ["તું", "તારો", "તારી", "તારું", "તારા", "તને"] },
        { name: "તમે", forms: ["તમે", "તમારો", "તમારી", "તમારું", "તમારા", "તમને"] },
    ],
    or: [
        { name: "ତୁ", forms: ["ତୁ", "ତୋର", "ତୋତେ", "ତତେ"] },
        { name: "ତୁମେ", forms: ["ତୁମେ", "ତୁମର", "ତୁମକୁ", "ତୁମ"] },
        { name: "ଆପଣ", forms: ["ଆପଣ", "ଆପଣଙ୍କ", "ଆପଣଙ୍କୁ"] },
    ],
    ta: [
        { name: "நீ", forms: ["நீ", "உன்", "உனக்கு", "உன்னை", "உன்னோட", "உன்கிட்ட"] },
        { name: "நீங்க", forms: ["நீங்க", "நீங்கள்", "உங்க", "உங்கள்", "உங்களுக்கு", "உங்களை", "உங்ககிட்ட"] },
    ],
    te: [
        { name: "నువ్వు", forms: ["నువ్వు", "నువు", "నీకు", "నీ", "నిన్ను", "నీతో"] },
        { name: "మీరు", forms: ["మీరు", "మీకు", "మీ", "మిమ్మల్ని", "మీతో"] },
    ],
    kn: [
        { name: "ನೀನು", forms: ["ನೀನು", "ನಿನಗೆ", "ನಿನ್ನ", "ನಿನ್ನನ್ನು", "ನಿಂಗೆ"] },
        { name: "ನೀವು", forms: ["ನೀವು", "ನಿಮಗೆ", "ನಿಮ್ಮ", "ನಿಮ್ಮನ್ನು", "ನಿಮ್ಗೆ"] },
    ],
    ml: [
        { name: "നീ", forms: ["നീ", "നിനക്ക്", "നിന്റെ", "നിന്നെ"] },
        { name: "നിങ്ങൾ", forms: ["നിങ്ങൾ", "നിങ്ങളുടെ", "നിങ്ങൾക്ക്", "നിങ്ങളെ"] },
    ],
    // Urdu: not "تو" — it is also the everyday "then / so".
    ur: [
        { name: "تُو", forms: ["تیرا", "تیری", "تیرے", "تجھے", "تجھ"] },
        { name: "تم", forms: ["تم", "تمہارا", "تمہاری", "تمہارے", "تمہیں"] },
        { name: "آپ", forms: ["آپ"] },
    ],
    id: [
        { name: "kamu", forms: ["kamu", "kau", "lo", "lu", "elo", "elu"] },
        { name: "Anda", forms: ["anda"] },
    ],
    es: [
        { name: "tú", forms: ["tú", "contigo", "ti"] },
        { name: "usted", forms: ["usted", "ustedes"] },
    ],
    fr: [
        { name: "tu", forms: ["tu", "toi", "ton", "ta", "tes", "t'"] },
        { name: "vous", forms: ["vous", "votre", "vos"] },
    ],
    de: [
        { name: "du", forms: ["du", "dich", "dir", "dein", "deine", "deinen", "deinem", "deiner"] },
        // Capitalised Sie / Ihr… mid-sentence = the polite "you" (at a sentence start it may be "she / they").
        { name: "Sie", forms: ["Ihnen", "Sie", "Ihr", "Ihre", "Ihren", "Ihrem", "Ihrer", "Ihres"] },
    ],
    ru: [
        { name: "ты", forms: ["ты", "тебя", "тебе", "тобой", "твой", "твоя", "твоё", "твое", "твои"] },
        { name: "вы", forms: ["вы", "вас", "вам", "вами", "ваш", "ваша", "ваше", "ваши"] },
    ],
    zh: [
        { name: "你", forms: ["你"] },
        { name: "您", forms: ["您"] },
    ],
};

// Where to start before the person shows a level. Three levels ⇒ the middle, warm one (owner: Bengali তুমি, and
// the same for Hindi / Odia / Urdu). Two levels ⇒ the one Imotara's own screens already use in that language,
// so the reply and the app speak alike (Indian languages: the respectful-warm form — நீ / నువ్వు to a stranger
// reads as rude; es tú, de du, id kamu, fr vous, ru вы, zh 您 as on our screens).
export const DEFAULT_LEVEL: Readonly<Record<string, string>> = {
    bn: "তুমি", hi: "तुम", or: "ତୁମେ", ur: "تم",
    mr: "तुम्ही", pa: "ਤੁਸੀਂ", gu: "તમે", ta: "நீங்க", te: "మీరు", kn: "ನೀವು", ml: "നിങ്ങൾ",
    id: "kamu", es: "tú", fr: "vous", de: "du", ru: "вы", zh: "您",
};

import { replyQualityLangOk } from "@/lib/imotara/replyRound2";
import { S2_VERB_HINT } from "@/lib/imotara/replyStage2Data";
import { S3_LANGS, S3_VERB_HINT } from "@/lib/imotara/replyStage3Data";

// Owner 25 Dec 2026: Urdu starts with آپ (not تم) — only once Urdu is in the tested list (IMOTARA_REPLY_QUALITY_LANGS);
// until then Urdu keeps exactly what it has today. Stage 3 (owner 25 Dec): French tu, Russian ты, Chinese 你 — the
// same way, only once the language is listed (until then vous / вы / 您 as today).
const R2_DEFAULT: Readonly<Record<string, string>> = { ur: "آپ", fr: "tu", ru: "ты", zh: "你" };
// Stage 3: where the warm form is the default, OUR reply in the formal one (vous / usted / Sie / вы / 您 / Anda) when
// the person never used it is a slip, not a level to keep (round 2 only — noIntimateSlip).
const FORMAL_SLIP: ReadonlySet<string> = new Set(["fr", "es", "de", "ru", "zh", "id"]);
function defaultLevel(lang: string): string | undefined {
    return (R2_DEFAULT[lang] && replyQualityLangOk(lang) ? R2_DEFAULT[lang] : undefined) ?? DEFAULT_LEVEL[lang];
}

const code = (lang: string | null | undefined) => String(lang ?? "").trim().toLowerCase().split("-")[0];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function matcher(form: string, lang: string): RegExp {
    // Chinese has no spaces: the character itself. Everything else: a whole word (letters and marks around it
    // are not part of it — so তুমি is not found inside another word).
    if (lang === "zh") return new RegExp(esc(form), "u");
    // "अपने आप" / "اپنے آپ" = "by oneself", not the polite "you".
    if ((lang === "hi" && form === "आप") || (lang === "ur" && form === "آپ"))
        return new RegExp(`(?<!(?:अपने|اپنے)\\s)(?<![\\p{L}\\p{M}])${esc(form)}(?![\\p{L}\\p{M}])`, "u");
    // German Sie / Ihr…: not at the start of the text or of a sentence (there it can be "she" / "they" / "her").
    if (lang === "de" && /^(Sie|Ihr|Ihre|Ihren|Ihrem|Ihrer|Ihres)$/.test(form))
        return new RegExp(`(?<![.!?…:„“"«»]\\s*)(?<!^\\s*)(?<![\\p{L}\\p{M}])${esc(form)}(?![\\p{L}\\p{M}])`, "u");
    const edge = form.endsWith("'") ? "" : "(?![\\p{L}\\p{M}])";
    return new RegExp(`(?<![\\p{L}\\p{M}])${esc(form)}${edge}`, lang === "de" ? "u" : "iu");
}

/** The level a text uses, or null if it shows none (if several, the one that appears LAST). */
export function addressLevelIn(lang: string | null | undefined, text: string): string | null {
    const levels = LEVELS[code(lang)];
    if (!levels || !text) return null;
    let best: { name: string; at: number } | null = null;
    for (const lv of levels) {
        for (const f of lv.forms) {
            const re = new RegExp(matcher(f, code(lang)).source, matcher(f, code(lang)).flags + "g");
            for (const m of text.matchAll(re)) {
                if (!best || (m.index ?? 0) >= best.at) best = { name: lv.name, at: m.index ?? 0 };
            }
        }
    }
    return best?.name ?? null;
}

/** The level for this reply: the person's own, else the one the companion has used so far, else the default. */
export type AddressOpts = {
    /** Round 2 (IMOTARA_REPLY_NATURAL2, 25 Dec 2026): a reply that slipped to a MORE intimate level than the
     * default (তুই when the person never used it) is not followed — else one slip locks the whole chat to it. */
    noIntimateSlip?: boolean;
};

export function addressLevelFor(
    lang: string | null | undefined,
    messages: readonly { role: string; content: unknown }[],
    opts: AddressOpts = {},
): { level: string; from: "person" | "companion" | "default" } | null {
    if (!LEVELS[code(lang)]) return null;
    const order = LEVELS[code(lang)]!.map((l) => l.name);
    const defAt = order.indexOf(defaultLevel(code(lang)) ?? "");
    const latestFirst = [...messages].reverse();
    for (const m of latestFirst) {
        if (m.role !== "user" || typeof m.content !== "string") continue;
        const lv = addressLevelIn(lang, m.content);
        if (lv) return { level: lv, from: "person" };
    }
    for (const m of latestFirst) {
        if (m.role !== "assistant" || typeof m.content !== "string") continue;
        const lv = addressLevelIn(lang, m.content);
        if (lv && opts.noIntimateSlip && defAt >= 0 && order.indexOf(lv) < defAt) break;
        if (lv && opts.noIntimateSlip && FORMAL_SLIP.has(code(lang)) && replyQualityLangOk(code(lang)) && defAt >= 0 && lv !== order[defAt]) break;
        if (lv) return { level: lv, from: "companion" };
    }
    const d = defaultLevel(code(lang));
    return d ? { level: d, from: "default" } : null;
}

// Where the VERB, not only the pronoun, carries the level and the model slipped (owner's test 19 Dec 2026:
// Odia ତୁମେ asked, the reply said କୁହିପାରିବୁ — the ତୁ ending).
const VERB_HINT: Readonly<Record<string, string>> = {
    "ତୁମେ": "Odia verbs for ତୁମେ: କହିପାରିବ, କର, ଚାହିଁଲେ, ଅଛ — never the ତୁ endings କହିପାରିବୁ, କରିବୁ, କର୍, ଅଛୁ",
    "ଆପଣ": "Odia verbs for ଆପଣ: କହିପାରିବେ, କରନ୍ତୁ, ଚାହିଁଲେ, ଅଛନ୍ତି — never କହିପାରିବୁ or କହିପାରିବ",
    "ତୁ": "Odia verbs for ତୁ: କହିପାରିବୁ, କର୍, ଅଛୁ",
};

/** The line for the final check — names the exact "you" for this reply (empty when nothing is fixed yet). */
// Round 2 only (owner's test 25 Dec 2026: Hindi तुम chat ended "अब ज़रा सोच" — the तू verb, no pronoun).
const VERB_HINT_R2: Readonly<Record<string, string>> = {
    "तुम": "Hindi verbs for तुम: सोचो, बताओ, करो, देखो, चाहो — never the तू forms सोच, बता, कर, देख",
    ...S2_VERB_HINT, // stage 2 — reached only with noIntimateSlip, i.e. a language in IMOTARA_REPLY_QUALITY_LANGS
    ...S3_VERB_HINT, // stage 3 — the same
    "তুমি": "Bengali verbs for তুমি: বলো, ভাবো, করো, দেখো, পারো, যাও, নাও, খাও, এসো — never the তুই forms বল, ভাব, কর, দেখ, পারিস, যা, নে, খা, আয়, and never 'না রে' / 'হ্যাঁ রে' (also when saying goodbye)",
};

export function addressLevelLine(lang: string | null | undefined, messages: readonly { role: string; content: unknown }[], opts: AddressOpts = {}): string {
    const a = addressLevelFor(lang, messages, opts);
    if (!a) return "";
    const lv = LEVELS[code(lang)]!.find((l) => l.name === a.level)!;
    const others = LEVELS[code(lang)]!.filter((l) => l.name !== a.level).map((l) => l.name).join(" / ");
    const why = a.from === "person" ? "the person speaks to you that way"
        : a.from === "companion" ? "that is what you have called them so far in this conversation"
        : "the person has not shown yet how they speak to you, so start warmly with this; as soon as they use another level, you will switch to theirs";
    // stage 3 hints only once the language is listed (defence in depth — noIntimateSlip is already gated in the route)
    const s3Off = S3_LANGS.has(code(lang)) && !replyQualityLangOk(code(lang));
    const hint = VERB_HINT[lv.name] ?? (opts.noIntimateSlip && !(s3Off && S3_VERB_HINT[lv.name]) ? VERB_HINT_R2[lv.name] : undefined);
    const verbs = hint ? ` (${hint})` : "";
    return `ADDRESS: call the person '${lv.name}' (${lv.forms.slice(0, 4).join(", ")} …) everywhere in this reply, with the verb forms that go with it${verbs} — ${why}. Never ${others}.`;
}
