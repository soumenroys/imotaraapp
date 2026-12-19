// src/lib/azure-tts/speechText.ts
// 🎙\uFE0F What the VOICE is given — never what the person reads (the chat bubble keeps every emoji).
//
// 🔴 Owner, 13 Dec 2026 (preview 3): "a part was said in another language" and "a small part was said
// twice". Measured the same evening with our own test sentences, read back by Azure speech-to-text:
//   • an emoji inside a sentence ("…ভালো লাগল 💛 আজ…") made the HD voice finish the sentence and then
//     BABBLE for 3–4 s (2 of 3 readings);
//   • the standard voices read emoji ALOUD, in English: Hindi said "हैग" for 🤗, and repeated "आज आज"
//     plus an extra "ऑन" around 💛. That is the old voice too, in every language — not new with HD.
// ⇒ emoji are never sent to any voice. Dashes, ellipses and quotes read fine (same test) and stay.
//
// 🛡\uFE0F And a short HD clip can, rarely, murmur on after its sentence with no emoji at all (2 of ~340
// readings, both short). hdOverran() spots that from the clip's length — see /api/tts.

/** One emoji, with its skin tone / presentation / keycap marks and any ZWJ-joined parts. */
const EMOJI_RUN =
    /(?:[\p{Extended_Pictographic}\p{Regional_Indicator}](?:[\u{1F3FB}-\u{1F3FF}\uFE0F\u20E3]|\u200D[\p{Extended_Pictographic}])*\s*)+/gu;

/**
 * The text a voice should read: emoji removed. An emoji that stood BETWEEN two words with no
 * punctuation ("লাগল 💛 আজ") was a pause, so it becomes ", "; anywhere else it simply goes.
 * ⚠\uFE0F ZWJ / ZWNJ are only removed as part of an emoji — Bengali, Telugu, Kannada… use them inside words.
 */
export function textForSpeech(text: string): string {
    return text
        .replace(EMOJI_RUN, (run, offset: number, whole: string) => {
            const before = whole.slice(0, offset).trimEnd();
            const after = whole.slice(offset + run.length);
            const midSentence = /[\p{L}\p{M}\p{N}]$/u.test(before) && /^[\p{L}\p{M}\p{N}]/u.test(after);
            return midSentence ? ", " : /\s$/.test(run) ? " " : "";
        })
        .replace(/[\uFE0F\u20E3]/g, "") // a keycap emoji keeps its digit
        // #252 🔴 safety (13 Dec 2026): Tamil and Malayalam voices read the hyphen in "14416-ஐ" and
        // "ടെലി-മാനസ്" as "minus" — a crisis number spoken as "14416 minus…". A hyphen that joins a
        // number or word to a word in a NON-Latin script goes: after a number the suffix is joined
        // ("14416ஐ"), between words it becomes a space. Latin-script words ("Tele-MANAS", "24-hour") and
        // number-to-number hyphens (1800-891-4416) are read correctly and stay exactly as they are.
        // …and the Punjabi voice read a PHONE NUMBER's dashes as "ਘਟਾਓ" (minus): "1800-891-4416" ⇒
        // "1800 891 4416". A phone number = 3+ digit groups or a group of 5+ digits ("+91-9152987821");
        // ranges and years ("7-8", "2020-2021") stay as they are.
        .replace(/(?<![\p{Nd}-])\p{Nd}+(?:-\p{Nd}+)+(?![\p{Nd}])/gu, (num) => {
            const groups = num.split("-");
            return groups.length >= 3 || groups.some((g) => g.length >= 5) ? groups.join(" ") : num;
        })
        .replace(/(\p{Nd})-(?=(?!\p{Script=Latin})\p{L})/gu, "$1")
        .replace(/((?!\p{Script=Latin})\p{L}\p{M}*)-(?=\p{L})/gu, "$1 ")
        .replace(/(\p{L}\p{M}*)-(?=(?!\p{Script=Latin})\p{L})/gu, "$1 ")
        .replace(/[ \t]{2,}/g, " ")
        .replace(/ +([,.!?।۔؟])/g, "$1")
        .trim();
}

/** Characters as a voice spends them: a digit is read as a whole word ("one", "four"…) ≈ 4 letters. */
export function spokenWeight(text: string): number {
    let n = 0;
    for (const ch of text) n += /\p{Nd}/u.test(ch) ? 4 : 1;
    return n;
}

/**
 * 🛡\uFE0F HD OVERRUN — a clip clearly longer than its text can take. Measured 13 Dec 2026 (bn hi ta te kn,
 * Aarti + Arjun, 491 clean readings from 1 word to 3 sentences, numbers included): every clean clip
 * lasted at most 2 s + 1 s per 10 characters, with ≥ 0.73 s to spare; both murmuring clips were over it
 * (31 chars → 6.4 s, 18 chars → 5.1 s). At the person's chosen speed (slower ⇒ longer).
 */
export function hdOverran(audioBytes: number, text: string, speed?: number, bytesPerSecond = 6_000): boolean {
    const s = typeof speed === "number" && isFinite(speed) ? Math.min(1.5, Math.max(0.5, speed)) : 1;
    return audioBytes > bytesPerSecond * (2 + spokenWeight(text) / 10) / s;
}

/**
 * Only SHORT HD clips are held back and checked: both murmurs were short, the 92 reply-length readings
 * had none, and holding a long clip would delay its sound (the route streams them as they come).
 */
export const HD_CHECK_MAX_WEIGHT = 90;

/** 0.17 s of silence (24 kHz mono MP3) — the answer for a chunk that was only emoji, so no client
 *  drops to the device voice for it. */
export const SILENT_MP3_BASE64 = "//NkxAAAAANIAAAAAExBTUVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NkxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NkxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NkxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NkxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NkxHwAAANIAAAAAFVVVVVVVVVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NkxHwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV";
