// wordCount.ts — how many words a message has, in ANY of the 22 languages (owner 18 Dec 2026).
//
// 🔴 Found 18 Dec: the chat route counted words with split(/\s+/). Chinese and Japanese write without
// spaces, so EVERY Chinese/Japanese message counted as 1–2 words ⇒ treated as a light "hello"
// (≤5 words) ⇒ one-sentence reply, no stories, and the whole therapeutic toolkit left out of the
// prompt (39k instead of ~250k characters) — live since 20 Mar 2026 (e8aed062).
// Languages written with spaces keep EXACTLY the old count; only space-less scripts use the
// language-aware word splitter built into Node (Intl.Segmenter).

const NO_SPACE_SCRIPT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

let segmenter: Intl.Segmenter | null | undefined;
function wordSegmenter(): Intl.Segmenter | null {
    if (segmenter === undefined) {
        try {
            segmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter(undefined, { granularity: "word" }) : null;
        } catch {
            segmenter = null;
        }
    }
    return segmenter;
}

export function countWords(text: string): number {
    const t = String(text ?? "").trim();
    if (!t) return 0;
    if (!NO_SPACE_SCRIPT.test(t)) return t.split(/\s+/).filter(Boolean).length;
    const seg = wordSegmenter();
    if (seg) {
        let n = 0;
        for (const s of seg.segment(t)) if (s.isWordLike) n++;
        return n;
    }
    // no segmenter: about two characters per word in these scripts
    return Math.ceil([...t].filter((c) => /\p{L}/u.test(c)).length / 2);
}
