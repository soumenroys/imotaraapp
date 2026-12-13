// src/lib/azure-tts/voices.ts
// Azure Neural TTS voice names for all 22 Imotara languages.
// Nonbinary / other / prefer_not fall back to the neutral (female) voice.

export type AzureGender = "male" | "female" | "neutral";

export interface AzureVoiceSet {
    male:    string;
    female:  string;
    neutral: string; // used for nonbinary / other / prefer_not
}

// 2026-08-14: 8 languages upgraded to Azure's "MAI-Voice-2" NeuralHD
// generation (verified live against the voices-list endpoint, all 4 Azure
// regions Imotara routes to) — same locale/accent as before for every
// language except Spanish (es-ES → es-MX, see EMOTION_STYLE_MAP comment),
// but a genuinely different voice identity: these voices carry a real
// 10-18-item named-emotion StyleList, replacing voices that had 0-3 styles
// (or none at all). NeuralHD is priced higher than standard Neural — an
// accepted tradeoff for real emotion coverage across most-used languages.
// The other 14 languages are unchanged; see PROSODY_FALLBACK_LANGS below for
// why 13 of them can't get named styles at all (Azure has none for any
// regional variant of those languages, checked exhaustively).
/**
 * 🎙️ HD VOICES (owner, 13 Dec 2026: "the reading sounds metallic / artificial, not like Claude or GPT").
 *
 * Azure's "DragonHD" voices are generative and context-aware: they choose the intonation from what the
 * sentence MEANS, where the standard Neural voices read every sentence with the same rhythm (measured:
 * the same ~1 s stop after every sentence, 960/960/970 ms). Owner picked Aarti by ear (blind set of 7)
 * and OK'd Arjun as the male voice. Both are Indian personas that also speak these languages.
 *
 * ✅ WHY ONLY bn hi ta te kn — measured 13 Dec, 9 sentence types (short, question, steps, time, crisis
 *    number, English words, long, happy, name/place) × current vs HD × repeats, read back by Azure
 *    speech-to-text: same-or-better on all 9 in these five, no word added or dropped in 36 readings each.
 * ⛔ ur: Aarti spoke NONSENSE after the sentence (2 of 2 short runs). ⛔ ml: Arjun dropped words.
 * ⛔ mr gu pa or: Azure has no HD voice that speaks them. ar he es ru: Indian accent is wrong there.
 *    Do not add a language here without re-running that suite for it.
 *
 * A multilingual voice must be told the language: see isMultilingualHdVoice + the <lang> wrapper in
 * /api/tts. Emotion styles are silently ignored by these voices (they pick the tone themselves), so the
 * route sends none; speed (prosody rate) and volume ARE honoured (measured, despite Azure's doc table).
 */
const HD_AARTI = "en-IN-Aarti:DragonHDLatestNeural";
const HD_ARJUN = "en-IN-Arjun:DragonHDLatestNeural";

/** True for Azure's generative multilingual HD voices (need <lang xml:lang>, no styles, length guard). */
export function isMultilingualHdVoice(voice: string): boolean {
    return /:DragonHD/i.test(voice);
}

export const AZURE_VOICES: Record<string, AzureVoiceSet> = {
    en: { male: "en-US-Ethan:MAI-Voice-2",  female: "en-US-Olivia:MAI-Voice-2",  neutral: "en-US-Olivia:MAI-Voice-2"  },
    hi: { male: HD_ARJUN,  female: HD_AARTI,   neutral: HD_AARTI   },
    mr: { male: "mr-IN-ManoharNeural",  female: "mr-IN-AarohiNeural",      neutral: "mr-IN-AarohiNeural"      },
    bn: { male: HD_ARJUN,  female: HD_AARTI,   neutral: HD_AARTI   },
    ta: { male: HD_ARJUN,  female: HD_AARTI,   neutral: HD_AARTI   },
    te: { male: HD_ARJUN,  female: HD_AARTI,   neutral: HD_AARTI   },
    gu: { male: "gu-IN-NiranjanNeural", female: "gu-IN-DhwaniNeural",      neutral: "gu-IN-DhwaniNeural"      },
    pa: { male: "pa-IN-OjasNeural",     female: "pa-IN-VaaniNeural",       neutral: "pa-IN-VaaniNeural"       },
    kn: { male: HD_ARJUN,  female: HD_AARTI,   neutral: HD_AARTI   },
    ml: { male: "ml-IN-MidhunNeural",   female: "ml-IN-SobhanaNeural",     neutral: "ml-IN-SobhanaNeural"     },
    or: { male: "or-IN-SukantNeural",   female: "or-IN-SubhasiniNeural",   neutral: "or-IN-SubhasiniNeural"   },
    ur: { male: "ur-PK-AsadNeural",     female: "ur-PK-UzmaNeural",        neutral: "ur-PK-UzmaNeural"        },
    zh: { male: "zh-CN-Bo:MAI-Voice-2",     female: "zh-CN-Mei:MAI-Voice-2",     neutral: "zh-CN-Mei:MAI-Voice-2"     },
    es: { male: "es-MX-Alejo:MAI-Voice-2",  female: "es-MX-Valeria:MAI-Voice-2", neutral: "es-MX-Valeria:MAI-Voice-2" },
    ar: { male: "ar-SA-HamedNeural",    female: "ar-SA-ZariyahNeural",     neutral: "ar-SA-ZariyahNeural"     },
    fr: { male: "fr-FR-Marc:MAI-Voice-2",   female: "fr-FR-Soleil:MAI-Voice-2",  neutral: "fr-FR-Soleil:MAI-Voice-2"  },
    pt: { male: "pt-BR-Caio:MAI-Voice-2",   female: "pt-BR-Luana:MAI-Voice-2",   neutral: "pt-BR-Luana:MAI-Voice-2"   },
    ru: { male: "ru-RU-Lev:MAI-Voice-2",    female: "ru-RU-Masha:MAI-Voice-2",   neutral: "ru-RU-Masha:MAI-Voice-2"   },
    id: { male: "id-ID-ArdiNeural",     female: "id-ID-GadisNeural",       neutral: "id-ID-GadisNeural"       },
    he: { male: "he-IL-AvriNeural",     female: "he-IL-HilaNeural",        neutral: "he-IL-HilaNeural"        },
    de: { male: "de-DE-Klaus:MAI-Voice-2",  female: "de-DE-Mia:MAI-Voice-2",     neutral: "de-DE-Mia:MAI-Voice-2"     },
    ja: { male: "ja-JP-KeitaNeural",    female: "ja-JP-NanamiNeural",      neutral: "ja-JP-NanamiNeural"      },
};

/** Resolve a user gender preference to an Azure voice name for a given language. */
export function resolveVoice(lang: string, gender: string | undefined): string {
    const voices = AZURE_VOICES[lang] ?? AZURE_VOICES["en"];
    if (gender === "male")   return voices.male;
    if (gender === "female") return voices.female;
    return voices.neutral;
}

// ── Expressive speaking styles ────────────────────────────────────────────────
// Two mechanisms, chosen per language by what Azure actually offers — checked
// exhaustively 2026-08-14 against the live voices-list endpoint (StyleList
// field), across every regional sub-locale Azure has for each language, not
// just the one Imotara assigns:
//
//   1. Named <mstts:express-as> styles, for the 9 languages below whose
//      assigned voice has a real StyleList — en/hi/zh/fr/pt/de/es via the
//      MAI-Voice-2 upgrade (AZURE_VOICES above), ru likewise, ja on its
//      existing (unupgraded — no MAI-Voice-2 exists for Japanese) voice.
//   2. A conservative <prosody> rate/pitch fallback (resolveProsody below),
//      for the 13 languages where NO Azure voice — in any regional variant —
//      supports named styles at all: mr, bn, ta, te, gu, pa, kn, ml, or, ur,
//      ar, id, he. This isn't a style substitute, just a small, deliberately
//      subtle emotional inflection where a real style genuinely doesn't exist.
//
// `emotion` is the USER's detected emotional state (the canonical 8-value
// vocabulary from src/types/history.ts, passed as a plain string over the
// wire — this module stays platform/type-agnostic so mobile can send the
// same values without sharing that type), not a style for Imotara's own
// reply — deliberately not 1:1: a user's anger/fear/disgust should make
// Imotara sound calm and steady, not angry or afraid back at them. Both
// mechanisms below follow that same rule.
//
// No emotion signal (manual "read aloud" taps don't pass one) → no style,
// no prosody wrapper, plain default delivery. Earlier versions of this file
// glued a fixed default style onto every message in a styled language
// regardless of content (e.g. Jenny's "friendly" always-on) — retired here:
// a style that never varies isn't actually emotion-aware, it's just voice
// character, and forcing one onto messages with no detected emotion was
// never validated as sounding better than the voice's own plain delivery.
export type CanonicalEmotion =
    | "joy" | "sadness" | "anger" | "fear" | "disgust" | "surprise" | "gratitude" | "neutral";

// Shared by every MAI-Voice-2-upgraded language except Russian — all of
// en/hi/zh/fr/pt/de/es were deliberately paired to identical male/female
// 18-style StyleLists (picking the specific MAI-Voice-2 voice names in
// AZURE_VOICES above with that in mind), so one shared map covers all 7:
// angry/confused/determined/disgusted/embarrassed/excited/fearful/happy/
// hopeful/jealous/joyful/regretful/relieved/sad/shouting/softvoice/
// surprised/whispering. "softvoice" is used for anger/fear/disgust — a
// calm, gentle register, not a mirrored negative one; "relieved" for
// gratitude reads as warm appreciation without overclaiming "excited".
const RICH18_EMOTION_STYLE: Partial<Record<CanonicalEmotion, string>> = {
    joy: "happy", sadness: "sad", anger: "softvoice", fear: "softvoice",
    disgust: "softvoice", surprise: "surprised", gratitude: "relieved",
};

// Russian's MAI-Voice-2 pair (Lev/Masha) has a different, smaller StyleList:
// adventurous/caringempathy/curious/encouraging/excited/friendlycheerful/
// nostalgic/reflective/saddisappointed/serious. "caringempathy" covers
// anger/fear/disgust — arguably an even better calming match than the
// 18-style set's "softvoice".
const RU_EMOTION_STYLE: Partial<Record<CanonicalEmotion, string>> = {
    joy: "friendlycheerful", sadness: "saddisappointed", anger: "caringempathy",
    fear: "caringempathy", disgust: "caringempathy", surprise: "excited",
    gratitude: "encouraging",
};

// Japanese keeps its existing (unupgraded) voice — Nanami's only genuinely
// emotional style is "cheerful"; the other two ("chat"/"customerservice")
// are conversational modes, not emotions, so they're not mapped here.
// Negative emotions get no style override (no matching option exists) and
// fall through to plain delivery, which is more honest than forcing a
// mismatched style.
const JA_EMOTION_STYLE: Partial<Record<CanonicalEmotion, string>> = {
    joy: "cheerful", gratitude: "cheerful", surprise: "cheerful",
};

const EMOTION_STYLE_MAP: Record<string, Partial<Record<CanonicalEmotion, string>>> = {
    en: RICH18_EMOTION_STYLE, hi: RICH18_EMOTION_STYLE, zh: RICH18_EMOTION_STYLE,
    fr: RICH18_EMOTION_STYLE, pt: RICH18_EMOTION_STYLE, de: RICH18_EMOTION_STYLE,
    es: RICH18_EMOTION_STYLE, ru: RU_EMOTION_STYLE, ja: JA_EMOTION_STYLE,
};

/** Return the named emotional style for a voice, or undefined if this language
 *  has no real Azure style support (use resolveProsody instead) or no emotion
 *  was detected. `gender` is consulted only for Japanese — every OTHER
 *  EMOTION_STYLE_MAP language's male/female voice pair was deliberately
 *  chosen to share the same StyleList, but Japanese kept its pre-existing,
 *  non-upgraded voices, and those two have asymmetric real support: Nanami
 *  (female) has "cheerful", Keita (male) has zero styles at all (confirmed
 *  2026-08-13). Requesting "cheerful" for Keita anyway is exactly the class
 *  of silent no-op Azure bug 2.1f already found and fixed once — caught
 *  again here via the live 22x2x9 sweep (all 7 emotions came back
 *  byte-identical to plain for ja/male, unlike every other style language,
 *  which is what a genuinely-ignored style parameter looks like empirically;
 *  a pure-function unit test alone can't catch this since it only checks
 *  code against its own assumptions, not Azure's real per-voice catalog). */
export function resolveStyle(lang: string, gender: string | undefined, emotion?: string): string | undefined {
    if (!emotion) return undefined;
    if (lang === "ja" && gender === "male") return undefined;
    const map = EMOTION_STYLE_MAP[lang];
    if (!map) return undefined;
    return map[emotion.toLowerCase() as CanonicalEmotion];
}

// Languages with zero named-style voices anywhere in Azure's catalog for
// that language (checked exhaustively across every regional sub-locale, not
// just Imotara's assigned voice) — these get the <prosody> fallback below
// instead of a named style, since no real style option exists to reach for.
const PROSODY_FALLBACK_LANGS = new Set([
    "mr", "bn", "ta", "te", "gu", "pa", "kn", "ml", "or", "ur", "ar", "id", "he",
]);

/**
 * Small, deliberately conservative rate/pitch adjustment for languages with
 * no named-style voice available at all. Azure's neural voices already
 * sound natural at their default prosody; large swings read as artificial,
 * which is exactly what went wrong with this file's earlier blanket
 * -8%/+1% wrapper (removed 2026-08-13, see route.ts's history) — these
 * values are far smaller and, unlike that wrapper, only ever apply when a
 * real emotion was actually detected, never unconditionally. Same
 * calm-not-mirrored philosophy as resolveStyle: sadness/anger/fear/disgust
 * all get the same gentle slow-down, not a distinct "sound angry" register.
 *
 * Also covers ja/male (Keita) as a one-off case, alongside the 13 languages
 * with zero style support anywhere — Keita has real style capability in
 * neither vocabulary sense (see resolveStyle's Japanese carve-out above), so
 * without this it would get zero emotional inflection at all while Nanami
 * (ja/female) gets a real style. `gender` is otherwise unused: every
 * PROSODY_FALLBACK_LANGS entry has no style-capable voice for either gender.
 */
export function resolveProsody(lang: string, gender: string | undefined, emotion?: string): { rate: string; pitch: string } | undefined {
    if (!emotion) return undefined;
    const isProsodyLang = PROSODY_FALLBACK_LANGS.has(lang) || (lang === "ja" && gender === "male");
    if (!isProsodyLang) return undefined;
    const e = emotion.toLowerCase();
    if (e === "sadness" || e === "anger" || e === "fear" || e === "disgust") {
        return { rate: "-6%", pitch: "-2%" };
    }
    if (e === "joy" || e === "gratitude" || e === "surprise") {
        return { rate: "+5%", pitch: "+3%" };
    }
    return undefined; // neutral or unrecognized — plain delivery
}

/** BCP-47 locale for each language — used in SSML xml:lang attribute. */
export const AZURE_LOCALE: Record<string, string> = {
    en: "en-US", hi: "hi-IN", mr: "mr-IN", bn: "bn-IN",
    ta: "ta-IN", te: "te-IN", gu: "gu-IN", pa: "pa-IN",
    kn: "kn-IN", ml: "ml-IN", or: "or-IN", ur: "ur-PK",
    zh: "zh-CN", es: "es-MX", ar: "ar-SA", fr: "fr-FR",
    pt: "pt-BR", ru: "ru-RU", id: "id-ID", he: "he-IL",
    de: "de-DE", ja: "ja-JP",
};

/**
 * 🔊 LOUDNESS LIFT (owner, 29 Nov 2026 — "some replies sounded very faint, some were clear").
 *
 * Measured, not guessed: every voice × delivery (plain / each emotion style), synthesized from three real
 * reply excerpts per language exactly as /api/tts builds them, then EBU R128 integrated loudness.
 * Range before: −25.0 to −17.1 LUFS (median −20.5) — e.g. Hindi plain −17.5 but Hindi "sad" −20.7,
 * Kannada −22.9, English male "sad" −25.0. That spread is what was heard as faint vs clear.
 *
 * ⛔ LIFT ONLY, never lower: entries below −20 LUFS are raised toward −20, capped so the measured true
 *    peak keeps 1.5 dB headroom (standard Neural voices, stable) or 3 dB (MAI-Voice-2 voices — generative,
 *    every rendition differs; a 1 dB cap let one clip reach +0.3 dBTP). Everything else is untouched.
 * ⛔ Re-measure before changing a voice name here — the key is the exact voice + style.
 * Key: `${voice}|${style ?? "plain"}` → SSML <prosody volume>.
 */
export const TTS_LOUDNESS_LIFT: Readonly<Record<string, string>> = {
    "en-IN-Arjun:DragonHDLatestNeural|plain": "+6%", // 13 Dec 2026: −20.5 LUFS (Aarti −18.1, no lift)
    "ar-SA-HamedNeural|plain": "+15%",
    "ar-SA-ZariyahNeural|plain": "+16%",
    "bn-IN-BashkarNeural|plain": "+25%",
    "bn-IN-TanishaaNeural|plain": "+21%",
    "de-DE-Mia:MAI-Voice-2|softvoice": "+14%",
    "en-US-Olivia:MAI-Voice-2|softvoice": "+21%",
    "fr-FR-Marc:MAI-Voice-2|plain": "+23%",
    "fr-FR-Soleil:MAI-Voice-2|plain": "+40%",
    "he-IL-HilaNeural|plain": "+15%",
    "hi-IN-Kavya:MAI-Voice-2|softvoice": "+14%",
    "kn-IN-GaganNeural|plain": "+25%",
    "kn-IN-SapnaNeural|plain": "+39%",
    "ml-IN-MidhunNeural|plain": "+44%",
    "ml-IN-SobhanaNeural|plain": "+19%",
    "ru-RU-Masha:MAI-Voice-2|excited": "+36%",
    "ru-RU-Masha:MAI-Voice-2|saddisappointed": "+10%",
    "ta-IN-ValluvarNeural|plain": "+35%",
    "te-IN-ShrutiNeural|plain": "+14%",
    "ur-PK-AsadNeural|plain": "+36%",
    "ur-PK-UzmaNeural|plain": "+32%",
};

export function loudnessLift(voice: string, style?: string): string | undefined {
    return TTS_LOUDNESS_LIFT[`${voice}|${style ?? "plain"}`];
}

/**
 * Option A (owner, 13 Dec 2026): the person's chosen voice speed, made by AZURE, not by stretching
 * the finished audio on the device.
 *
 * Both clients used to fetch audio at the voice's natural pace and then slow it to 0.95× (the
 * default) with pitch correction — iOS's time-domain stretch, Android Media3, the browser's
 * playbackRate. Time-stretching speech is what makes it warble ("metallic", owner 13 Dec). Asking
 * Azure for the pace keeps the voice natural at any speed.
 *
 * `speed` is the client's multiplier (0.95 = 5% slower). Returns the SSML percentage, or undefined
 * when it is absent, invalid or 1.0 — so OLD apps, which never send it, get byte-identical SSML.
 * Clamped to the clients' own range (0.5–1.5).
 */
export function speedToSsmlPercent(speed: unknown): number | undefined {
    if (typeof speed !== "number" || !isFinite(speed)) return undefined;
    const s = Math.min(1.5, Math.max(0.5, speed));
    const pct = Math.round((s - 1) * 100);
    return pct === 0 ? undefined : pct;
}

/** "-6%" + (-5) ⇒ "-11%": an emotion nudge and the chosen speed in ONE rate attribute. */
export function combineRate(emotionRate: string | undefined, speedPct: number | undefined): string | undefined {
    const e = emotionRate ? parseFloat(emotionRate) : 0;
    const total = (isFinite(e) ? e : 0) + (speedPct ?? 0);
    if (total === 0) return emotionRate === undefined && speedPct === undefined ? undefined : "+0%";
    return `${total > 0 ? "+" : ""}${total}%`;
}

/**
 * The SSML inside <voice>: a named style, an emotion prosody nudge, or plain — each with its loudness
 * lift and (Option A) the chosen speed. `plainXml` is the no-emotion body the route retries with.
 * With speedPct undefined this returns exactly the strings the route built inline before 13 Dec.
 */
export function buildSpeechBody(
    escapedText: string,
    o: { style?: string; styleLift?: string; prosody?: { rate: string; pitch: string }; plainLift?: string; speedPct?: number },
): { bodyXml: string; plainXml: string } {
    const speedAttr = o.speedPct === undefined ? "" : ` rate="${combineRate(undefined, o.speedPct)}"`;
    const plainXml = (o.plainLift || speedAttr)
        ? `<prosody${speedAttr}${o.plainLift ? ` volume="${o.plainLift}"` : ""}>${escapedText}</prosody>`
        : escapedText;
    const bodyXml = o.style
        ? `<mstts:express-as style="${o.style}" styledegree="1.4">${(o.styleLift || speedAttr) ? `<prosody${speedAttr}${o.styleLift ? ` volume="${o.styleLift}"` : ""}>${escapedText}</prosody>` : escapedText}</mstts:express-as>`
        : o.prosody
        ? `<prosody rate="${combineRate(o.prosody.rate, o.speedPct)}" pitch="${o.prosody.pitch}"${o.plainLift ? ` volume="${o.plainLift}"` : ""}>${escapedText}</prosody>`
        : plainXml;
    return { bodyXml, plainXml };
}

/**
 * The voice each HD language used before 13 Dec 2026. If an HD request fails, /api/tts asks for this
 * voice once instead of failing — the person still hears a cloud voice, not the device's.
 */
export const STANDARD_VOICE_BEFORE_HD: Readonly<Record<string, { male: string; female: string }>> = {
    hi: { male: "hi-IN-Dhruv:MAI-Voice-2", female: "hi-IN-Kavya:MAI-Voice-2" },
    bn: { male: "bn-IN-BashkarNeural",     female: "bn-IN-TanishaaNeural" },
    ta: { male: "ta-IN-ValluvarNeural",    female: "ta-IN-PallaviNeural" },
    te: { male: "te-IN-MohanNeural",       female: "te-IN-ShrutiNeural" },
    kn: { male: "kn-IN-GaganNeural",       female: "kn-IN-SapnaNeural" },
};
export function standardVoiceBeforeHd(lang: string, gender: string | undefined): string | undefined {
    const v = STANDARD_VOICE_BEFORE_HD[lang];
    return v ? (gender === "male" ? v.male : v.female) : undefined;
}

/**
 * 🛡️ LENGTH GUARD for generative voices. Measured 13 Dec 2026: an HD voice can finish the sentence and
 * then keep talking — words that are not in the text (Urdu, 2 of 2 short runs). The audio is 48 kbit/s
 * CBR = 6,000 bytes per second, so its length is known while it streams. Normal speech in these
 * languages is ~12–16 characters a second; this allows 6 a second plus 2 s, at the chosen speed —
 * more than twice any real reading — and the stream is ended there.
 */
export const HD_BYTES_PER_SECOND = 6_000;
export function hdMaxBytes(textLength: number, speed?: number): number {
    const s = typeof speed === "number" && isFinite(speed) ? Math.min(1.5, Math.max(0.5, speed)) : 1;
    return Math.ceil(HD_BYTES_PER_SECOND * (2 + textLength / 6) / s);
}
