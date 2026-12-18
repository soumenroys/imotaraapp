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

export type SarvamResult = { text: string | null; ms: number; why: "ok" | "empty" | "error" | "timeout" | "refused" };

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
        form.append("file", o.file, o.fileName);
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
        const j = (await res.json().catch(() => null)) as { transcript?: unknown } | null;
        const text = typeof j?.transcript === "string" ? j.transcript.trim() : "";
        return text ? { text, ms: Date.now() - t0, why: "ok" } : { text: null, ms: Date.now() - t0, why: "empty" };
    } catch (e) {
        const timeout = (e as { name?: string })?.name === "AbortError";
        return { text: null, ms: Date.now() - t0, why: timeout ? "timeout" : "error" };
    } finally {
        clearTimeout(timer);
    }
}
