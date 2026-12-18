// storyTexts — the checked stories already written in the person's language (owner 18 Dec 2026).
//
// Why: the checked stories (mythologyEngine) are in English and the model translated them while it wrote
// the reply. In the ₹50 test (18 Dec) that is where names went wrong ("বিষ্ণুমিত্র") and details were
// invented. Owner: keep stories, improve them, in EVERY language. So when a language has its own checked
// version, the model is handed that text instead of the English one — the names and facts are already
// right, the model only has to shorten and fit it to the person.
// Same switch as the rest of the natural-speech work (IMOTARA_NATURAL_SPEECH); off ⇒ nothing changes.
import { BN } from "./bn";
import { HI } from "./hi";
import { MR } from "./mr";
import { TE } from "./te";
import { KN } from "./kn";
import { TA } from "./ta";
import { ML } from "./ml";
import { GU } from "./gu";
import { OR } from "./or";
import { PA } from "./pa";
import { ID } from "./id";
import { UR } from "./ur";
import { AR } from "./ar";
import { ES } from "./es";
import { PT } from "./pt";
import { FR } from "./fr";
import { DE } from "./de";
import { ZH } from "./zh";
import { RU } from "./ru";
import { JA } from "./ja";
import { HE } from "./he";

const TABLES: Record<string, ReadonlyArray<readonly [string, string]>> = {
    bn: BN,
    hi: HI,
    mr: MR,
    te: TE,
    kn: KN,
    ta: TA,
    ml: ML,
    gu: GU,
    or: OR,
    pa: PA,
    id: ID,
    ur: UR,
    ar: AR,
    es: ES,
    pt: PT,
    fr: FR,
    de: DE,
    zh: ZH,
    ru: RU,
    ja: JA,
    he: HE,
};

const MAPS: Record<string, ReadonlyMap<string, string>> = Object.fromEntries(
    Object.entries(TABLES).map(([lang, rows]) => [lang, new Map(rows)]),
);

const LANG_NAME: Record<string, string> = {
    bn: "Bengali", hi: "Hindi", mr: "Marathi", ta: "Tamil", te: "Telugu", gu: "Gujarati", pa: "Punjabi",
    kn: "Kannada", ml: "Malayalam", or: "Odia", ur: "Urdu", ar: "Arabic", zh: "Chinese", ja: "Japanese",
    es: "Spanish", pt: "Portuguese", fr: "French", de: "German", ru: "Russian", he: "Hebrew", id: "Indonesian",
};

const code = (lang: string | null | undefined) => String(lang ?? "").trim().toLowerCase().split("-")[0];

/** The languages that have their own checked story texts. */
export const STORY_TEXT_LANGS: readonly string[] = Object.keys(TABLES);

/** Every row of a language (for tests). */
export function storyTextRows(lang: string): ReadonlyArray<readonly [string, string]> {
    return TABLES[code(lang)] ?? [];
}

/** The checked story in this language, or null if this language has no version of it. */
export function nativeStoryText(lang: string | null | undefined, englishText: string): string | null {
    return MAPS[code(lang)]?.get(englishText) ?? null;
}

/**
 * All the offered stories in this language — or null unless EVERY one has a version
 * (never a mix of English and native stories in one prompt).
 */
export function nativeStoryTexts(lang: string | null | undefined, englishTexts: readonly string[]): string[] | null {
    if (englishTexts.length === 0) return null;
    const out = englishTexts.map((t) => nativeStoryText(lang, t));
    return out.every((t): t is string => typeof t === "string") ? out : null;
}

/** Placed after the stories when they are handed over in the person's language. */
export function storiesInLanguageLine(lang: string | null | undefined): string {
    const n = LANG_NAME[code(lang)];
    if (!n) return "";
    return `These checked stories are already written in ${n}, with every name spelled right: if you tell one, tell it from this text — its own names and words, shorter if you like — and add nothing it does not say.`;
}

/** The last word on stories (recency) when the stories were handed over in the person's language. */
export function nativeStoryFinalCheck(lang: string | null | undefined): string {
    const n = LANG_NAME[code(lang)];
    if (!n || !TABLES[code(lang)]) return "";
    // ₹50 test 18 Dec: where the model REWORDED a story while shortening it, it changed the facts
    // (Hindi: King Bharata "lost" his deer). Reusing the checked sentences as they are keeps them right.
    return `IF YOU TELL A STORY IN ${n.toUpperCase()}: use two or three of its sentences from the checked ${n} text AS THEY ARE — you may leave sentences out, but do not reword, merge or add to them (names exactly as written there) — and only if what the story is about matches what the person is going through right now; otherwise tell none.`;
}
