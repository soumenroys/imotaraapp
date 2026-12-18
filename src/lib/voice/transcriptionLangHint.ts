// transcriptionLangHint.ts — which language to tell the transcriber, on the website (owner, 18 Dec 2026).
//
// Why: with the language on Auto the website sent the transcriber NOTHING, and the transcribe route notes
// that bare auto-detection is "markedly worse on short Indic utterances". The phone apps already pass the
// conversation's language (aiClient.transcriptionLangHint). This is the website's version.
//
// Rule (cautious): a language the person CHOSE wins. Otherwise the person's LAST message decides, and only
// when its script names exactly one language (Bengali script ⇒ bn, Tamil ⇒ ta …). Latin script (English,
// Spanish, romanised Bengali…), Chinese characters without kana, and Devanagari without clear Hindi or
// Marathi words stay "auto" — a wrong hint is worse than none. Looking only at the LAST message means a
// switch to English is honoured on the very next turn.

const MARATHI = /आहे|नाही|माझ[ेा]|मला|तुला|होत[ेी]|मी |तुम्ही|काय /u;
const HINDI = /है|हैं|हूँ|हूं|नहीं|मैं|मुझे|क्या|रहा|रही/u;

function fromScript(text: string): string | null {
    const t = text ?? "";
    if (/[\u0980-\u09FF]/u.test(t)) return "bn";
    if (/[\u0B80-\u0BFF]/u.test(t)) return "ta";
    if (/[\u0C00-\u0C7F]/u.test(t)) return "te";
    if (/[\u0A80-\u0AFF]/u.test(t)) return "gu";
    if (/[\u0C80-\u0CFF]/u.test(t)) return "kn";
    if (/[\u0D00-\u0D7F]/u.test(t)) return "ml";
    if (/[\u0A00-\u0A7F]/u.test(t)) return "pa";
    if (/[\u0B00-\u0B7F]/u.test(t)) return "or";
    if (/[\u0590-\u05FF]/u.test(t)) return "he";
    if (/[\u0400-\u04FF]/u.test(t)) return "ru";
    if (/[\u3040-\u30FF]/u.test(t)) return "ja";
    if (/[\u0679\u0688\u0691\u06BA\u06BE\u06C1\u06D2\u067E\u0686\u06AF\u06A9\u06CC]/u.test(t)) return "ur";
    if (/[\u0600-\u06FF]/u.test(t)) return "ar";
    if (/[\u0900-\u097F]/u.test(t)) {
        if (MARATHI.test(t)) return "mr";
        if (HINDI.test(t)) return "hi";
        return null;
    }
    return null; // Latin, Han-only, digits/emoji: no safe hint
}

export function webTranscriptionLangHint(stated: string | null | undefined, lastUserText: string | null | undefined): string | null {
    const s = String(stated ?? "").trim().toLowerCase();
    if (s && s !== "auto") return s;
    const t = String(lastUserText ?? "").trim();
    if (!t) return null;
    return fromScript(t);
}
