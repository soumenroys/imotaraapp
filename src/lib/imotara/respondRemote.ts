// src/lib/imotara/respondRemote.ts
import { newMessageId } from "@/lib/imotara/messageId";
import type { ImotaraResponse } from "@/lib/ai/response/responseBlueprint";
import { statedPreference } from "./statedPreference";
import { isBadPlaceholderText } from "@/lib/imotara/response/badPlaceholderText";
import { englishSignal } from "./scriptDetection";
import { guestChatToken } from "@/lib/imotara/guestChatIdentity";
import { readShowConnect } from "@/lib/imotara/connectVisibility";
import { detectReplyLatinLang } from "@/lib/lang/replyLatinLang";

/** Script-based language detection — handles native scripts via Unicode ranges.
 *  Urdu-specific chars are checked before the generic Arabic block to avoid misclassification. */
function detectLangFromScript(text: string): string {
    if (!text) return "en";
    if (/[\u0980-\u09FF]/.test(text)) return "bn";          // Bengali
    if (/[\u0904-\u0939\u0958-\u0963\u0971-\u097F]/.test(text)) return "hi"; // Hindi/Devanagari (incl. Marathi)
    if (/[\u0B80-\u0BFF]/.test(text)) return "ta";          // Tamil
    if (/[\u0C00-\u0C7F]/.test(text)) return "te";          // Telugu
    if (/[\u0A80-\u0AFF]/.test(text)) return "gu";          // Gujarati
    if (/[\u0C80-\u0CFF]/.test(text)) return "kn";          // Kannada
    if (/[\u0D00-\u0D7F]/.test(text)) return "ml";          // Malayalam
    if (/[\u0A00-\u0A7F]/.test(text)) return "pa";          // Punjabi/Gurmukhi
    if (/[\u0B00-\u0B7F]/.test(text)) return "or";          // Odia
    if (/[\u0590-\u05FF]/.test(text)) return "he";          // Hebrew
    // Check Urdu-specific chars (ں پ چ ڈ ٹ گ ک ے ۓ) before generic Arabic block
    if (/[\u067E\u0686\u0688\u0691\u0679\u06AF\u06A9\u06BA\u06D2\u06D3]/.test(text)) return "ur";
    if (/[\u0600-\u06FF]/.test(text)) return "ar";          // Arabic
    if (/[\u0400-\u04FF]/.test(text)) return "ru";          // Russian/Cyrillic
    // 🔴 #44 (27 Nov 2026): KANA BEFORE KANJI. Kana is only Japanese; kanji are shared with
    // Chinese, and ordinary Japanese mixes both — testing Chinese first sent "今日は気分が悪い"
    // to the reply model as CHINESE. (Kanji-only Japanese is still unknowable from script.)
    if (/[\u3040-\u30FF]/.test(text)) return "ja";          // Japanese (kana — unambiguous)
    if (/[\u4E00-\u9FFF]/.test(text)) return "zh";          // Chinese
    return "en";
}

/** Roman-script hint detection for transliterated Indian languages.
 *  Used as fallback when script detection returns "en" (Latin input).
 *  Exported for reuse by the TTS language-resolution path (chat/page.tsx
 *  resolveTTSLang) — Hinglish/transliterated replies were previously handed
 *  to Azure with no source-language detection beyond raw script, misrouting
 *  them to the wrong voice or garbling pronunciation. */
export function detectLangFromRomanHints(text: string): string {
    if (!text) return "en";
    const t = text;
    const scores: Record<string, number> = {};
    // 🔑 A one- or two-letter token is NOT evidence of a language.
    //
    // The rows carry real short words — `hu`/`mi`/`mu` ("I" in Gujarati,
    // Marathi, Odia) — but two letters collide with English and with each
    // other, so alone they prove nothing. ⚠️ They still COUNT; they just
    // cannot make a language win on their own.
    //
    // Ported from mobile 2026-10-09, where it was measured: "Ho ho ho" matched
    // hi=[Ho,ho,ho] and was answered in Hindi, and "Na, it is fine" matched
    // only bn=[Na].
    const substantive: Record<string, boolean> = {};
    const tally = (lang: string, re: RegExp) => {
        const m = t.match(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"));
        if (!m) return;
        scores[lang] = (scores[lang] || 0) + m.length;
        if (m.some((hit) => hit.trim().length >= 3)) substantive[lang] = true;
    };
    // Hindi
    tally("hi", /\b(hai|haan|nahi|nahin|kya|kyun|kaise|aaj|kal|bhai|yaar|ghar|Thik|Tum|Aap|Hum|Woh|Yeh|Aur|Bas|Chal|Gaya|Raha|Chahiye|Abhi|Zyada|Maza|Maaf|Shukriya|mujhe|meri|tera|apna|sab|kuch|bahut|karo|karna|hoga)\b/i);
    // Bengali
    tally("bn", /\b(ami|tumi|apni|kemon|bhalo|achi|ekhon|korcho|lagche|hocche|korbo|kaaj|kaz|kajer|boddo|chap|onek|ektu|ki khobor|thik ache|kothay|keno|hobe|cholo|bondhu|bari|ghor|mon|jabo|ashbo|bolbo|bujhte)\b/i);
    // Marathi
    tally("mr", /\b(kay|kaay|kasa|kashi|bara|baray|thik aahe|aahe|ahe|theek nahi|baray nahi|aata|mi|mee|tumhi|mala|tula|ghari|ithe|tithe|zhala|zala|chhan|khup|vatat|vatte|vallagche|dhur|nako|jevla|sang|yete|jaato)\b/i);
    // Tamil
    tally("ta", /\b(enna|epdi|seri|sari|inga|anga|ippo|saptiya|veetla|amma|appa|nan|naan|unaku|romba|konjam|nalla|illa|sollu|pesu|venum|vendam|irukku|podhum)\b/i);
    // Telugu
    tally("te", /\b(enti|ela|em|emi|ippudu|inka|avuna|kaadu|ledu|undhi|nenu|nuvvu|meeru|amma|nanna|baaga|chala|konchem|sare|parledu|enduku|ekkada)\b/i);
    // Gujarati
    tally("gu", /\b(man kharap|kharap che|shu|kem|kem cho|majama|saru|saras|tame|hu|tane|mane|aaje|kaal|ghar|su che|barabar|chalo|joie|nathi|che|lage che|hun)\b/i);
    // ⚠️ ONLY `have` removed 2026-10-09. It is an English auxiliary verb, and
    // one hint hit used to be proof of a language, so it alone made "Do you
    // have a minute?" Gujarati.
    //
    // ⛔ I first copied the whole vetted removal set from
    // emotion/keywordMaps.ts:54 (have|tame|hu|hun|mane|su|thai) and that was
    // WRONG HERE: that list is three times longer, so it can lose four markers
    // and still have plenty. THIS row is short, and stripping them dropped
    // genuine Gujarati below the English signal — "mane work ma problem che,
    // really thodu stress" came out ENGLISH. Caught by running the function on
    // code-mixed sentences, which is the normal register for these speakers.
    // Punjabi
    tally("pa", /\b(kharab aa|man kharab aa|mainu|ki|kida|kive|haanji|hanji|nahi|hun|tusi|main|mera|meri|sada|sadi|paji|veer|bhain|maa|papa|ghar|kithe|kithon|changa|vadhiya|roti|aaja)\b/i);
    // Kannada
    tally("kn", /\b(yenu|enu|hegide|sari|chennagide|chennagilla|nanu|ivattu|naanu|neenu|nimge|nanage|amma|appa|bega|mane|illi|alli|yaake|hege|oota|neeru|tumba|bejar|ide|illa|saku|swalpa)\b/i);
    // Malayalam
    tally("ml", /\b(valiya|vishamam|vishamamundu|budhimutt|sukhamalla|entha|enthaanu|engane|sheri|ippo|inni|njaan|njan|nee|ningal|enikku|ninakku|amma|achan|chetta|chechi|vellam|urakkam|ivide|avide)\b/i);
    // Odia
    tally("or", /\b(mana|laguchhi|laguchi|lagucha|bujhiparuchi|kana|kanha|kemiti|kemti|bhala|bhal|thik achhi|mu|tume|apana|mo|tora|ghar|bahare|ethi|sethi|aaji|kali|asuchi|jauchhi)\b/i);

    const best = Object.entries(scores)
        .filter(([lang]) => substantive[lang])
        .sort((a, b) => b[1] - a[1])[0];
    if (!best) return "en";

    /**
     * 🔴 ENGLISH WINS WHEN IT LOOKS LIKE ENGLISH.
     *
     * One hint hit used to be proof of a language, and the Gujarati row above
     * contains the English word **have**. So "I have no one to talk to" was
     * Gujarati: Gujarati-script reply, Gujarati TTS voice. `main` did the same
     * for Punjabi, `em` for Telugu, `sari` for Tamil and Kannada, `mo` for
     * Odia. Two files in this repo (connect/translate.ts:75,
     * connect/session/[id]/page.tsx:202) measure ~15% false positives on plain
     * English and deliberately route around this function — while chat and web
     * TTS still call it.
     *
     * ⛔ Raising the threshold to 2 was the obvious fix and is the wrong one.
     * `tally` sums TOTAL matches, so "I have no one and I have nothing" already
     * scores 2 — and "kem cho", a complete Gujarati greeting, scores 1. It
     * would trade false positives for false negatives on exactly the short
     * messages this product gets most.
     *
     * ⛔ Deleting the colliding words is also wrong: `have` means "now" in
     * Gujarati, `main` is "I" in Punjabi. They are real words.
     *
     * ✅ So compare the two signals instead. English has to be at least as
     * strong as the winning hint AND carry real weight — and `indicGrammar`
     * vetoes it outright, which is what keeps "mera dil bhari hai" from being
     * called English just because it is written in Latin letters.
     *
     * ⚠️ HONEST LIMIT: this does not rescue a sentence whose only English
     * marker is the colliding word itself — "My main concern is money" has no
     * other word in the English list and still reads as Punjabi. Narrower than
     * before, not gone.
     */
    const english = englishSignal(t);
    // ⚠️ STRICTLY greater, not >=. A tie must go to the Indic hint.
    //
    // With >= this regressed real code-mixed Gujarati: "mane work ma problem
    // che, really thodu stress" scored gu=2 (che, thodu) and English=2 (work,
    // really) and came out ENGLISH. The indicGrammar veto only carries Hindi
    // and Bengali markers, so gu/ta/te/kn/ml/or/pa have no protection — and
    // code-mixing is the normal register for exactly those speakers.
    //
    // English now has to actually WIN, not merely draw. Caught by running the
    // function on code-mixed sentences rather than reasoning about it.
    if (!english.vetoed && english.score >= 2 && english.score > best[1]) return "en";

    return best[1] >= 1 ? best[0] : "en";
}

/**
 * 🔴 #44 (27 Nov 2026): Roman Urdu and Arabizi, for the REPLY language only.
 *
 * Roman Urdu shares almost every word with Hinglish, so it is called Urdu only on markers
 * Hindi writers do not use (Pakistani spellings like "bohat"/"kyunke", ammi/abbu, inshallah…)
 * AND only when the text is already Hindustani — "Inshallah it will be fine" stays English.
 * Arabizi (Arabic in Latin letters, digits for sounds: 3=ع, 7=ح, 2=ء) needs two signals and
 * must beat the English signal — "web3", "b2b", "Ana is my friend" stay English.
 *
 * ⛔ Deliberately NOT inside detectLangFromRomanHints: that one also picks the TTS voice and
 * the Connect translation source — an Arabic voice reading Latin "ana ta3ban" would be worse.
 * The reply prompt mirrors the user's script, so "ar" here ⇒ a reply in Arabizi, not English.
 */
const ROMAN_URDU_MARKERS =
    /\b(bohat|bohot|kyunke|ammi|ammijaan|abbu|abbujaan|inshallah|insha allah|mashallah|masha allah|alhamdulillah|subhanallah|khuda|janab|mehrbani|meharbani)\b/gi;
const ARABIZI_WORDS =
    /\b(ana|enta|enti|inta|inti|habibi|habibti|yalla|yallah|shu|shou|ezzay|izzay|kifak|kifik|keefak|keefik|ma3|3ala|3and|3ndi|3andi|ma3lesh|ma3lish|msh|mish|la2|aywa|aiwa|tamam|kteer|ktir|ktiir|awi|2awi|mafi|mafeesh|wallah|walla|khalas|ya3ni|yani|7abibi|7elw|helw|za3lan|za3lana|ta3ban|ta3bana|7azeen|hazeen|mabsout|mabsoot|bdi|baddi|3ayez|3ayza|3awez|leh|lesh|leish|3arif|3arfa|moshkela|mushkila)\b/gi;
const ARABIZI_DIGIT_TOKEN = /\b[a-z]*[2379][a-z]+\b|\b[a-z]{2,}[2379]\b/gi;

export function detectRomanUrduOrArabizi(text: string, romanHint: string): "ur" | "ar" | null {
    if (!text || /[^\u0000-\u024F\s\p{P}\p{S}\d]/u.test(text)) return null; // Latin text only
    const english = englishSignal(text);
    const urdu = new Set((text.match(ROMAN_URDU_MARKERS) ?? []).map((w) => w.toLowerCase())).size;
    if (romanHint === "hi" && urdu >= 1) return "ur";
    if (romanHint === "en" && urdu >= 2 && !(english.score >= 2 && english.score > urdu)) return "ur";
    if (romanHint !== "en") return null;
    const words = new Set((text.match(ARABIZI_WORDS) ?? []).map((w) => w.toLowerCase())).size;
    const digits = (text.match(ARABIZI_DIGIT_TOKEN) ?? []).length;
    const score = words + digits;
    if (words >= 1 && score >= 2 && english.score < score) return "ar";
    return null;
}

/** Combined detection: script first, then Roman hints as fallback. */
function detectLangFromMessage(text: string): string {
    const scriptLang = detectLangFromScript(text);
    if (scriptLang !== "en") return scriptLang;
    const roman = detectLangFromRomanHints(text);
    const romanOrOther = detectRomanUrduOrArabizi(text, roman) ?? roman;
    if (romanOrOther !== "en") return romanOrOther;
    // 18 Dec 2026 (22-language test): Spanish/French/Portuguese/Indonesian/German typed on Auto were
    // sent as "en" and answered in English — see replyLatinLang.ts. Cautious: null keeps "en".
    return detectReplyLatinLang(text) ?? "en";
}

/** Detects explicit language-switch intent in a message.
 *  Only fires when a clear switch verb is present alongside a language name —
 *  bare language mentions ("I love Arabic poetry") will NOT match.
 *  Returns the ISO code if found, otherwise null. */
function detectExplicitLangRequest(text: string): string | null {
    if (!text) return null;
    const t = text.toLowerCase().trim();

    // Intent verbs that signal the user wants to switch language
    const intentVerb = /\b(speak|talk|reply|write|respond|use|switch|change|try|chat|communicate|answer|converse)\b/;
    // Preposition patterns: "in X", "to X", "using X", "with X"
    const prep = /\b(in|to|using|with|into)\b/;
    // Combined: verb ... lang  OR  (in|to) ... lang
    const hasIntent = intentVerb.test(t) || prep.test(t);

    // Language name → ISO code. Each entry is [regex-pattern, iso-code].
    // Patterns use word boundaries to avoid partial matches.
    const langPatterns: [RegExp, string][] = [
        [/\benglish\b/,    "en"],
        [/\bhindi\b/,      "hi"],
        [/\bbengali\b|\bbangla\b/, "bn"],
        [/\bmarathi\b/,    "mr"],
        [/\btamil\b/,      "ta"],
        [/\btelugu\b/,     "te"],
        [/\bgujarati\b/,   "gu"],
        [/\bkannada\b/,    "kn"],
        [/\bmalayalam\b/,  "ml"],
        [/\bpunjabi\b/,    "pa"],
        [/\bodia\b|\boriya\b/, "or"],
        [/\barabic\b/,     "ar"],
        [/\burdu\b/,       "ur"],
        [/\brussian\b/,    "ru"],
        [/\bchinese\b|\bmandarin\b/, "zh"],
        [/\bjapanese\b/,   "ja"],
        [/\bspanish\b/,    "es"],
        [/\bfrench\b/,     "fr"],
        [/\bgerman\b/,     "de"],
        [/\bportuguese\b/, "pt"],
        [/\bindonesian\b/, "id"],
        [/\bhebrew\b/,     "he"],
    ];

    if (!hasIntent) return null;

    for (const [pattern, code] of langPatterns) {
        if (pattern.test(t)) return code;
    }
    return null;
}

/**
 * Below this, a salvaged fragment is not worth showing — fall through to the
 * template instead.
 *
 * ⚠️ 8, AND THE NUMBER IS MEASURED, NOT GUESSED. A character floor is
 * inherently biased against native scripts, because they say the same thing in
 * far fewer characters. Measured on real short replies:
 *
 *     "আমি আছি।"               8   ← a complete Bengali reply
 *     "I hear you."           11
 *     "मैं यहीं हूँ।"            13
 *     "Naan irukken."         13
 *     "Ami achi tomar sathe." 21
 *     "Hi." / "Ok."            3   ← the fragments worth rejecting
 *
 * 🔑 My first attempt used 25. That looked conservative and would have thrown
 * away EVERY one of the native-script replies above — a reply-quality fix that
 * silently did nothing for the languages it most needed to serve. The test
 * caught it.
 */
const MIN_SALVAGEABLE_REPLY_CHARS = 8;

/**
 * Cuts text back to its last COMPLETE sentence.
 *
 * ⚠️ Includes `।` (Devanagari danda) and the full-width CJK stops — without
 * them Hindi, Bengali, Marathi, Chinese and Japanese replies would never find
 * a boundary, and a feature meant to protect reply quality would silently do
 * nothing for exactly the languages this product serves most.
 */
/**
 * #235 (owner, 10 Dec 2026): one count-only line when a website reply falls back
 * to the template — platform + reason, nothing else (see /api/reply-fallback).
 * Fire-and-forget: never awaited, never allowed to touch the reply.
 */
function reportReplyFallback(reason: "quota" | "timeout" | "unreachable" | "stall" | "server"): void {
    try {
        if (typeof window === "undefined") return;
        void fetch("/api/reply-fallback", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                platform: "web",
                reason,
                connectivity: navigator.onLine === false ? "offline" : "online",
                offlineKind: navigator.onLine === false ? "no_connection" : "none",
            }),
            keepalive: true,
        }).catch(() => {});
    } catch { /* counting must never touch the reply */ }
}

function trimToLastSentence(text: string): string {
  const t = text.trim();
  if (!t) return "";
  let cut = -1;
  for (const ch of [".", "!", "?", "\u0964", "\u3002", "\uFF01", "\uFF1F"]) {
    cut = Math.max(cut, t.lastIndexOf(ch));
  }
  // No terminator at all — a single unfinished clause. Not worth salvaging.
  if (cut < 0) return "";
  return t.slice(0, cut + 1).trim();
}

export async function respondRemote(input: {
    message: string;
    context?: unknown;
    onChunk?: (partial: string) => void;
}): Promise<ImotaraResponse> {
    // #361: one ID for this message, sent to chat-reply AND the /api/respond fallback (charged once).
    const messageId = newMessageId();
    const qa =
        typeof window !== "undefined" &&
        window.localStorage.getItem("imotaraQa") === "1";

    const ctx =
        input.context && typeof input.context === "object" && !Array.isArray(input.context)
            ? (input.context as Record<string, unknown>)
            : {};

    // Build conversation history for the AI path
    const rawRecent = Array.isArray(ctx.recentMessages)
        ? (ctx.recentMessages as { role: string; content: string }[])
        : [];

    // Ensure current user message is at the end (avoid duplicating if already present)
    const lastMsg = rawRecent[rawRecent.length - 1];
    const messages =
        lastMsg?.role === "user" && lastMsg?.content?.trim() === input.message.trim()
            ? rawRecent
            : [...rawRecent, { role: "user", content: input.message }];

    // Map companion relationship → tone for /api/chat-reply
    const toneCtx = ctx.toneContext as {
        companion?: { relationship?: string; ageRange?: string; name?: string; gender?: string };
        user?: { ageRange?: string; gender?: string; responseStyle?: string };
    } | undefined;
    const relationship = toneCtx?.companion?.relationship;
    const toneMap: Record<string, "close_friend" | "calm_companion" | "coach" | "mentor"> = {
        mentor: "mentor",
        coach: "coach",
        friend: "close_friend",
        partner_like: "close_friend",
        sibling: "close_friend",
        junior_buddy: "close_friend",
        elder: "calm_companion",
        parent_like: "calm_companion",
    };
    const tone = relationship ? (toneMap[relationship] ?? undefined) : undefined;

    // ── AI path: try /api/chat-reply (OpenAI) first ──────────────────────────
    // Lang priority: explicit switch request > profile preference > detection > "en"
    //
    // A REAL preference still outranks detection: someone who deliberately set
    // Bengali gets Bengali even when they write a line of English. What must
    // NOT outrank detection is the DEFAULT — preferredLang defaulted to "en"
    // and was persisted for everybody, so for any user who never opened the
    // picker the profile said "en", detection never ran, and writing in
    // Bengali got an English reply. Verified on a device 2026-09-11.
    //
    // "auto" and a missing value both mean "not stated" and fall through to
    // detection. Mirrors statedPreference() in the mobile aiClient.
    // Explicit mid-conversation overrides (e.g. "reply in Hindi") still take top priority.
    const explicitLang = detectExplicitLangRequest(input.message);
    const detectedLang = detectLangFromMessage(input.message);
    // Read profile language from whichever key is present:
    // · runRespondWithConsent sets ctx.preferredLanguage (full word)
    // · some direct callers use ctx.preferredLang (abbreviated)
    // · toneContext is the full profile — fallback for any path
    const profileLang: string | undefined = (() => {
        const c = ctx as Record<string, unknown>;
        if (typeof c.preferredLanguage === "string") return c.preferredLanguage;
        if (typeof c.preferredLang === "string") return c.preferredLang;
        const tc = c.toneContext as { user?: { preferredLang?: string } } | undefined;
        return tc?.user?.preferredLang ?? undefined;
    })();
    const statedLang = statedPreference(profileLang);
    const lang = explicitLang || statedLang || (detectedLang !== "en" ? detectedLang : "en");

    // Gender: read from toneContext if provided
    const ctxTone = ctx.toneContext as { user?: { gender?: string }; companion?: { gender?: string } } | undefined;
    const userGender = ctxTone?.user?.gender;
    const companionGender = ctxTone?.companion?.gender;

    const companionName = toneCtx?.companion?.name?.trim() || undefined;
    const responseStyle = toneCtx?.user?.responseStyle || undefined;
    const olderContext = typeof (ctx as Record<string, unknown>).olderContext === "string"
        ? (ctx as Record<string, unknown>).olderContext as string
        : undefined;
    const crossThreadContext = typeof (ctx as Record<string, unknown>).crossThreadContext === "string"
        ? (ctx as Record<string, unknown>).crossThreadContext as string
        : undefined;

    // The person's local clock — so a reply never calls 3:50 at night "a quiet afternoon" (owner, 29 Nov 2026).
    const nowLocal = new Date();
    const chatReplyBody = JSON.stringify({
        messageId, // #361: the same ID goes to the /api/respond fallback below
        messages,
        lang,
        clientLocalHour: nowLocal.getHours(),
        clientLocalMinute: nowLocal.getMinutes(),
        ...(tone ? { tone } : {}),
        ...(toneCtx?.user?.ageRange ? { userAge: toneCtx.user.ageRange } : {}),
        ...(toneCtx?.companion?.ageRange ? { companionAge: toneCtx.companion.ageRange } : {}),
        ...(companionName ? { companionName } : {}),
        ...(responseStyle ? { responseStyle } : {}),
        ...(olderContext ? { olderContext } : {}),
        ...(crossThreadContext ? { crossThreadContext } : {}),
        ...(typeof ctx.emotionMemory === "string" && ctx.emotionMemory ? { emotionMemory: ctx.emotionMemory } : {}),
        ...(userGender && userGender !== "prefer_not" && userGender !== "other" ? { userGender } : {}),
        ...(companionGender && companionGender !== "prefer_not" && companionGender !== "other" ? { companionGender } : {}),
        // #229 (5 Dec 2026): only for a message from the mic / hands-free (page.tsx counts them).
        ...(ctx.spoken === true && typeof ctx.spokenTurn === "number" && Number.isInteger(ctx.spokenTurn) && ctx.spokenTurn > 0
            ? { spoken: true, spokenTurn: ctx.spokenTurn }
            : {}),
        // #17 (26 Nov 2026): the reply may name Imotara Connect only when this person can see it.
        connectVisible: readShowConnect(),
    });

    // Read API timeout preference (default 20s — matches mobile default)
    const _timeoutRaw = typeof window !== "undefined" ? parseInt(window.localStorage.getItem("imotara.api.timeout.v1") ?? "20", 10) : 20;
    const apiTimeoutMs = isFinite(_timeoutRaw) && _timeoutRaw > 0 ? _timeoutRaw * 1000 : 20_000;

    // Hoisted: the template fallback below sends it too, so a guest past the 20 sees the same limit card.
    let guestToken: string | null = null;
    // 🔴 Hoisted out of the try so the catch can SEE what already arrived.
    // A stall after most of a good reply used to throw it away and start again
    // against the template engine — and the person had already WATCHED those
    // tokens render. (U9 of the 2026-10-09 audit.)
    let fullText = "";
    // #235: why the cloud reply did not come, for the count-only line below.
    let fallbackReason: "quota" | "timeout" | "unreachable" | "stall" | "server" = "server";
    // 🔴 #235 (owner, 10 Dec 2026): this was `AbortSignal.timeout(apiTimeoutMs)`
    // on the fetch, which also covers READING the body — so on a slow line a
    // reply still arriving word by word was cut at 20s. The window is now
    // "nothing arrived": until the response starts (this timer), then between
    // chunks (the stall guard below, same length). A dead line still fails in
    // apiTimeoutMs, exactly as before; a 60s cap stops an endless trickle.
    const streamCtrl = new AbortController();
    const connectTimer = setTimeout(() => streamCtrl.abort(new DOMException("timeout", "TimeoutError")), apiTimeoutMs);
    const hardCapTimer = setTimeout(() => streamCtrl.abort(new DOMException("timeout", "TimeoutError")), Math.max(apiTimeoutMs, 60_000));
    try {
        // ── Streaming path (web) ────────────────────────────────────────────────
        // 🔑 A signed-out visitor's reply is recorded and counted like the phone's ⇒ guestChatIdentity.
        guestToken = await guestChatToken();
        const aiRes = await fetch("/api/chat-reply?stream=1", {
            method: "POST",
            // Tell the server how long we will actually wait, so it can size
            // its own budget to fit. See planBudget() in aiClient.ts — the
            // server used to ASSUME this and the assumption went stale.
            headers: {
                "Content-Type": "application/json",
                "x-imotara-client-timeout-ms": String(apiTimeoutMs),
                ...(guestToken ? { "x-imotara-guest-token": guestToken } : {}),
            },
            body: chatReplyBody,
            signal: streamCtrl.signal,
        });
        clearTimeout(connectTimer); // the server answered — from here the stall guard decides

        // #199 (28 Nov 2026): a goodbye reply is not streamed — the server answers with JSON. This
        // reader only understood the stream, so every goodbye on the website fell through to the
        // template fallback ("Mm. I'm here with you."). Read the JSON reply as the reply.
        const isJsonReply = (aiRes.headers.get("content-type") ?? "").includes("application/json");
        if (aiRes.ok && isJsonReply) {
            try {
                const data = (await aiRes.json()) as { text?: unknown; meta?: { from?: string } };
                const jsonText = typeof data?.text === "string" ? data.text.trim() : "";
                if (data?.meta?.from === "quota_exceeded") fallbackReason = "quota";
                if (jsonText && data?.meta?.from !== "quota_exceeded" && !isBadPlaceholderText(jsonText)) {
                    input.onChunk?.(jsonText);
                    return {
                        message: jsonText,
                        followUp: "",
                        meta: { styleContract: "1.0", blueprint: "1.0", analysisSource: "cloud" } as any,
                    };
                }
            } catch { /* unreadable ⇒ fall through to the template, as before */ }
        } else if (aiRes.ok && aiRes.body) {
            const reader = aiRes.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";
            let done = false;

            while (!done) {
                // Per-chunk stall guard: if no data arrives mid-stream, cancel and fall through.
                // #235: same length as the API timeout setting (20s by default, as before).
                let stallTimer: ReturnType<typeof setTimeout> | null = null;
                let chunk: ReadableStreamReadResult<Uint8Array<ArrayBufferLike>>;
                try {
                    chunk = await Promise.race([
                        reader.read(),
                        new Promise<never>((_, reject) => {
                            stallTimer = setTimeout(() => reject(new Error("stream_stall")), apiTimeoutMs);
                        }),
                    ]);
                } catch (stallErr) {
                    reader.cancel().catch(() => {});
                    throw stallErr;
                } finally {
                    if (stallTimer !== null) clearTimeout(stallTimer);
                }
                const { done: streamDone, value } = chunk;
                if (streamDone) break;

                buffer += decoder.decode(value, { stream: true });
                const parts = buffer.split("\n\n");
                buffer = parts.pop() ?? "";

                for (const part of parts) {
                    const line = part.trim();
                    if (!line.startsWith("data: ")) continue;
                    const data = line.slice(6).trim();
                    if (data === "[DONE]") { done = true; break; }
                    try {
                        const { t, replace } = JSON.parse(data) as { t?: string; replace?: string };
                        if (t) {
                            fullText += t;
                            input.onChunk?.(fullText);
                        }
                        // #17 B (26 Nov 2026): the server cut a reply at the length limit and
                        // sends the same reply ending on its last full sentence — show that instead.
                        if (typeof replace === "string" && replace.trim()) {
                            fullText = replace;
                            input.onChunk?.(fullText);
                        }
                    } catch { /* skip malformed chunk */ }
                }
            }

            // P2-20 (code_review_audit_2026_08_14): the non-streaming JSON path
            // (chat-reply/route.ts) has always rejected known-bad placeholder
            // strings and fallen back gracefully — streaming had no equivalent
            // check at all, even though it's the PRIMARY path. Same detector,
            // shared with the server (badPlaceholderText.ts), applied here to
            // the fully-accumulated text once streaming completes. Known
            // limitation: onChunk above already rendered tokens live as they
            // arrived, so a caught placeholder was still visible transiently —
            // this fixes what gets returned/stored/remembered as the reply,
            // not the brief on-screen flash, which streaming's whole
            // progressive-render design makes unavoidable to prevent outright.
            if (fullText.trim() && !isBadPlaceholderText(fullText)) {
                return {
                    message: fullText,
                    followUp: "",
                    meta: {
                        styleContract: "1.0",
                        blueprint: "1.0",
                        analysisSource: "cloud",
                    } as any,
                };
            }
        }
    } catch (err) {
        const errName = String((err as { name?: string } | null)?.name ?? "");
        const errMsg = String((err as { message?: string } | null)?.message ?? "");
        fallbackReason = errMsg === "stream_stall" ? "stall"
            : errName === "TimeoutError" || errName === "AbortError" ? "timeout"
            : errName === "TypeError" ? "unreachable"
            : "server";
        // ⛔ This was an EMPTY catch — no log in any environment. A stalled or
        // failed stream silently became a template reply and nothing recorded
        // that it had happened.
        console.warn(
            `[imotara][respondRemote] streaming failed after ${fullText.length} chars:`,
            String((err as { message?: string } | null)?.message ?? err),
        );

        // 🔑 KEEP A REAL PARTIAL REPLY RATHER THAN REPLACING IT WITH A TEMPLATE.
        //
        // onChunk already rendered these tokens, so the person has READ them.
        // Discarding them to show a canned line is worse twice over: it is
        // lower quality, and it visibly rewrites what they were just reading.
        //
        // ⚠️ Trimmed to the last complete sentence, so what survives is a
        // finished thought rather than a line cut mid-word. If that leaves too
        // little to be worth keeping, fall through to the template as before.
        const salvaged = trimToLastSentence(fullText);
        if (salvaged.length >= MIN_SALVAGEABLE_REPLY_CHARS && !isBadPlaceholderText(salvaged)) {
            console.warn(`[imotara][respondRemote] salvaged ${salvaged.length} chars of the streamed reply`);
            return {
                message: salvaged,
                followUp: "",
                meta: { styleContract: "1.0", blueprint: "1.0", analysisSource: "cloud" } as any,
            };
        }
    } finally {
        clearTimeout(connectTimer);
        clearTimeout(hardCapTimer);
    }

    // #235: one count-only line (platform + reason; no words, no id) so we can
    // see how often the template is reached and why. Never awaited.
    reportReplyFallback(fallbackReason);

    // ── Template fallback: /api/respond (runImotara, works offline) ───────────
    const res = await fetch("/api/respond", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            ...(qa ? { "x-imotara-qa": "1" } : {}),
            ...(guestToken ? { "x-imotara-guest-token": guestToken } : {}),
        },
        body: JSON.stringify({
            message: input.message,
            context: input.context,
            messageId, // #361: never charged twice for one message
        }),
        signal: AbortSignal.timeout(apiTimeoutMs),
    });

    if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(
            `[imotara] /api/respond failed: ${res.status} ${res.statusText} ${text}`
        );
    }

    try {
        return (await res.json()) as ImotaraResponse;
    } catch {
        throw new Error("[imotara] /api/respond returned non-JSON 200 response");
    }
}
