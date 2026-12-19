// sarvamStt.ts — speech-to-text for the Indian languages through Sarvam (owner 18 Dec 2026, #175).
//
// Why: people mix English into every Indian language ("going on going on, চলছে চলছে"). Our transcriber
// wrote fast English words as native-looking non-words ("দোইনন", the owner saw "বইবান"). Sarvam's
// saaras:v4 in mode "codemix" writes English words in English letters and the rest in the language's script.
// Measured 18 Dec 2026 (synthetic voices, 11 Indian languages, fast + low-quality audio):
//   English words kept 62/75 (ours 34/75) · pure sentences 16/16 (same) · median 228 ms (ours 871 ms).
//   Mode "transcribe" kept 0/75 (writes English in native letters) — so codemix only.
//
// 🔑 SAFETY — it must never put words in anyone's mouth:
//   · ⛔ measured: on DIGITAL SILENCE Sarvam invents a short "yes/okay" (হ্যাঁ, आच्छा, ஆமாம், جی …) in 7/7
//     languages, where our transcriber returns nothing. So a SHORT answer (needsCrossCheck) is only used
//     when our own transcriber also hears speech in the same recording — the route does that check.
//   · any error, a refusal (> 30 s audio is refused in ~0.5 s), an empty answer or a slow one ⇒ the route
//     carries on with our transcriber exactly as before. Nothing is lost, it only costs a moment.
//   · only when the conversation's language is one of these 11 — "auto" or any other language never comes here.
//   · OFF unless IMOTARA_STT_SARVAM=on and SARVAM_API_KEY is set.
// Privacy: Sarvam confirmed zero data retention for our organisation in writing (9 + 11 Dec 2026), audio
// processed in India, model training off. Logged as counts only — never the text.

export const SARVAM_STT_URL = "https://api.sarvam.ai/speech-to-text";
export const SARVAM_STT_MODEL = "saaras:v4";
export const SARVAM_STT_MODE = "codemix";
export const SARVAM_TIMEOUT_MS = 8000;

/** Our language code ⇒ Sarvam's. Odia is "od" at Sarvam, "or" in the app. */
export const SARVAM_LANGS: Record<string, string> = {
    bn: "bn-IN", hi: "hi-IN", mr: "mr-IN", ta: "ta-IN", te: "te-IN", gu: "gu-IN",
    pa: "pa-IN", kn: "kn-IN", ml: "ml-IN", or: "od-IN", ur: "ur-IN",
};

export function isSarvamSttOn(env: Record<string, string | undefined> = process.env): boolean {
    return (env.IMOTARA_STT_SARVAM ?? "").trim().toLowerCase() === "on" && !!(env.SARVAM_API_KEY ?? "").trim();
}

/** Sarvam's code for the conversation's language, or null (auto, unknown, or not an Indian language). */
export function sarvamLanguageFor(lang: unknown): string | null {
    if (typeof lang !== "string") return null;
    const code = lang.trim().split("-")[0].toLowerCase();
    return SARVAM_LANGS[code] ?? null;
}

/**
 * Is this answer short enough that it could be Sarvam's silence invention? One or two words.
 * Such an answer is kept only if our own transcriber also hears speech in the same recording.
 */
export function needsCrossCheck(text: string): boolean {
    const words = text.replace(/[\p{P}\p{S}]+/gu, " ").trim().split(/\s+/u).filter(Boolean);
    return words.length <= 2;
}

export type SarvamResult = {
    text: string | null;
    ms: number;
    why: "ok" | "empty" | "error" | "timeout" | "refused";
    /** What Sarvam heard the language as (its BCP-47 code), and how sure it was — when it was asked to detect. */
    detected?: string | null;
    probability?: number | null;
};

/**
 * Owner 18 Dec 2026: on "Auto" with no language to go by (the first spoken turn, or nothing in an Indian
 * script yet) Sarvam never ran — preview logs showed only our transcriber. Sarvam can detect the language
 * itself (language_code "unknown" ⇒ language_code + language_probability back). The route runs it
 * ALONGSIDE our transcriber (never slower) and takes its words only when this says yes.
 */
export const SARVAM_AUTO = "unknown";
export const SARVAM_AUTO_MIN_PROBABILITY = 0.7;
export const SARVAM_AUTO_MIN_WORDS = 3;
/** On Auto, how long to wait for Sarvam after our own transcriber is done (it usually is done first). */
export const SARVAM_AUTO_WAIT_MS = 700;

const SCRIPT_OF: Record<string, RegExp> = {
    // #253 (19 Dec 2026): Devanagari LETTERS only — the danda । ॥ (U+0964/5) is shared by Bengali, Gurmukhi and
    // Odia text, so "ends with ।" made a Punjabi or Bengali sentence look like Hindi letters.
    bn: /[\u0980-\u09FF]/u, hi: /[\u0900-\u0963\u0966-\u097F]/u, mr: /[\u0900-\u0963\u0966-\u097F]/u, ta: /[\u0B80-\u0BFF]/u,
    te: /[\u0C00-\u0C7F]/u, gu: /[\u0A80-\u0AFF]/u, pa: /[\u0A00-\u0A7F]/u, kn: /[\u0C80-\u0CFF]/u,
    ml: /[\u0D00-\u0D7F]/u, or: /[\u0B00-\u0B7F]/u, ur: /[\u0600-\u06FF]/u,
};

/**
 * Should the route use Sarvam's auto-detected answer instead of ours? Returns our language code, or null.
 * All of: an Indian language (never English), at least 70% sure, at least 3 words (Sarvam invents a short
 * "yes" on silence), and our own transcriber wrote the SAME script — so it can only ever replace our
 * attempt at the same language with a better one, never switch the language.
 */
export function sarvamAutoAccept(r: SarvamResult | null | undefined, ours: string): string | null {
    if (!r?.text || !r.detected) return null;
    const code = Object.entries(SARVAM_LANGS).find(([, v]) => v.toLowerCase() === String(r.detected).toLowerCase())?.[0];
    if (!code) return null;
    if (typeof r.probability === "number" && r.probability < SARVAM_AUTO_MIN_PROBABILITY) return null;
    if (r.text.trim().split(/\s+/).filter(Boolean).length < SARVAM_AUTO_MIN_WORDS) return null;
    if (punjabiOverHindiLetters(code, r, ours)) return code;
    if (!SCRIPT_OF[code]!.test(ours) || !SCRIPT_OF[code]!.test(r.text)) return null;
    return code;
}

/**
 * #253 (owner 19 Dec 2026): short PUNJABI on Auto came back in Hindi letters from our transcriber, and the
 * same-script rule above then threw away Sarvam's correct Gurmukhi. Measured (own clips, silent): ours wrote
 * Devanagari for 3 of 5 short Punjabi phrases; Sarvam wrote Gurmukhi for 4 of 5 at p ≥ 0.997; 5 of 5 short
 * HINDI phrases were detected hi-IN at p = 1 (never Punjabi). So ONE exception, narrow on purpose:
 * Sarvam ≥ 95% sure of Punjabi, its text Gurmukhi, ours Devanagari with no Gurmukhi, and the two about the
 * same length (same sentence, different letters — not a different hearing).
 */
export const SARVAM_PUNJABI_MIN_PROBABILITY = 0.95;
function punjabiOverHindiLetters(code: string, r: SarvamResult, ours: string): boolean {
    if (code !== "pa") return false;
    if (typeof r.probability !== "number" || r.probability < SARVAM_PUNJABI_MIN_PROBABILITY) return false;
    const text = r.text ?? "";
    if (!SCRIPT_OF.pa!.test(text) || SCRIPT_OF.hi!.test(text)) return false;
    if (!SCRIPT_OF.hi!.test(ours) || SCRIPT_OF.pa!.test(ours)) return false;
    const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
    return Math.abs(words(text) - words(ours)) <= 1;
}

/**
 * The audio type Sarvam accepts (Preview 20, owner's own voice test, 18 Dec 2026): Chrome labels its recordings
 * "audio/webm;codecs=opus" and Sarvam answers 400 "Invalid file type" — EVERY website voice message fell back to
 * our transcriber. Measured: the same audio as "audio/webm" ✅, "audio/ogg" ✅, "audio/x-m4a" ✅, "audio/mp4" ✅,
 * "audio/mpeg" ✅, no type ✅; with any ";codecs=…" ❌, "audio/m4a" ❌.
 */
export function sarvamMimeFor(type: string | null | undefined): string {
    const base = String(type ?? "").split(";")[0]!.trim().toLowerCase();
    return base === "audio/m4a" ? "audio/x-m4a" : base;
}

/** One request. Never throws; anything but a usable transcript ⇒ text null and the route goes on as before. */
export async function sarvamTranscribe(o: {
    file: Blob;
    fileName: string;
    sarvamLang: string;
    apiKey: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
}): Promise<SarvamResult> {
    const t0 = Date.now();
    const f = o.fetchImpl ?? fetch;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), o.timeoutMs ?? SARVAM_TIMEOUT_MS);
    try {
        const form = new FormData();
        // Re-labelled only — the same bytes (see sarvamMimeFor).
        const audio = o.file.type === sarvamMimeFor(o.file.type) ? o.file : new Blob([o.file], { type: sarvamMimeFor(o.file.type) });
        form.append("file", audio, o.fileName);
        form.append("model", SARVAM_STT_MODEL);
        form.append("mode", SARVAM_STT_MODE);
        form.append("language_code", o.sarvamLang);
        const res = await f(SARVAM_STT_URL, {
            method: "POST",
            headers: { "api-subscription-key": o.apiKey },
            body: form,
            signal: ctrl.signal,
        });
        if (!res.ok) return { text: null, ms: Date.now() - t0, why: res.status === 400 ? "refused" : "error" };
        const j = (await res.json().catch(() => null)) as { transcript?: unknown; language_code?: unknown; language_probability?: unknown } | null;
        const text = typeof j?.transcript === "string" ? j.transcript.trim() : "";
        const detected = typeof j?.language_code === "string" ? j.language_code : null;
        const probability = typeof j?.language_probability === "number" ? j.language_probability : null;
        return text ? { text, ms: Date.now() - t0, why: "ok", detected, probability } : { text: null, ms: Date.now() - t0, why: "empty", detected, probability };
    } catch (e) {
        const timeout = (e as { name?: string })?.name === "AbortError";
        return { text: null, ms: Date.now() - t0, why: timeout ? "timeout" : "error" };
    } finally {
        clearTimeout(timer);
    }
}
