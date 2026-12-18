// transcriptTidy.ts — a light grammar/spelling repair of what the transcriber heard (owner, 18 Dec 2026).
//
// Why: the owner spoke Bengali for a while and the transcript was "word by word" — misheard words, broken
// word boundaries, sentences with no Bengali meaning. Imotara then mirrored that muddle in its reply.
// The transcriber writes exactly what it hears; it never checks that the sentence means anything.
//
// What: ONE small text-model call after transcription: fix misheard words / spelling / grammar that breaks
// the meaning, in the SAME language and script, keeping the person's own words, tone, slang and any English
// they mixed in. Server-side, so the phone apps get it too without a release.
//
// 🔑 SAFETY — it must never put words in anyone's mouth:
//   · never runs on a crisis message (isCrisisTier2, the crisis card's own detector): exact words are kept;
//   · the answer is ACCEPTED only if it stays close to what was heard (length, characters, script) — else
//     the raw transcript is used;
//   · any error or a slow answer (3.5 s) ⇒ the raw transcript, as before.
//   · OFF unless IMOTARA_TRANSCRIPT_TIDY=on.
// The companion's previous line may be given as CONTEXT only (it is never copied into the transcript —
// that is also why it is not given to the transcriber itself: on silence it can echo its hint).

import { isCrisisTier2 } from "@/lib/emotion/keywordMaps";
import { detectScript } from "@/lib/connect/translate";

export const TIDY_TIMEOUT_MS = 3500;
// Measured 18 Dec 2026 (66 clean sentences × 22 languages + 14 misheard ones): gpt-4.1-mini changed the
// MEANING twice (Hebrew "feel behind" ⇒ "feel disappointed"; Bengali "বকা দিলো" ⇒ "বোকা বানালো") and
// touched 21 of 66 clean sentences; gpt-4.1 fixed the misheard ones right and touched 7. Same speed.
export const TIDY_DEFAULT_MODEL = "gpt-4.1";

export function isTranscriptTidyOn(): boolean {
    return (process.env.IMOTARA_TRANSCRIPT_TIDY ?? "").trim().toLowerCase() === "on";
}

export function tidyModel(): string {
    return (process.env.IMOTARA_TIDY_MODEL ?? "").trim() || TIDY_DEFAULT_MODEL;
}

const LANG_NAMES: Record<string, string> = {
    en: "English", hi: "Hindi", bn: "Bengali", mr: "Marathi", ta: "Tamil", te: "Telugu", gu: "Gujarati",
    kn: "Kannada", ml: "Malayalam", pa: "Punjabi", or: "Odia", ur: "Urdu", ar: "Arabic", zh: "Chinese",
    ja: "Japanese", he: "Hebrew", ru: "Russian", es: "Spanish", fr: "French", de: "German", pt: "Portuguese",
    id: "Indonesian",
};

const words = (s: string) => s.trim().split(/\s+/u).filter(Boolean);

/** Worth a tidy? Real speech of a few words, not a crisis message, not huge. */
export function shouldTidy(raw: string): boolean {
    const t = (raw ?? "").trim();
    if (!t || t.length > 600) return false;
    // CJK has no spaces: count characters instead of words there.
    const cjk = (t.match(/[\u3040-\u30FF\u4E00-\u9FFF]/gu) ?? []).length;
    if (cjk > 0 ? cjk < 6 : words(t).length < 3) return false;
    if (isCrisisTier2(t)) return false; // exact words, always
    return true;
}

export function buildTidyMessages(raw: string, lang: string | null, context: string | null) {
    const name = lang ? LANG_NAMES[lang] : undefined;
    const system = [
        "You repair speech-recognition mistakes in a transcript of what a person SAID to a companion app.",
        "Return ONLY the repaired transcript — no quotes, no labels, no explanation.",
        "Rules:",
        `- Keep the same language${name ? ` (${name})` : ""} and the same script exactly as written (romanised stays romanised).`,
        "- Change a word ONLY when it is clearly a mis-hearing or misspelling of the word the person meant (a word that does not exist, or makes no sense, in that place), or when one word was wrongly split or joined.",
        "- Then read the WHOLE sentence as a native speaker would hear it. Check every verb: its ending must fit who is doing it, when it happens and whether it is negative. A verb form that no speaker would say there is a mis-hearing — replace it with the form that makes the sentence say what the person clearly meant (use the context to decide tense and meaning; never turn a statement into a request or the other way round).",
        "- A real regional or casual form that people actually say is NOT a mistake — keep it as said.",
        "- Every other word stays EXACTLY as said: never make a word more formal, more casual, more standard or more dialectal; never shorten, contract, expand or swap it for a synonym; never add or drop small words or particles.",
        "- Keep the person's tone, slang, informality and any English words they mixed in.",
        "- Do not change punctuation or spacing alone.",
        "- Never add, remove, answer, translate, summarise, soften or make it formal. Same meaning, same length.",
        "- If it already makes sense, or you are unsure, return it unchanged.",
    ].join("\n");
    const ctx = (context ?? "").trim().slice(0, 300);
    const user = (ctx ? `Context — the companion had just said (do NOT copy it): ${ctx}\n\n` : "") + `Transcript:\n${raw}`;
    return [
        { role: "system" as const, content: system },
        { role: "user" as const, content: user },
    ];
}

const SCRIPT_BLOCKS: Array<[string, RegExp]> = [
    ["latin", /[A-Za-zÀ-ɏ]/u], ["bengali", /[\u0980-\u09FF]/u], ["devanagari", /[\u0900-\u097F]/u],
    ["gurmukhi", /[\u0A00-\u0A7F]/u], ["gujarati", /[\u0A80-\u0AFF]/u], ["odia", /[\u0B00-\u0B7F]/u],
    ["tamil", /[\u0B80-\u0BFF]/u], ["telugu", /[\u0C00-\u0C7F]/u], ["kannada", /[\u0C80-\u0CFF]/u],
    ["malayalam", /[\u0D00-\u0D7F]/u], ["arabic", /[\u0600-\u06FF]/u], ["hebrew", /[\u0590-\u05FF]/u],
    ["cyrillic", /[\u0400-\u04FF]/u], ["kana", /[\u3040-\u30FF]/u], ["han", /[\u4E00-\u9FFF]/u],
];

/** Letters per script. */
export function scriptCounts(s: string): Record<string, number> {
    const out: Record<string, number> = {};
    for (const ch of s) {
        for (const [name, re] of SCRIPT_BLOCKS) if (re.test(ch)) { out[name] = (out[name] ?? 0) + 1; break; }
    }
    return out;
}

const dominant = (c: Record<string, number>) => Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";

function bigrams(s: string): Map<string, number> {
    const t = s.toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, "");
    const m = new Map<string, number>();
    const chars = [...t];
    for (let i = 0; i < chars.length - 1; i++) { const b = chars[i] + chars[i + 1]; m.set(b, (m.get(b) ?? 0) + 1); }
    return m;
}

/** Dice similarity of character pairs, 0..1. */
export function similarity(a: string, b: string): number {
    const A = bigrams(a), B = bigrams(b);
    let inter = 0, na = 0, nb = 0;
    for (const v of A.values()) na += v;
    for (const v of B.values()) nb += v;
    for (const [k, v] of A) inter += Math.min(v, B.get(k) ?? 0);
    return na + nb === 0 ? 1 : (2 * inter) / (na + nb);
}

/**
 * Which language to NAME in the tidy instruction. A language the person chose (or the app sent) wins;
 * otherwise the script of what was heard, when it is not Latin. Latin script names nothing: the script
 * detector calls any unrecognised Latin text "en", and telling the model a Spanish sentence is English
 * invites a translation.
 */
export function tidyLangFor(stated: unknown, heard: string): string | null {
    if (typeof stated === "string" && stated.trim() && stated.trim().toLowerCase() !== "auto") {
        return stated.trim().split("-")[0].toLowerCase();
    }
    if (dominant(scriptCounts(heard)) === "latin" || !dominant(scriptCounts(heard))) return null;
    return detectScript(heard);
}

export type TidyVerdict = { text: string; reason: "changed" | "same" | "rejected-empty" | "rejected-format" | "rejected-length" | "rejected-script" | "rejected-far" | "rejected-crisis" };

/** Is the repaired text close enough to what was heard to be trusted? */
export function acceptTidy(raw: string, candidate: string): TidyVerdict {
    let t = (candidate ?? "").trim();
    // A model sometimes wraps its answer in quotes.
    t = t.replace(/^["“”«»'‘’]+|["“”«»'‘’]+$/gu, "").trim();
    if (!t) return { text: raw, reason: "rejected-empty" };
    if (t === raw.trim()) return { text: raw, reason: "same" };
    // Only punctuation, spacing or accent marks changed ⇒ nothing worth changing what they said.
    const bare = (x: string) => x.normalize("NFD").replace(/[\s\p{P}\p{S}\u064B-\u065F\u0300-\u036F\u2019']/gu, "");
    if (bare(t) === bare(raw)) return { text: raw, reason: "same" };
    if ((t.includes("\n") && !raw.includes("\n")) || /^(transcript|repaired|corrected|output)\s*[:：]/iu.test(t)) {
        return { text: raw, reason: "rejected-format" };
    }
    const ratio = t.length / Math.max(1, raw.trim().length);
    if (ratio < 0.6 || ratio > 1.6) return { text: raw, reason: "rejected-length" };
    const rc = scriptCounts(raw), tc = scriptCounts(t);
    if (dominant(rc) !== dominant(tc)) return { text: raw, reason: "rejected-script" };
    // No new English (or other Latin) letters slipped into a non-Latin sentence (18 Dec: "মা'r" got in at +2).
    if (dominant(rc) !== "latin" && (tc.latin ?? 0) > (rc.latin ?? 0)) return { text: raw, reason: "rejected-script" };
    if (similarity(raw, t) < 0.5) return { text: raw, reason: "rejected-far" };
    // A repair must never REMOVE a crisis signal that was there (shouldTidy already skips those).
    if (isCrisisTier2(raw) && !isCrisisTier2(t)) return { text: raw, reason: "rejected-crisis" };
    return { text: t, reason: "changed" };
}

export type TidyResult = TidyVerdict & { ms: number; skipped?: "off" | "not-needed" | "error" | "timeout" };

/** The whole step. Never throws; any problem ⇒ the raw transcript. */
export async function tidyTranscript(o: {
    raw: string;
    lang: string | null;
    context: string | null;
    apiKey: string;
    fetchImpl?: typeof fetch;
    force?: boolean; // tests / measurement: ignore the switch
}): Promise<TidyResult> {
    const t0 = Date.now();
    const done = (v: TidyVerdict, skipped?: TidyResult["skipped"]): TidyResult => ({ ...v, ms: Date.now() - t0, ...(skipped ? { skipped } : {}) });
    if (!o.force && !isTranscriptTidyOn()) return done({ text: o.raw, reason: "same" }, "off");
    if (!shouldTidy(o.raw)) return done({ text: o.raw, reason: isCrisisTier2(o.raw ?? "") ? "rejected-crisis" : "same" }, "not-needed");
    const f = o.fetchImpl ?? fetch;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIDY_TIMEOUT_MS);
    try {
        const res = await f("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: { Authorization: `Bearer ${o.apiKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({
                model: tidyModel(),
                temperature: 0,
                max_tokens: Math.min(600, Math.ceil(o.raw.length * 1.5) + 40),
                messages: buildTidyMessages(o.raw, o.lang, o.context),
            }),
            signal: ctrl.signal,
        });
        if (!res.ok) return done({ text: o.raw, reason: "same" }, "error");
        const j = (await res.json().catch(() => null)) as { choices?: Array<{ message?: { content?: string } }> } | null;
        return done(acceptTidy(o.raw, j?.choices?.[0]?.message?.content ?? ""));
    } catch (e) {
        const timeout = (e as { name?: string })?.name === "AbortError";
        return done({ text: o.raw, reason: "same" }, timeout ? "timeout" : "error");
    } finally {
        clearTimeout(timer);
    }
}
