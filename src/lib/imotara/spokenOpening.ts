// src/lib/imotara/spokenOpening.ts
//
// #229 (owner, 5 Dec 2026): "when the conversation is by VOICE, the first few
// replies should be short, like a normal person talking — not long replies and
// mythology stories from the start. After 5–6 exchanges, slowly go longer."
//
// The server cannot hear whether a message was spoken, so the app / website say
// so: `spoken: true` and `spokenTurn` = how many spoken messages in a row this
// person has sent in the current conversation (this one included). The client
// counts, because it sends only the last few messages — the server cannot tell
// turn 6 from turn 60.
//
// 🔑 OFF unless IMOTARA_SPOKEN_OPENING === "on" (switched on only after the
// 22-language proof). OFF, missing or malformed ⇒ the prompt is byte-identical
// to before.
// ⛔ LENGTH + STORY ONLY. Never on a crisis turn or a goodbye. It never changes
// which therapeutic tool is chosen or the order of the steps — the same
// framework, said in fewer words (owner, 3 Dec + 5 Dec 2026: never degrade).
// ⛔ The token limit is NOT lowered: it is only a hard stop, and a lower one
// would cut replies mid-sentence. Brevity comes from the instruction.

export type SpokenStage = "short" | "medium";

/** Spoken messages 1–2 ⇒ short; 3–5 ⇒ medium; 6 onward ⇒ normal (null). */
export const SPOKEN_SHORT_UNTIL = 2;
export const SPOKEN_MEDIUM_UNTIL = 5;
/** With IMOTARA_REPLY_FINISH=on: spoken messages 1–2 ⇒ short; 3–5 ⇒ medium; 6 onward ⇒ normal (as today). */
export const SPOKEN_SHORT_UNTIL_FINISH = 2;
export const SPOKEN_MEDIUM_UNTIL_FINISH = 5;

export function isSpokenOpeningOn(env: Record<string, string | undefined> = process.env): boolean {
  return (env.IMOTARA_SPOKEN_OPENING ?? "").trim().toLowerCase() === "on";
}

/**
 * Which stage this reply is in, or null for a normal reply. Fail-safe: anything
 * that is not exactly `spoken === true` with a whole number 1+ ⇒ null.
 */
export function spokenStage(
  body: { spoken?: unknown; spokenTurn?: unknown } | null | undefined,
  flags: { isCrisisAdjacent: boolean; isClosureIntent: boolean },
  finish = false,
): SpokenStage | null {
  if (flags.isCrisisAdjacent || flags.isClosureIntent) return null;
  if (!body || body.spoken !== true) return null;
  const n = body.spokenTurn;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1) return null;
  // IMOTARA_REPLY_FINISH (owner 20 Dec 2026, TV): the opening felt clipped and the same every day
  // ⇒ short (2–3 complete sentences) for the first two spoken replies, medium (3) for the next three,
  // normal from the 6th (same turn as today). Test 20 Dec: 3–4 sentences early made TV replies ~35% longer to listen to.
  const shortUntil = finish ? SPOKEN_SHORT_UNTIL_FINISH : SPOKEN_SHORT_UNTIL;
  const mediumUntil = finish ? SPOKEN_MEDIUM_UNTIL_FINISH : SPOKEN_MEDIUM_UNTIL;
  if (n <= shortUntil) return "short";
  if (n <= mediumUntil) return "medium";
  return null;
}

/** Replaces the LENGTH line for this reply only. */
export function spokenLengthInstruction(stage: SpokenStage, finish = false): string {
  if (finish) {
    return stage === "short"
      ? "LENGTH (SPOKEN CONVERSATION — this reply will be HEARD, not read): 2–3 short sentences that make one complete, finished thought, the way a caring person answers when talking face to face. Plain spoken words — no lists, no headings, no long explanations."
      : "LENGTH (SPOKEN CONVERSATION — this reply will be HEARD, not read): 3 short sentences that make one complete, finished thought, the way a caring person answers when talking face to face. Plain spoken words — no lists, no headings, no long explanations.";
  }
  return stage === "short"
    ? "LENGTH (SPOKEN CONVERSATION — this reply will be HEARD, not read): 1–2 short sentences, the way a caring person answers when talking face to face. Plain spoken words — no lists, no headings, no long explanations."
    : "LENGTH (SPOKEN CONVERSATION — this reply will be HEARD, not read): 2–3 short sentences, the way a caring person answers when talking face to face. Plain spoken words — no lists, no headings, no long explanations.";
}

/**
 * Placed at the end of the prompt (after the safety reminder), so it wins over
 * the story / quote / structure guidance above — but never over safety.
 */
export function spokenOpeningNote(stage: SpokenStage, spokenTurn: number, finish = false): string {
  return [
    `SPOKEN CONVERSATION — EARLY (spoken message ${spokenTurn} in a row; this overrides only the LENGTH, STORY and QUOTE guidance above, for this reply; every safety rule above still wins):`,
    "- The person is TALKING to you by voice and will LISTEN to your reply. Early in a spoken conversation people answer briefly; long answers feel uncomfortable to listen to.",
    "- Follow exactly the same steps and the same tool choice as above (settle, then validate, then the one tool the ladder picks, if any) — just say it in the fewest words. If a tool fits, offer it in ONE short spoken sentence.",
    "- Do NOT tell any story, myth, parable or anecdote, and do NOT share any quote in this reply. Stories can come later in the conversation.",
    finish
      ? (stage === "short" ? "- 2–3 short sentences in total — short, but a complete thought, never a fragment." : "- 3 short sentences in total — short, but a complete thought, never a fragment.")
      : stage === "short"
        ? "- At most 2 short sentences in total."
        : "- At most 3 short sentences in total.",
  ].join("\n");
}
