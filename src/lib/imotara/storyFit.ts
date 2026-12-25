// storyFit — owner 25 Dec 2026: "জোর করে গল্প ঢোকানোর সমস্যাটা ঠিক করো" (stop forcing stories into replies).
//
// Measured on our own silent test chats (25 Dec, the 19-language A/B, NEW version): 21 replies told a checked story,
// and most did not fit the moment:
//   • 5 came when the person already felt better / had made a plan ("talking helped, I'll call her Sunday") —
//     Yggdrasil, Rama's exile, the churning of the ocean, and in Urdu the Hávamál line "cattle die, kinsmen die";
//   • 3 were stories about a DEATH told to someone whose friend forgot her birthday (Kisa Gotami's dead child,
//     Achilles mourning Patroclus) — the death stories are meant for grief (bereavement.ts);
//   • 6 came on "maybe I'm not important to anyone" — the hard-moment check (replyKnow.noStoryMoment) has phrase
//     lists for en / bn / hi only, so in the other languages it almost never fired.
// The mid-prompt block still says "use generously" and invites a story "even in lighter moments", and famous quotes
// "roughly 1 in 3 turns" — the model obliges.
//
// Fix, under its own switch IMOTARA_REPLY_STORY_FIT (OFF ⇒ prompt and story list exactly as before), and only for
// languages in the tested list (replyQualityLangOk):
//   1. a death story is offered only when the person is grieving a death;
//   2. "feeling a bit better" is a no-story moment too (code, en / bn / hi);
//   3. a final-check line, every listed language, naming the moments that get no story — the model reads every
//      language, so it can tell the moment where we have no phrase list;
//   4. the mid-prompt wording: no "use generously", no "even in lighter moments", quotes rare (once a chat at most,
//      never in a chat that already had a story).

import { replyQualityLangOk } from "@/lib/imotara/replyRound2";

type Env = Record<string, string | undefined>;
const on = (env: Env, k: string) => String(env[k] ?? "").trim().toLowerCase() === "on";
export const isStoryFitOn = (env: Env = process.env) => on(env, "IMOTARA_REPLY_STORY_FIT");
/** The switch is on AND the language is in the tested list. */
export function storyFitOk(lang: string | null | undefined, env: Env = process.env): boolean {
  return isStoryFitOn(env) && replyQualityLangOk(lang, env);
}

/** Final-check line when checked stories ARE offered for this reply (placed just before "Now write"). */
export const STORY_FIT_LINE =
  "STORY ONLY IF IT REALLY FITS: most replies have no story at all. Tell one of the checked stories only when it clearly fits " +
  "this exact moment and adds something your own words cannot. Tell NO story, myth, parable, saying or quote when their last " +
  "message is hurt or angry, blames themselves or says they don't matter, is about pressure, exhaustion or panic, or when they " +
  "feel a bit better, thank you or have decided what to do — then just answer them, warmly, in your own words. Never a story " +
  "about someone dying unless they are grieving a death. When in doubt, no story.";

/** Mid-prompt header replacing "use generously …" when the switch is on. */
export const STORY_FIT_HEADER =
  "MYTHOLOGY AND WISDOM STORIES (only when one truly fits — most replies have none; a friend tells a story now and then, not every chance they get):";

/** Mid-prompt quote frequency replacing "Roughly 1 in 3 … turns" when the switch is on. */
export const QUOTE_FIT_FREQUENCY =
  "FREQUENCY: Rare — at most once in a conversation, never in a conversation that already had a story, never forced; when unsure, none.";
