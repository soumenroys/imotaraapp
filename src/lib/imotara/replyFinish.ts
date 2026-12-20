// src/lib/imotara/replyFinish.ts
//
// Owner 20 Dec 2026 (on his TV, talking by voice): "the replies feel monotonous — no variation; a
// person who opens it every day gets the same boring reply; the words feel unfinished — e.g. the
// last line was 'আমার কাছ থেকে শুনছি'. Does anyone speak Bengali like that? Replies must sound like a
// normal person."
//
// Three causes found in the prompt (no reply text read):
//   1. the spoken opening (#229) kept the first 2 spoken replies to 1–2 sentences and the next 3 to
//      2–3 — on a TV almost every message is spoken and a new visit restarts the count ⇒ the same
//      clipped shape every day (fixed in spokenOpening.ts, same switch);
//   2. nothing said how a reply should END ⇒ filler closers ("I'm listening", "I'm here") that end
//      nothing — a short reply made of settle + validate + filler reads as unfinished;
//   3. the "don't translate word for word" rule had no example of these closers.
//
// 🔑 OFF unless IMOTARA_REPLY_FINISH === "on". OFF ⇒ the prompt is byte-identical to before.
// ⛔ Never on a crisis turn or a goodbye (the caller skips it) — crisis wording is untouched.
// Placed just before "Now write" — a rule mid-prompt is drowned (trap 18 Dec #266), a short final
// check at the end is followed.

export function isReplyFinishOn(env: Record<string, string | undefined> = process.env): boolean {
    return (env.IMOTARA_REPLY_FINISH ?? "").trim().toLowerCase() === "on";
}

/** Filler closers seen or likely, per language — examples only, the rule itself is general. */
export const FILLER_CLOSERS: Readonly<Record<string, string>> = {
    bn: "'আমি শুনছি', 'আমার কাছ থেকে শুনছি', 'আমি তোমার কথা শুনছি', 'আমি আছি তোমার পাশে', 'এখানেই আছি', 'আমি আছি' on its own",
    hi: "'मैं सुन रहा हूँ', 'मैं सुन रही हूँ', 'मैं यहाँ हूँ', 'मैं हूँ ना' on its own",
    en: "'I'm listening', 'I'm here', 'I'm here for you', 'Tell me more' on its own",
};

/**
 * Wrong or word-for-word phrasings seen in our own 20 Dec test replies — what a native speaker would
 * NOT say. Only the wrong forms are listed: naming a "right" phrase makes the model reuse it
 * everywhere (trap 18 Dec #266), which would bring the monotony back.
 */
export const UNNATURAL_PHRASES: Readonly<Record<string, string>> = {
    bn: "'আমার কাছ থেকে শুনছি', 'চুপচাপ শোয়াও' (শোয়াও = make someone else lie down), 'খেতেও মন করছে না', 'কী ভাবে জমে আছে মনে', 'কিছু গিলে নেওয়া', 'টানা টান পাথরের মতো বসে থাকে ভেতরে', 'গুরুত্ব দেবে' used as a suggestion, mixing তুই forms ('শুয়ে পড়', 'খা') into a reply that uses তুমি — keep ONE form of 'you' and its verb endings through the whole reply",
    hi: "'मैं तुम्हारे पास से सुन रहा हूँ', starting with a bare 'सुन,' to someone who did not speak to you with तू",
};

export function replyFinishFinalCheck(lang: string | null | undefined): string {
    const code = String(lang ?? "").trim().toLowerCase().split("-")[0] || "en";
    const examples = FILLER_CLOSERS[code] ?? FILLER_CLOSERS.en;
    const unnatural = UNNATURAL_PHRASES[code];
    return [
        "FINAL CHECK — A FINISHED, NATURAL REPLY:",
        "- The reply must be one complete, finished thought that answers what the person actually said — pick up their own words or the thing they mentioned.",
        `- Never end on a filler line that only says you are listening or here (e.g. ${examples}). End with ONE of: a specific, natural question about what they said; a short reflection; or one gentle concrete idea.`,
        "- Vary the ending: about every other reply should end with one question. If your previous reply ended with a question, end this one WITHOUT one (a reflection or an idea); if it did not, end this one with a short, specific question about what they said. Never more than one question in a reply.",
        "- Do not open or shape this reply like your earlier replies in this conversation — use different first words and a different shape, so it never sounds repeated.",
        "- Say it the way a person from the place where this language is spoken would actually say it out loud — everyday spoken words and correct verb forms, no phrase translated word for word from English.",
        ...(unnatural ? [`- Re-read every sentence as a native speaker. Phrases like these are unnatural or wrong — never write them or anything like them: ${unnatural}.`] : []),
    ].join("\n");
}
